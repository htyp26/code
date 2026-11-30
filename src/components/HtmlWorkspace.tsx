import React, { useMemo, useRef, useState } from 'react';
import {
  Play,
  Download,
  Upload,
  Monitor,
  Smartphone,
  Maximize2,
  Minimize2,
  RotateCw,
  TerminalSquare,
  ImagePlus,
  Trash2,
  Check,
  Music,
  Film,
} from 'lucide-react';
import { renderHtmlHighlighted } from '../utils/pythonHighlight';

type MediaKind = 'image' | 'audio' | 'video';

interface UploadedMediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  dataUrl: string;
}

function detectMediaKind(file: File): MediaKind {
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('image/')) return 'image';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)) return 'audio';
  if (['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv'].includes(ext)) return 'video';
  return 'image';
}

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
  const [cursorPos, setCursorPos] = useState<{ ln: number; col: number }>({ ln: 1, col: 0 });
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
  const [showConsole, setShowConsole] = useState<boolean>(false);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);
  const [paneLayout, setPaneLayout] = useState<'split' | 'editor' | 'preview'>('split');
  const [editorFontSize, setEditorFontSize] = useState<number>(13);
  const [uploadedMedia, setUploadedMedia] = useState<UploadedMediaAsset[]>([]);
  const [showMediaModal, setShowMediaModal] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreenEditor(false);
        setIsFullscreenPreview(false);
        setShowMediaModal(false);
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
    let resolvedHtml = renderedCode;
    if (uploadedMedia.length > 0) {
      const lookup = new Map<string, string>();
      for (const item of uploadedMedia) {
        const clean = item.name.trim().toLowerCase();
        if (clean) lookup.set(clean, item.dataUrl);
      }
      const resolveRef = (rawPath: string): string | null => {
        const trimmed = rawPath.trim();
        if (/^(https?:|data:|blob:|mailto:|#)/i.test(trimmed)) return null;
        const normalized = trimmed.replace(/^\.\//, '').replace(/^\/+/, '').toLowerCase();
        if (lookup.has(normalized)) return lookup.get(normalized)!;
        const base = normalized.split('/').pop() ?? '';
        if (base && lookup.has(base)) return lookup.get(base)!;
        return null;
      };

      resolvedHtml = resolvedHtml.replace(
        /\b(src|poster)\s*=\s*(["'])([^"']+)\2/gi,
        (full, attr, quote, val) => {
          const hit = resolveRef(val);
          return hit ? `${attr}=${quote}${hit}${quote}` : full;
        }
      );

      resolvedHtml = resolvedHtml.replace(
        /url\(\s*(["']?)([^"')]+)\1\s*\)/gi,
        (full, quote, val) => {
          const hit = resolveRef(val);
          return hit ? `url(${quote}${hit}${quote})` : full;
        }
      );
    }

    if (resolvedHtml.includes('</head>')) {
      return resolvedHtml.replace('</head>', `${bridgeScript}</head>`);
    }
    return bridgeScript + resolvedHtml;
  }, [renderedCode, uploadedMedia]);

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

  const handleUploadMedia = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    Array.from(fileList).forEach((file) => {
      const kind = detectMediaKind(file);
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result ?? '');
        if (!dataUrl) return;
        setUploadedMedia((prev) => {
          const existingIdx = prev.findIndex((p) => p.name.toLowerCase() === file.name.toLowerCase());
          if (existingIdx !== -1) {
            return prev.map((p, idx) => (idx === existingIdx ? { ...p, kind, dataUrl } : p));
          }
          return [
            ...prev,
            {
              id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              name: file.name,
              kind,
              dataUrl,
            },
          ];
        });
      };
      reader.readAsDataURL(file);
    });
  };

  const buildMediaTag = (asset: UploadedMediaAsset) => {
    if (asset.kind === 'audio') {
      return `<audio src="${asset.name}" controls></audio>`;
    }
    if (asset.kind === 'video') {
      return `<video src="${asset.name}" width="360" controls></video>`;
    }
    return `<img src="${asset.name}" alt="${asset.name.replace(/\.[^.]+$/, '')}" width="300">`;
  };

  const insertMediaTag = (asset: UploadedMediaAsset) => {
    const tag = `${buildMediaTag(asset)}\n`;
    const ta = textareaRef.current;
    if (!ta) {
      setCode((prev) => prev + '\n' + tag);
      setShowMediaModal(false);
      return;
    }
    const start = ta.selectionStart ?? code.length;
    const end = ta.selectionEnd ?? code.length;
    const next = code.slice(0, start) + tag + code.slice(end);
    setCode(next);
    setShowMediaModal(false);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + tag.length;
      ta.setSelectionRange(pos, pos);
      updateCursorStats(ta);
    });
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

      <input
        ref={mediaInputRef}
        type="file"
        accept="image/*,audio/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleUploadMedia(e.target.files);
          e.target.value = '';
        }}
      />

      {/* HTML Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-2.5 bg-white border border-slate-200 rounded-lg px-2.5 sm:px-3 py-2 shrink-0">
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

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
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
            onClick={() => setShowMediaModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{uploadedMedia.length > 0 ? `Media (${uploadedMedia.length})` : 'Thêm media'}</span>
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

      {/* Local Media Manager Modal (Image, Audio, Video) */}
      {showMediaModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowMediaModal(false)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[85dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-200 shrink-0">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  Ảnh, Âm thanh &amp; Video dùng trong HTML
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tải tệp từ điện thoại hoặc máy tính rồi ghi đúng tên tệp vào <code className="font-code">src=&quot;...&quot;</code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMediaModal(false)}
                className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
              >
                Đóng
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 space-y-1.5 leading-relaxed">
                <div>
                  <strong>Cách 1 (Tệp từ điện thoại/máy):</strong> Chọn tệp ảnh, nhạc, video bên dưới (nên đổi tên ngắn như{' '}
                  <code className="font-code">anh1.jpg</code>, <code className="font-code">nhac.mp3</code>,{' '}
                  <code className="font-code">video.mp4</code>) rồi viết:
                </div>
                <div className="font-code text-[11px] text-[#0369A1] space-y-0.5 pl-2">
                  <div>&lt;img src=&quot;anh1.jpg&quot; width=&quot;300&quot;&gt;</div>
                  <div>&lt;audio src=&quot;nhac.mp3&quot; controls&gt;&lt;/audio&gt;</div>
                  <div>&lt;video src=&quot;video.mp4&quot; width=&quot;360&quot; controls&gt;&lt;/video&gt;</div>
                </div>
                <div>
                  <strong>Cách 2 (Liên kết trên mạng):</strong> Dán trực tiếp URL <code className="font-code text-[#0369A1]">https://...</code> vào thuộc tính <code className="font-code">src</code>.
                </div>
              </div>

              <button
                type="button"
                onClick={() => mediaInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg transition-colors"
              >
                <ImagePlus className="w-4 h-4" />
                Chọn Ảnh / Âm thanh / Video từ máy
              </button>

              {uploadedMedia.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Chưa có tệp media nào được thêm trong phiên làm việc này.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {uploadedMedia.map((item) => (
                    <div key={item.id} className="p-2.5 sm:p-3 flex items-center gap-3 bg-white">
                      {item.kind === 'image' ? (
                        <img
                          src={item.dataUrl}
                          alt={item.name}
                          className="w-12 h-12 rounded object-cover border border-slate-200 shrink-0"
                        />
                      ) : item.kind === 'audio' ? (
                        <div className="w-12 h-12 rounded bg-sky-50 border border-sky-200 flex items-center justify-center text-[#0284C7] shrink-0">
                          <Music className="w-5 h-5" />
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                          <Film className="w-5 h-5" />
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setUploadedMedia((prev) =>
                              prev.map((m) => (m.id === item.id ? { ...m, name: val } : m))
                            );
                          }}
                          aria-label="Tên tệp media"
                          className="w-full px-2 py-1 text-xs font-code text-slate-900 border border-slate-200 rounded focus:outline-none focus:border-[#0284C7]"
                        />
                        <div className="text-[11px] text-slate-500 mt-1 font-code truncate">
                          {buildMediaTag(item)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            insertMediaTag(item);
                            setCopiedId(item.id);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] text-xs font-medium text-[#0284C7] bg-sky-50 hover:bg-sky-100 rounded transition-colors whitespace-nowrap"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Đã chèn
                            </>
                          ) : (
                            'Chèn thẻ'
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setUploadedMedia((prev) => prev.filter((m) => m.id !== item.id))
                          }
                          title="Xóa tệp"
                          aria-label={`Xóa ${item.name}`}
                          className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded hover:bg-slate-100 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
