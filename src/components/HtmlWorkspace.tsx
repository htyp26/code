import React, { useMemo, useRef, useState } from 'react';
import {
  Play,
  Download,
  Upload,
  BookOpen,
  Monitor,
  Smartphone,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
  TerminalSquare,
} from 'lucide-react';
import { HTML_SAMPLES, HtmlSample } from '../data/samples';
import { renderHtmlHighlighted } from '../utils/pythonHighlight';

const QUICK_SNIPPETS: { label: string; snippet: string }[] = [
  { label: '<h1>', snippet: '<h1>Tiêu đề lớn</h1>\n' },
  { label: '<p>', snippet: '<p>Đoạn văn bản mới.</p>\n' },
  { label: '<a>', snippet: '<a href="https://example.com" target="_blank">Liên kết</a>\n' },
  { label: '<img>', snippet: '<img src="https://via.placeholder.com/300x160" alt="Mô tả ảnh">\n' },
  { label: '<ul>', snippet: '<ul>\n  <li>Mục thứ nhất</li>\n  <li>Mục thứ hai</li>\n</ul>\n' },
  {
    label: '<table>',
    snippet: '<table border="1" cellpadding="6">\n  <tr>\n    <th>Cột 1</th>\n    <th>Cột 2</th>\n  </tr>\n  <tr>\n    <td>Dữ liệu 1</td>\n    <td>Dữ liệu 2</td>\n  </tr>\n</table>\n',
  },
];

const DEFAULT_HTML_CODE = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <title>Giới thiệu bản thân</title>
  
</head>

<body>
  
