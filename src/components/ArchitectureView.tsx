import { useEffect, useState } from 'react';
import { Cpu, Database, Layers, Terminal } from 'lucide-react';
import type { SystemStats } from '../types/lean.ts';

const LSP_STEPS = [
  {
    id: 'init',
    step: '01',
    title: 'Khởi tạo Warm Worker (1 lần duy nhất)',
    method: 'initialize → initialized',
    direction: 'Backend → lake env lean --server',
    note: 'Giữ duy nhất 1 tiến trình Lean 4 chạy thường trực (tránh nạp lại Mathlib 2–4 GB RAM cho mỗi HTTP request) và bọc bằng AsyncMutex để xử lý tuần tự.',
    json: `Content-Length: 168\r\n\r\n{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "processId": 1024,
    "rootUri": "file:///workspace/lean-mathlib"
  }
}`,
  },
  {
    id: 'open',
    step: '02',
    title: 'Nạp file .lean ảo cần phân tích',
    method: 'textDocument/didOpen',
    direction: 'Backend → Lean 4 Server',
    note: 'Gửi toàn bộ nội dung bài học dưới một URI ảo như file:///workspace/Lesson01.lean qua stdin JSON-RPC 2.0.',
    json: `{
  "jsonrpc": "2.0",
  "method": "textDocument/didOpen",
  "params": {
    "textDocument": {
      "uri": "file:///workspace/Lesson01.lean",
      "languageId": "lean4",
      "version": 1,
      "text": "theorem zero_add_eq (n : ℕ) : 0 + n = n := by\\n  induction n with ..."
    }
  }
}`,
  },
  {
    id: 'progress',
    step: '03',
    title: 'Chờ biên dịch hoàn tất (Bước bắt buộc)',
    method: '$/lean/fileProgress',
    direction: 'Lean 4 Server → Backend',
    note: 'Lắng nghe liên tục thông báo $/lean/fileProgress. Chỉ khi mảng processing trả về rỗng [] mới bắt đầu truy vấn trạng thái chứng minh để không bị thiếu dữ liệu.',
    json: `{
  "jsonrpc": "2.0",
  "method": "$/lean/fileProgress",
  "params": {
    "textDocument": {
      "uri": "file:///workspace/Lesson01.lean",
      "version": 1
    },
    "processing": []
  }
}`,
  },
  {
    id: 'goal',
    step: '04',
    title: 'Trích xuất Proof State từng dòng',
    method: '$/lean/plainGoal',
    direction: 'Backend ↔ Lean 4 Server',
    note: 'Với mỗi dòng chứa tactic, gửi 2 request: vị trí đầu dòng (lấy Goal Before) và vị trí cuối dòng hiện tại (lấy Goal After).',
    json: `{
  "jsonrpc": "2.0",
  "id": 42,
  "method": "$/lean/plainGoal",
  "params": {
    "textDocument": { "uri": "file:///workspace/Lesson01.lean" },
    "position": { "line": 5, "character": 14 }
  }
}`,
  },
  {
    id: 'hover',
    step: '05',
    title: 'Trích xuất chữ ký kiểu & tài liệu gốc',
    method: 'textDocument/hover',
    direction: 'Backend ↔ Lean 4 Server',
    note: 'Gửi tọa độ (line, character) của từng định lý/tactic quan trọng để lấy type signature và docstring gốc, lưu vào cột hover_json.',
    json: `{
  "jsonrpc": "2.0",
  "id": 43,
  "method": "textDocument/hover",
  "params": {
    "textDocument": { "uri": "file:///workspace/Lesson01.lean" },
    "position": { "line": 6, "character": 8 }
  }
}`,
  },
];

