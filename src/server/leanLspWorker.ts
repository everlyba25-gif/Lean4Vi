import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { HoverSymbolInfo, LspTraceMessage } from '../types/lean.ts';

export interface LspExtractedLine {
  line_num: number;
  code_text: string;
  goal_before: string | null;
  goal_after: string | null;
  hover_items: HoverSymbolInfo[];
}

class AsyncMutex {
  private queue: Array<() => void> = [];
  private locked = false;

  async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await fn();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (!this.locked) {
      this.locked = true;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.queue.push(resolve);
    });
  }

  private release(): void {
    const next = this.queue.shift();
    if (next) {
      next();
    } else {
      this.locked = false;
    }
  }
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

const KNOWN_HOVER_TOKENS = [
  'intro',
  'intros',
  'rintro',
  'rw',
  'simp',
  'exact',
  'apply',
  'rfl',
  'induction',
  'cases',
  'constructor',
  'rcases',
  'obtain',
  'have',
  'linarith',
  'nlinarith',
  'ring',
  'omega',
  'calc',
  'use',
  'left',
  'right',
  'sq_nonneg',
  'Nat.add_zero',
  'Nat.zero_add',
  'Nat.add_succ',
  'Nat.succ_add',
  'add_le_add_right',
  'add_le_add_left',
];

function extractCandidateHoverColumns(line: string): Array<{ token: string; col: number }> {
  const results: Array<{ token: string; col: number }> = [];
  for (const tok of KNOWN_HOVER_TOKENS) {
    const idx = line.indexOf(tok);
    if (idx !== -1) {
      results.push({ token: tok, col: idx });
    }
  }
  return results.slice(0, 4);
}

class WarmLeanLspWorker {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private initialized = false;
  private nextId = 1;
  private buffer = Buffer.alloc(0);
  private pending = new Map<number, PendingRequest>();
  private progressResolvers = new Map<string, () => void>();
  private readonly mutex = new AsyncMutex();
  private availabilityChecked = false;
  private binaryAvailable = false;

  public isAvailable(): boolean {
    if (this.availabilityChecked) {
      return this.binaryAvailable;
    }
    this.availabilityChecked = true;
    const projectDir = process.env.LEAN_PROJECT_DIR?.trim();
    if (!projectDir || !fs.existsSync(projectDir)) {
      this.binaryAvailable = false;
      return false;
    }
    const probe = spawnSync('lake', ['--version'], {
      stdio: 'ignore',
      timeout: 2000,
      shell: false,
    });
    this.binaryAvailable = probe.status === 0;
    return this.binaryAvailable;
  }