</body>
</html>`;

export const HtmlWorkspace: React.FC = () => {
  const [code, setCode] = useState<string>(DEFAULT_HTML_CODE);
  const [renderedCode, setRenderedCode] = useState<string>(DEFAULT_HTML_CODE);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [isFullscreenPreview, setIsFullscreenPreview] = useState<boolean>(false);
  const [isFullscreenEditor, setIsFullscreenEditor] = useState<boolean>(false);
  const [showSamplesModal, setShowSamplesModal] = useState<boolean>(false);
  const [cursorPos, setCursorPos] = useState<{ ln: number; col: number }>({ ln: 1, col: 0 });
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
  const [showConsole, setShowConsole] = useState<boolean>(false);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);
  const [paneLayout, setPaneLayout] = useState<'split' | 'editor' | 'preview'>('split');
  const [editorFontSize, setEditorFontSize] = useState<number>(13);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreenEditor(false);
        setIsFullscreenPreview(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  // Listen to postMessage logs/alerts from preview iframe
  React.useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data && e.data.__htmlPreviewLog) {
        setConsoleLogs((prev) => [...prev.slice(-29), String(e.data.__htmlPreviewLog)]);
        setShowConsole(true);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Debounced auto-preview update
  React.useEffect(() => {
    if (!autoRefresh) return;
    const timer = setTimeout(() => {
      setRenderedCode(code);
    }, 220);
    return () => clearTimeout(timer);
  }, [code, autoRefresh]);

  const srcDoc = useMemo(() => {
    const bridgeScript = `
      <script>
        (function() {
          var _log = console.log;
          console.log = function() {
            var msg = Array.prototype.slice.call(arguments).map(String).join(' ');
            window.parent.postMessage({ __htmlPreviewLog: 'console.log: ' + msg }, '*');
            if (_log) _log.apply(console, arguments);
          };
          window.alert = function(msg) {
            window.parent.postMessage({ __htmlPreviewLog: 'Thông báo (alert): ' + String(msg) }, '*');
          };
          window.onerror = function(message, source, lineno) {
            window.parent.postMessage({ __htmlPreviewLog: 'Lỗi dòng ' + lineno + ': ' + message }, '*');
          };
        })();
      </script>
    `;
    if (renderedCode.includes('</head>')) {
      return renderedCode.replace('</head>', `${bridgeScript}</head>`);
    }
    return bridgeScript + renderedCode;
  }, [renderedCode]);

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const updateCursorStats = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart ?? 0;
    const before = el.value.slice(0, pos);
    const lines = before.split('\n');
    setCursorPos({
      ln: lines.length,
      col: lines[lines.length - 1].length,
    });
  };

  const insertSnippet = (snippet: string) => {
    const ta = textareaRef.current;
    if (!ta) {
      setCode((prev) => prev + '\n' + snippet);
      return;
    }
    const start = ta.selectionStart ?? code.length;
    const end = ta.selectionEnd ?? code.length;
    const next = code.slice(0, start) + snippet + code.slice(end);
    setCode(next);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + snippet.length;
      ta.setSelectionRange(pos, pos);
      updateCursorStats(ta);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const next = code.slice(0, start) + '  ' + code.slice(end);
      setCode(next);
      requestAnimationFrame(() => {
        ta.setSelectionRange(start + 2, start + 2);
        updateCursorStats(ta);
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const lineStart = code.lastIndexOf('\n', start - 1) + 1;
      const indentMatch = code.slice(lineStart, start).match(/^(\s*)/);
      const indent = indentMatch ? indentMatch[1] : '';
      const next = code.slice(0, start) + '\n' + indent + code.slice(end);
      setCode(next);
      requestAnimationFrame(() => {
        const nextPos = start + 1 + indent.length;
        ta.setSelectionRange(nextPos, nextPos);
        updateCursorStats(ta);
      });
    }
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([code], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadSample = (sample: HtmlSample) => {
    setCode(sample.code);
    setRenderedCode(sample.code);
    setConsoleLogs([]);
    setShowSamplesModal(false);
  };

  const lineCount = Math.max(1, code.split('\n').length);

  return (
    <div className="flex flex-col h-full min-h-0 gap-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".html,.htm,.txt"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (!picked) return;
          const reader = new FileReader();
          reader.onload = () => {
            const text = String(reader.result ?? '');
            setCode(text);
            setRenderedCode(text);
          };
          reader.readAsText(picked);
          e.target.value = '';
        }}
      />

      {/* HTML Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 sm:gap-2.5 bg-white border border-slate-200 rounded-lg px-2.5 sm:px-3 py-2 shrink-0">
        {/* Left: Quick HTML Tag Snippets (horizontally scrollable on phones) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
          <span className="text-xs font-medium text-slate-600 mr-0.5 whitespace-nowrap shrink-0">Chèn thẻ:</span>
          {QUICK_SNIPPETS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => insertSnippet(item.snippet)}
              className="px-2.5 py-1 min-h-[32px] sm:min-h-0 text-xs font-code bg-slate-50 border border-slate-200 text-slate-700 rounded hover:bg-sky-50 hover:border-sky-300 hover:text-sky-800 transition-colors whitespace-nowrap shrink-0"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Right: Actions + Pane Layout Switcher */}
        <div className="flex items-center justify-between lg:justify-end gap-1.5 sm:gap-2 flex-wrap shrink-0">
          {/* Layout Switcher (works across Mobile, Tablet & Desktop) */}
          <div
            className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200"
            role="tablist"
            aria-label="Bố cục trình soạn thảo HTML"
          >
            <button
              type="button"
              role="tab"
              aria-selected={paneLayout === 'editor'}
              onClick={() => setPaneLayout('editor')}
              className={`px-2.5 py-1 min-h-[30px] text-xs font-medium rounded transition-colors whitespace-nowrap ${
                paneLayout === 'editor' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Soạn mã
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={paneLayout === 'split'}
              onClick={() => setPaneLayout('split')}
              className={`px-2.5 py-1 min-h-[30px] text-xs font-medium rounded transition-colors whitespace-nowrap ${
                paneLayout === 'split' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Chia đôi
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={paneLayout === 'preview'}
              onClick={() => setPaneLayout('preview')}
              className={`px-2.5 py-1 min-h-[30px] text-xs font-medium rounded transition-colors whitespace-nowrap ${
                paneLayout === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Xem trước
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <label className="hidden xl:inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none mr-1 whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
              />
              Tự động xem trước
            </label>

            <button
              type="button"
              onClick={() => setShowSamplesModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="sm:hidden">Mẫu</span>
              <span className="hidden sm:inline">Bài mẫu HTML</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Mở .html
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tải index.html</span>
              <span className="sm:hidden">Tải về</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRenderedCode(code);
                setRefreshNonce((n) => n + 1);
                if (paneLayout === 'editor') setPaneLayout('preview');
              }}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-white bg-[#0284C7] rounded-md hover:bg-[#0369A1] transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Chạy HTML
            </button>
          </div>
        </div>
      </div>

      {/* Split HTML Editor & Live Browser Preview */}
      <div
        className={`flex-1 min-h-0 grid gap-2.5 sm:gap-3 ${
          paneLayout === 'split'
            ? 'grid-cols-1 grid-rows-2 lg:grid-cols-2 lg:grid-rows-1'
            : 'grid-cols-1 grid-rows-1'
        }`}
      >
        {/* Left Pane: HTML Code Editor */}
        <div
          className={`flex-col bg-white border border-slate-200 rounded-lg overflow-hidden ${
            isFullscreenEditor
              ? 'fixed inset-2 sm:inset-4 z-50 shadow-2xl flex'
              : paneLayout === 'preview'
              ? 'hidden'
              : 'flex min-h-0 h-full'
          }`}
        >
          <div className="flex items-center justify-between gap-2 h-9 px-2.5 sm:px-3 bg-[#F8FAFC] border-b border-slate-200 shrink-0">
            <span className="text-xs font-medium text-slate-800 truncate">
              <span className="sm:hidden">index.html</span>
              <span className="hidden sm:inline">index.html — Trình soạn thảo HTML &amp; CSS</span>
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="flex items-center gap-0.5 bg-white border border-slate-200 rounded px-0.5">
                <button
                  type="button"
                  onClick={() => setEditorFontSize((s) => Math.max(10, s - 1))}
                  title="Giảm cỡ chữ"
                  aria-label="Giảm cỡ chữ"
                  className="px-1.5 py-0.5 min-w-[26px] text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                >
                  A-
                </button>
                <span className="hidden sm:inline text-[11px] text-slate-500 tabular-nums px-1">
                  {editorFontSize}
                </span>
                <button
                  type="button"
                  onClick={() => setEditorFontSize((s) => Math.min(22, s + 1))}
                  title="Tăng cỡ chữ"
                  aria-label="Tăng cỡ chữ"
                  className="px-1.5 py-0.5 min-w-[26px] text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                >
                  A+
                </button>
              </div>
              <span className="text-[11px] sm:text-xs text-slate-500 tabular-nums whitespace-nowrap">
                Ln: {cursorPos.ln} · Col: {cursorPos.col}
              </span>
              {isFullscreenEditor && (
                <button
                  type="button"
                  onClick={() => {
                    setRenderedCode(code);
                    setRefreshNonce((n) => n + 1);
                    setIsFullscreenEditor(false);
                    if (paneLayout === 'editor') setPaneLayout('split');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#0284C7] rounded hover:bg-[#0369A1] transition-colors whitespace-nowrap"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Xem kết quả
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsFullscreenEditor((v) => !v);
                  requestAnimationFrame(() => textareaRef.current?.focus());
                }}
                title={isFullscreenEditor ? 'Thu nhỏ trình soạn thảo (Esc)' : 'Mở rộng toàn màn hình viết mã'}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded transition-colors whitespace-nowrap"
              >
                {isFullscreenEditor ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Thu nhỏ</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Mở rộng</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {isFullscreenEditor && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border-b border-slate-200 overflow-x-auto no-scrollbar shrink-0">
              <span className="text-xs font-medium text-slate-500 mr-0.5 whitespace-nowrap shrink-0">
                Chèn nhanh:
              </span>
              {QUICK_SNIPPETS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertSnippet(item.snippet)}
                  className="px-2 py-0.5 text-xs font-code bg-slate-50 border border-slate-200 text-slate-700 rounded hover:bg-sky-50 hover:border-sky-300 hover:text-sky-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 min-h-0 flex relative overflow-hidden bg-white">
            {/* Line numbers */}
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="w-10 sm:w-11 bg-[#F8FAFC] border-r border-slate-200 text-slate-400 text-right pr-2 sm:pr-2.5 pt-2 pb-6 font-code overflow-hidden select-none shrink-0 tabular-nums"
              style={{ fontSize: `${editorFontSize}px`, lineHeight: 1.5 }}
            >
              {Array.from({ length: lineCount }, (_, idx) => (
                <div key={idx}>{idx + 1}</div>
              ))}
            </div>

            {/* Highlighted code + textarea */}
            <div className="relative flex-1 min-w-0 h-full overflow-hidden">
              <pre
                ref={highlightRef}
                aria-hidden="true"
                className="code-layer absolute inset-0 m-0 px-3 py-2 overflow-hidden whitespace-pre pointer-events-none select-none"
                style={{ fontSize: `${editorFontSize}px`, lineHeight: 1.5 }}
              >
                {renderHtmlHighlighted(code)}
                {'\n'}
              </pre>
              <textarea
                ref={textareaRef}
                value={code}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                wrap="off"
                onChange={(e) => {
                  setCode(e.target.value);
                  updateCursorStats(e.target);
                }}
                onScroll={syncScroll}
                onKeyDown={handleKeyDown}
                onClick={(e) => updateCursorStats(e.currentTarget)}
                onKeyUp={(e) => updateCursorStats(e.currentTarget)}
                className="code-layer idle-scroll overscroll-contain relative w-full h-full m-0 px-3 py-2 bg-transparent text-transparent caret-slate-900 outline-none border-none resize-none overflow-auto whitespace-pre"
                style={{ fontSize: `${editorFontSize}px`, lineHeight: 1.5 }}
                aria-label="Soạn thảo mã HTML"
              />
            </div>
          </div>
        </div>

        {/* Right Pane: Live Browser Preview */}
        <div
          className={`flex-col bg-white border border-slate-200 rounded-lg overflow-hidden ${
            isFullscreenPreview
              ? 'fixed inset-2 sm:inset-4 z-50 shadow-2xl flex'
              : paneLayout === 'editor'
              ? 'hidden'
              : 'flex min-h-0 h-full'
          }`}
        >
          {/* Browser Chrome Header */}
          <div className="flex items-center justify-between gap-2 h-9 px-3 bg-[#F8FAFC] border-b border-slate-200 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-medium text-slate-800 whitespace-nowrap">Xem trước trực tiếp</span>
              <span className="text-xs text-slate-400 hidden sm:inline">/</span>
              <span className="text-xs text-slate-500 font-code truncate hidden sm:inline">
                index.html
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                title="Giao diện máy tính"
                className={`p-1.5 rounded transition-colors ${
                  previewDevice === 'desktop'
                    ? 'bg-white text-slate-900 border border-slate-200'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                title="Giao diện điện thoại"
                className={`p-1.5 rounded transition-colors ${
                  previewDevice === 'mobile'
                    ? 'bg-white text-slate-900 border border-slate-200'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenderedCode(code);
                  setRefreshNonce((n) => n + 1);
                }}
                title="Tải lại xem trước"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowConsole((v) => !v)}
                title="Bật/tắt bảng thông báo JS"
                className={`p-1.5 rounded transition-colors ${
                  showConsole ? 'bg-sky-50 text-sky-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <TerminalSquare className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreenPreview((v) => !v)}
                title={isFullscreenPreview ? 'Thu nhỏ' : 'Phóng to toàn màn hình'}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded transition-colors"
              >
                {isFullscreenPreview ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Preview Viewport */}
          <div className="flex-1 min-h-0 bg-slate-100 flex justify-center overflow-auto">
            <iframe
              key={refreshNonce}
              title="Xem trước trang HTML"
              srcDoc={srcDoc}
              sandbox="allow-scripts"
              className={`bg-white h-full border-0 transition-all ${
                previewDevice === 'mobile'
                  ? 'w-[375px] max-w-full my-3 rounded-lg border border-slate-300 shadow-sm'
                  : 'w-full'
              }`}
            />
          </div>

          {/* Optional Console Drawer */}
          {showConsole && (
            <div className="h-28 border-t border-slate-200 bg-slate-50 flex flex-col shrink-0">
              <div className="flex items-center justify-between px-3 py-1 border-b border-slate-200 text-xs text-slate-600">
                <span className="font-medium">Bảng thông báo (Console / Alert)</span>
                <button
                  type="button"
                  onClick={() => setConsoleLogs([])}
                  className="text-slate-500 hover:text-slate-900"
                >
                  Xóa
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-1.5 font-code text-xs text-slate-800 space-y-0.5">
                {consoleLogs.length === 0 ? (
                  <div className="text-slate-400">Chưa có thông báo nào.</div>
                ) : (
                  consoleLogs.map((log, i) => <div key={i}>{log}</div>)
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* HTML Samples Modal */}
      {showSamplesModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShowSamplesModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Bài mẫu thiết kế web HTML & CSS
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chọn một mẫu trang web để học và chỉnh sửa trực tiếp
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSamplesModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                aria-label="Đóng danh sách bài mẫu HTML"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-[65vh] overflow-y-auto">
              {HTML_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample)}
                  className="w-full px-5 py-3.5 text-left hover:bg-sky-50/60 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">{sample.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{sample.topic}</div>
                  </div>
                  <span className="text-xs font-medium text-[#0284C7] whitespace-nowrap shrink-0">
                    Dùng mẫu này
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