export function ArchitectureView() {
  const [selectedStepId, setSelectedStepId] = useState(LSP_STEPS[3].id);
  const [stats, setStats] = useState<SystemStats | null>(null);

  useEffect(() => {
    fetch('/api/stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SystemStats | null) => {
        if (data) setStats(data);
      })
      .catch(() => {});
  }, []);

  const activeStep = LSP_STEPS.find((s) => s.id === selectedStepId) ?? LSP_STEPS[0];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Kiến trúc Hệ thống & Giao thức Lean 4 LSP
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 max-w-3xl leading-relaxed">
          Luồng kết nối 4 thành phần: Frontend CodeMirror 6, Backend API điều phối pipeline AI, Warm Lean 4 LSP Worker và cơ sở dữ liệu SQLite tiền xử lý cho giai đoạn MVP siêu nhẹ.
        </p>
      </div>

      {/* 4 Core Components Strip */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 mb-2">
            <Layers className="w-4 h-4" />
            <span>01. Frontend CodeMirror 6</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Bố cục 2 cột đồng bộ, chế độ chỉ đọc có chấm đánh dấu lề, điều hướng phím mũi tên và tooltip từ điển 0ms trên mọi máy cấu hình thấp hay iPad.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 mb-2">
            <Cpu className="w-4 h-4" />
            <span>02. Backend API & AI Pipeline</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Kiểm tra SHA-256 tránh phân tích trùng lặp, lọc dòng không đổi trạng thái và gọi Gemini Structured Output để giải thích chuẩn sư phạm tiếng Việt.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 mb-2">
            <Terminal className="w-4 h-4" />
            <span>03. Warm Lean 4 LSP Worker</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Giao tiếp JSON-RPC 2.0 với <code className="font-mono">lake env lean --server</code> qua stdin/stdout, bảo vệ bằng khóa tuần tự AsyncMutex.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 mb-2">
            <Database className="w-4 h-4" />
            <span>04. Cơ sở dữ liệu SQLite</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Lưu sẵn toàn bộ bài học, trạng thái từng dòng và từ điển trong <code className="font-mono">{stats?.db_path ?? 'lean4vi.sqlite'}</code> để phục vụ hàng trăm học sinh dưới 150 MB RAM.
          </p>
        </div>
      </section>

      {/* Interactive LSP JSON-RPC Protocol Explorer */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Chuỗi thông điệp JSON-RPC 2.0 tới Lean 4 Server
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn từng bước bên trái để xem cấu trúc gói tin có header <code className="font-mono">Content-Length</code>.
            </p>
          </div>
          <span className="text-xs text-slate-500">
            Trạng thái máy chủ hiện tại:{' '}
            <strong className="text-slate-900">
              {stats?.lean_binary_available
                ? 'Đã gắn Warm Lean 4 Binary (Stage 2)'
                : 'Chế độ SQLite + Gemini Pipeline (Stage 1 MVP)'}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4">
          <div className="lg:col-span-5 space-y-2">
            {LSP_STEPS.map((s) => {
              const active = s.id === activeStep.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStepId(s.id)}
                  className={`w-full text-left rounded-lg border px-3.5 py-3 transition-colors ${
                    active
                      ? 'bg-blue-50/70 border-blue-300 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {s.step}. {s.title}
                    </span>
                    <code className="font-mono text-[11px] text-blue-700 shrink-0">
                      {s.method}
                    </code>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                <span className="font-semibold text-slate-900">{activeStep.title}</span>
                <span className="font-mono">{activeStep.direction}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mb-3.5">
                {activeStep.note}
              </p>
              <pre className="font-mono text-xs leading-relaxed bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto">
                {activeStep.json}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* SQLite Schema & Live Row Counts */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Cấu trúc 3 bảng SQLite thực tế đang vận hành
          </h2>
          {stats && (
            <div className="text-xs text-slate-500 tabular-nums">
              {stats.lessons_count} bài học · {stats.annotations_count} dòng giải phẫu ·{' '}
              {stats.glossary_count} mục từ điển
            </div>
          )}
        </div>

        <div className="overflow-x-auto pt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Bảng</th>
                <th className="py-2.5 pr-4 font-semibold">Các trường chính</th>
                <th className="py-2.5 pr-4 font-semibold">Mục đích</th>
                <th className="py-2.5 text-right font-semibold">Bản ghi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-3 pr-4 font-mono font-semibold text-blue-700">lessons</td>
                <td className="py-3 pr-4 font-mono text-[11.5px]">
                  id, title, topic, raw_code, code_hash (SHA-256), status
                </td>
                <td className="py-3 pr-4">
                  Quản lý danh sách bài học theo chủ đề và kiểm tra trùng lặp nội dung.
                </td>
                <td className="py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                  {stats?.lessons_count ?? '—'}
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono font-semibold text-blue-700">
                  line_annotations
                </td>
                <td className="py-3 pr-4 font-mono text-[11.5px]">
                  lesson_id, line_num, code_text, goal_before, goal_after, hover_json, vi_summary, vi_detail
                </td>
                <td className="py-3 pr-4">
                  Lưu toàn bộ dữ liệu giải phẫu từng dòng để đọc tức thì trong 1 lần gọi API.
                </td>
                <td className="py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                  {stats?.annotations_count ?? '—'}
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono font-semibold text-blue-700">glossary</td>
                <td className="py-3 pr-4 font-mono text-[11.5px]">
                  token, category (symbol/tactic), vi_name, vi_short_desc, example
                </td>
                <td className="py-3 pr-4">
                  Từ điển tĩnh tiếng Việt cho ký hiệu (⊢, ∀, ∃) và tactic (intro, rw, simp).
                </td>
                <td className="py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                  {stats?.glossary_count ?? '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