  private encodeMessage(payload: Record<string, unknown>): Buffer {
    const body = Buffer.from(JSON.stringify(payload), 'utf8');
    const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'utf8');
    return Buffer.concat([header, body]);
  }

  private handleStdout(chunk: Buffer) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (true) {
      const headerEnd = this.buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) break;

      const headerStr = this.buffer.subarray(0, headerEnd).toString('ascii');
      const match = /Content-Length:\s*(\d+)/i.exec(headerStr);
      if (!match) {
        this.buffer = this.buffer.subarray(headerEnd + 4);
        continue;
      }

      const contentLength = Number.parseInt(match[1], 10);
      const totalLen = headerEnd + 4 + contentLength;
      if (this.buffer.length < totalLen) break;

      const bodyStr = this.buffer.subarray(headerEnd + 4, totalLen).toString('utf8');
      this.buffer = this.buffer.subarray(totalLen);

      try {
        const msg = JSON.parse(bodyStr) as Record<string, unknown>;
        this.dispatchMessage(msg);
      } catch {
        // Ignore malformed non-JSON lines on stdout
      }
    }
  }

  private dispatchMessage(msg: Record<string, unknown>) {
    if (typeof msg.id === 'number' && this.pending.has(msg.id)) {
      const req = this.pending.get(msg.id)!;
      this.pending.delete(msg.id);
      clearTimeout(req.timer);
      if (msg.error) {
        req.reject(new Error(JSON.stringify(msg.error)));
      } else {
        req.resolve(msg.result);
      }
      return;
    }

    if (msg.method === '$/lean/fileProgress') {
      const params = msg.params as
        | { textDocument?: { uri?: string }; processing?: unknown[] }
        | undefined;
      const uri = params?.textDocument?.uri;
      const processing = params?.processing;
      if (uri && Array.isArray(processing) && processing.length === 0) {
        const resolver = this.progressResolvers.get(uri);
        if (resolver) {
          this.progressResolvers.delete(uri);
          resolver();
        }
      }
    }
  }

  private sendNotification(method: string, params: Record<string, unknown>) {
    if (!this.proc || !this.proc.stdin.writable) return;
    this.proc.stdin.write(
      this.encodeMessage({
        jsonrpc: '2.0',
        method,
        params,
      })
    );
  }

  private sendRequest<T = unknown>(
    method: string,
    params: Record<string, unknown>,
    timeoutMs = 15000
  ): Promise<T> {
    if (!this.proc || !this.proc.stdin.writable) {
      return Promise.reject(new Error('Lean LSP process is not running'));
    }
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Lean LSP request timeout (${method})`));
      }, timeoutMs);

      this.pending.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
        timer,
      });

      this.proc!.stdin.write(
        this.encodeMessage({
          jsonrpc: '2.0',
          id,
          method,
          params,
        })
      );
    });
  }

  private async ensureStarted(trace: LspTraceMessage[]): Promise<void> {
    if (this.proc && this.initialized) return;

    const projectDir = path.resolve(process.env.LEAN_PROJECT_DIR || process.cwd());
    this.proc = spawn('lake', ['env', 'lean', '--server'], {
      cwd: projectDir,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    this.proc.stdout.on('data', (chunk: Buffer) => this.handleStdout(chunk));
    this.proc.on('exit', () => {
      this.proc = null;
      this.initialized = false;
      for (const req of this.pending.values()) {
        clearTimeout(req.timer);
        req.reject(new Error('Lean LSP server exited unexpectedly'));
      }
      this.pending.clear();
    });

    const rootUri = `file://${projectDir}`;
    const initParams = {
      processId: process.pid,
      rootUri,
      capabilities: {
        textDocument: {
          hover: { contentFormat: ['markdown', 'plaintext'] },
        },
      },
    };
    trace.push({
      direction: 'client→lean',
      method: 'initialize',
      summary: `Khởi tạo phiên Warm Lean 4 LSP Worker tại ${rootUri}`,
      payload: { jsonrpc: '2.0', id: this.nextId, method: 'initialize', params: { rootUri } },
    });

    await this.sendRequest('initialize', initParams, 20000);
    this.sendNotification('initialized', {});
    this.initialized = true;
  }

  public async analyzeFile(
    rawCode: string,
    virtualFileName: string,
    activeLineNums: number[]
  ): Promise<{ lines: LspExtractedLine[]; trace: LspTraceMessage[] } | null> {
    if (!this.isAvailable()) {
      return null;
    }

    return this.mutex.runExclusive(async () => {
      const trace: LspTraceMessage[] = [];
      await this.ensureStarted(trace);

      const projectDir = path.resolve(process.env.LEAN_PROJECT_DIR || process.cwd());
      const uri = `file://${path.join(projectDir, virtualFileName)}`;

      this.sendNotification('textDocument/didOpen', {
        textDocument: {
          uri,
          languageId: 'lean4',
          version: 1,
          text: rawCode,
        },
      });
      trace.push({
        direction: 'client→lean',
        method: 'textDocument/didOpen',
        summary: `Nạp mã nguồn ảo ${virtualFileName} vào Lean 4 Server`,
        payload: { jsonrpc: '2.0', method: 'textDocument/didOpen', params: { uri, version: 1 } },
      });

      // Mandatory wait for $/lean/fileProgress with empty processing array []
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          this.progressResolvers.delete(uri);
          reject(new Error('Timeout waiting for $/lean/fileProgress []'));
        }, 15000);

        this.progressResolvers.set(uri, () => {
          clearTimeout(timer);
          resolve();
        });
      });

      trace.push({
        direction: 'lean→client',
        method: '$/lean/fileProgress',
        summary: 'Biên dịch hoàn tất: mảng processing trả về rỗng []',
        payload: { method: '$/lean/fileProgress', params: { textDocument: { uri }, processing: [] } },
      });

      const codeLines = rawCode.split('\n');
      const extracted: LspExtractedLine[] = [];

      for (const lineNum of activeLineNums) {
        const lineIndex = lineNum - 1;
        const text = codeLines[lineIndex] ?? '';
        const indentLen = text.length - text.trimStart().length;

        const beforeRes = (await this.sendRequest<{ rendered?: string } | null>(
          '$/lean/plainGoal',
          {
            textDocument: { uri },
            position: { line: lineIndex, character: indentLen },
          }
        ).catch(() => null)) as { rendered?: string } | null;

        const afterRes = (await this.sendRequest<{ rendered?: string } | null>(
          '$/lean/plainGoal',
          {
            textDocument: { uri },
            position: { line: lineIndex, character: text.length },
          }
        ).catch(() => null)) as { rendered?: string } | null;

        if (extracted.length < 2) {
          trace.push({
            direction: 'client→lean',
            method: '$/lean/plainGoal',
            summary: `Trích xuất Goal Before/After tại dòng ${lineNum}`,
            payload: {
              jsonrpc: '2.0',
              method: '$/lean/plainGoal',
              params: {
                textDocument: { uri },
                position: { line: lineIndex, character: text.length },
              },
            },
          });
        }

        const hoverItems: HoverSymbolInfo[] = [];
        for (const cand of extractCandidateHoverColumns(text)) {
          const hoverRes = (await this.sendRequest<{ contents?: { value?: string } } | null>(
            'textDocument/hover',
            {
              textDocument: { uri },
              position: { line: lineIndex, character: cand.col },
            }
          ).catch(() => null)) as { contents?: { value?: string } } | null;

          const val = hoverRes?.contents?.value?.trim();
          if (val) {
            const firstLine = val.split('\n')[0].replace(/^```lean\s*/, '').replace(/```$/, '');
            hoverItems.push({
              token: cand.token,
              kind: 'tactic',
              type_signature: firstLine || cand.token,
              docstring: val.slice(0, 260),
              vi_note: '',
              column: cand.col,
            });
          }
        }

        extracted.push({
          line_num: lineNum,
          code_text: text,
          goal_before: beforeRes?.rendered ?? null,
          goal_after: afterRes?.rendered ?? null,
          hover_items: hoverItems,
        });
      }

      this.sendNotification('textDocument/didClose', { textDocument: { uri } });
      return { lines: extracted, trace };
    });
  }
}

export const leanLspWorker = new WarmLeanLspWorker();
