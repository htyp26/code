import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Square,
  RotateCcw,
  BookOpen,
  Download,
  Plus,
  X,
  Terminal,
  FileCode2,
  Columns2,
} from 'lucide-react';
import { IdleShell, ShellEntry } from './IdleShell';
import { IdleEditor, PythonFileTab } from './IdleEditor';
import { pythonRuntime } from '../services/pythonRuntime';
import { PYTHON_SAMPLES, PythonSample } from '../data/samples';

export type PythonViewMode = 'shell' | 'editor' | 'split';

const INITIAL_BANNER_LINES = [
  'Python 3.8.7 (tags/v3.8.7:6503f05, Dec 21 2020, 17:59:51) [MSC v.1928 64 bit (AMD64)] on win32',
  'Type "help", "copyright", "credits" or "license()" for more information.',
];

let uidCounter = 1;
const nextId = (prefix = 'id') => `${prefix}_${uidCounter++}`;

const createInitialEntries = (): ShellEntry[] =>
  INITIAL_BANNER_LINES.map((text) => ({
    id: nextId('banner'),
    type: 'banner',
    text,
  }));

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type ShellEntryInput = DistributiveOmit<ShellEntry, 'id'>;

export const PythonWorkspace: React.FC = () => {
  const [viewMode, setViewMode] = useState<PythonViewMode>('shell');
  const [entries, setEntries] = useState<ShellEntry[]>(createInitialEntries);
  const [files, setFiles] = useState<PythonFileTab[]>([
    {
      id: 'file_1',
      filename: 'Bai1.py',
      code: '',
      savedCode: '',
    },
  ]);
  const [activeFileId, setActiveFileId] = useState<string>('file_1');
  const [fontSize, setFontSize] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 16 : 15
  );
  const [showLineNumbers, setShowLineNumbers] = useState<boolean>(false);
  const [runtimeStatus, setRuntimeStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    pythonRuntime.isLoaded() ? 'ready' : 'idle'
  );
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [waitingInput, setWaitingInput] = useState<{ prompt: string } | null>(null);
  const [multilineBuffer, setMultilineBuffer] = useState<string[]>([]);
  const [promptSymbol, setPromptSymbol] = useState<'>>> ' | '... '>('>>> ');
  const [autoIndent, setAutoIndent] = useState<string>('');
  const [showSamplesModal, setShowSamplesModal] = useState<boolean>(false);

  const inputResolverRef = useRef<((val: string) => void) | null>(null);
  const inputPromptRef = useRef<string>('');

  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];

  const appendEntry = useCallback((entry: ShellEntryInput) => {
    setEntries((prev) => [...prev, { ...entry, id: nextId(entry.type) } as ShellEntry]);
  }, []);

  // Preload Pyodide cleanly in the background on mount
  useEffect(() => {
    let mounted = true;
    pythonRuntime.setOutputHandler({
      onStdout: (text) => {
        if (!mounted) return;
        setEntries((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.type === 'stdout') {
            return [...prev.slice(0, -1), { ...last, text: last.text + text }];
          }
          return [...prev, { id: nextId('out'), type: 'stdout', text }];
        });
      },
      onStderr: (text) => {
        if (!mounted) return;
        setEntries((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.type === 'stderr') {
            return [...prev.slice(0, -1), { ...last, text: last.text + text }];
          }
          return [...prev, { id: nextId('err'), type: 'stderr', text }];
        });
      },
      onRequestInput: (prompt) => {
        return new Promise<string>((resolve) => {
          inputPromptRef.current = prompt;
          inputResolverRef.current = resolve;
          setWaitingInput({ prompt });
        });
      },
    });

    if (!pythonRuntime.isLoaded()) {
      setRuntimeStatus('loading');
      pythonRuntime
        .ensureReady()
        .then(() => {
          if (mounted) setRuntimeStatus('ready');
        })
        .catch(() => {
          if (mounted) setRuntimeStatus('error');
        });
    }

    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmitRuntimeInput = useCallback((val: string) => {
    const prompt = inputPromptRef.current;
    const resolver = inputResolverRef.current;
    inputResolverRef.current = null;
    inputPromptRef.current = '';
    setWaitingInput(null);

    setEntries((prev) => [
      ...prev,
      { id: nextId('in'), type: 'input_record', prompt, value: val },
    ]);

    if (resolver) {
      resolver(val);
    }
  }, []);

  const handleInterrupt = useCallback(() => {
    pythonRuntime.interrupt();
    if (inputResolverRef.current) {
      inputResolverRef.current = null;
    }
    setWaitingInput(null);
    setIsRunning(false);
    setMultilineBuffer([]);
    setPromptSymbol('>>> ');
    setAutoIndent('');
  }, []);

  const handleRestartShell = useCallback(async () => {
    handleInterrupt();
    await pythonRuntime.resetNamespace();
    appendEntry({
      type: 'restart',
      text: '================ RESTART: Shell ================',
    });
  }, [appendEntry, handleInterrupt]);

  const handleClearShell = useCallback(() => {
    setEntries(createInitialEntries());
    setMultilineBuffer([]);
    setPromptSymbol('>>> ');
    setAutoIndent('');
  }, []);

  const handleSubmitCommandLine = useCallback(
    async (line: string) => {
      appendEntry({
        type: 'command',
        prompt: promptSymbol,
        code: line,
      });

      if (promptSymbol === '... ') {
        if (line.trim() === '') {
          const fullCode = multilineBuffer.join('\n');
          setMultilineBuffer([]);
          setPromptSymbol('>>> ');
          setAutoIndent('');
          setIsRunning(true);
          try {
            if (!pythonRuntime.isLoaded()) setRuntimeStatus('loading');
            await pythonRuntime.runShellCommand(fullCode);
            setRuntimeStatus('ready');
          } catch (err) {
            appendEntry({
              type: 'stderr',
              text: `${err instanceof Error ? err.message : String(err)}\n`,
            });
          } finally {
            setIsRunning(false);
          }
          return;
        }

        const nextLines = [...multilineBuffer, line];
        setMultilineBuffer(nextLines);
        const leading = line.match(/^(\s*)/)?.[1] ?? '';
        setAutoIndent(line.trimEnd().endsWith(':') ? leading + '    ' : leading);
        return;
      }

      // Single-line >>> mode
      if (line.trim() === '') {
        return;
      }

      try {
        if (!pythonRuntime.isLoaded()) setRuntimeStatus('loading');
        const status = await pythonRuntime.checkShellCompleteness(line);
        setRuntimeStatus('ready');

        if (status === 'incomplete' || line.trimEnd().endsWith(':')) {
          setMultilineBuffer([line]);
          setPromptSymbol('... ');
          const leading = line.match(/^(\s*)/)?.[1] ?? '';
          setAutoIndent(line.trimEnd().endsWith(':') ? leading + '    ' : leading);
          return;
        }

        setIsRunning(true);
        await pythonRuntime.runShellCommand(line);
      } catch (err) {
        appendEntry({
          type: 'stderr',
          text: `${err instanceof Error ? err.message : String(err)}\n`,
        });
      } finally {
        setIsRunning(false);
      }
    },
    [appendEntry, multilineBuffer, promptSymbol]
  );

  const handleRunModule = useCallback(async () => {
    if (!activeFile || isRunning) return;

    // Ensure Shell is visible when running an Editor script
    if (viewMode === 'editor') {
      setViewMode('split');
    }

    setMultilineBuffer([]);
    setPromptSymbol('>>> ');
    setAutoIndent('');

    appendEntry({
      type: 'restart',
      text: `================ RESTART: D:/${activeFile.filename} ================`,
    });

    setIsRunning(true);
    try {
      if (!pythonRuntime.isLoaded()) setRuntimeStatus('loading');
      await pythonRuntime.runModule(activeFile.code, `D:/${activeFile.filename}`);
      setRuntimeStatus('ready');
    } catch (err) {
      appendEntry({
        type: 'stderr',
        text: `${err instanceof Error ? err.message : String(err)}\n`,
      });
    } finally {
      setIsRunning(false);
    }
  }, [activeFile, appendEntry, isRunning, viewMode]);

  // Global F5 shortcut for running Python module when in Editor or Split mode
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F5' && (viewMode === 'editor' || viewMode === 'split')) {
        e.preventDefault();
        handleRunModule();
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [viewMode, handleRunModule]);

  const handleNewFile = useCallback(() => {
    let idx = files.length + 1;
    let candidate = `Bai${idx}.py`;
    while (files.some((f) => f.filename.toLowerCase() === candidate.toLowerCase())) {
      idx++;
      candidate = `Bai${idx}.py`;
    }
    const newTab: PythonFileTab = {
      id: nextId('file'),
      filename: candidate,
      code: '',
      savedCode: '',
    };
    setFiles((prev) => [...prev, newTab]);
    setActiveFileId(newTab.id);
    if (viewMode === 'shell') setViewMode('editor');
  }, [files, viewMode]);

  const handleOpenLocalFile = useCallback(
    (filename: string, content: string) => {
      const existing = files.find((f) => f.filename === filename);
      if (existing) {
        setFiles((prev) =>
          prev.map((f) => (f.id === existing.id ? { ...f, code: content, savedCode: content } : f))
        );
        setActiveFileId(existing.id);
      } else {
        const newTab: PythonFileTab = {
          id: nextId('file'),
          filename,
          code: content,
          savedCode: content,
        };
        setFiles((prev) => [...prev, newTab]);
        setActiveFileId(newTab.id);
      }
      if (viewMode === 'shell') setViewMode('editor');
    },
    [files, viewMode]
  );

  const handleDownloadFile = useCallback(() => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.code], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.filename;
    a.click();
    URL.revokeObjectURL(url);
    setFiles((prev) =>
      prev.map((f) => (f.id === activeFile.id ? { ...f, savedCode: f.code } : f))
    );
  }, [activeFile]);

  const handleSaveShellLog = useCallback(() => {
    const content = entries
      .map((e) => {
        if (e.type === 'command') return `${e.prompt}${e.code}`;
        if (e.type === 'input_record') return `${e.prompt}${e.value}`;
        return e.text;
      })
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'idle-shell-log.txt';
    a.click();
    URL.revokeObjectURL(url);
  }, [entries]);

  const handleLoadSample = (sample: PythonSample) => {
    setFiles((prev) =>
      prev.map((f) =>
        f.id === activeFile.id
          ? { ...f, filename: sample.filename, code: sample.code, savedCode: sample.code }
          : f
      )
    );
    setShowSamplesModal(false);
    if (viewMode === 'shell') {
      setViewMode('split');
    }
  };

  const handleCloseFileTab = (id: string) => {
    if (files.length <= 1) return;
    const nextFiles = files.filter((f) => f.id !== id);
    setFiles(nextFiles);
    if (activeFileId === id) {
      setActiveFileId(nextFiles[0].id);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 gap-2 sm:gap-2.5">
      {/* Workspace Mode & Action Bar */}
      <div className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-2 sm:gap-3 bg-white border border-slate-200 rounded-lg px-2.5 sm:px-3 py-2 shrink-0">
        {/* Left: 2 Primary Python Modes + Split View */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
          <div
            className="flex sm:inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200 w-full sm:w-auto"
            role="tablist"
            aria-label="Chế độ lập trình Python"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'shell'}
              onClick={() => setViewMode('shell')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'shell'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Terminal className="w-3.5 h-3.5 text-[#770000] shrink-0" />
              <span className="sm:hidden">Gõ lệnh</span>
              <span className="hidden sm:inline">Gõ lệnh trực tiếp (Shell)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'editor'}
              onClick={() => setViewMode('editor')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'editor'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5 text-[#0369A1] shrink-0" />
              <span className="sm:hidden">Soạn thảo</span>
              <span className="hidden sm:inline">Soạn thảo ({activeFile.filename})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'split'}
              onClick={() => setViewMode('split')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'split'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              <span className="sm:hidden">2 cửa sổ</span>
              <span className="hidden sm:inline">Song song</span>
            </button>
          </div>

          {/* Open File Tabs in Editor / Split mode (accessible on all screen sizes) */}
          {viewMode !== 'shell' && (
            <div className="flex items-center gap-1 sm:pl-2 sm:border-l sm:border-slate-200 overflow-x-auto no-scrollbar max-w-full">
              {files.map((f) => {
                const active = f.id === activeFile.id;
                const dirty = f.code !== f.savedCode;
                return (
                  <div
                    key={f.id}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded text-xs border transition-colors shrink-0 ${
                      active
                        ? 'bg-sky-50 border-sky-200 text-sky-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveFileId(f.id)}
                      className="whitespace-nowrap"
                    >
                      {dirty ? `*${f.filename}` : f.filename}
                    </button>
                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleCloseFileTab(f.id)}
                        className="text-slate-400 hover:text-slate-700 p-0.5"
                        aria-label={`Đóng ${f.filename}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={handleNewFile}
                title="Tạo tệp Python mới"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right: Quick Student Actions */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setShowSamplesModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Bài mẫu
          </button>

          {viewMode !== 'shell' && (
            <button
              type="button"
              onClick={handleDownloadFile}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tải {activeFile.filename}</span>
              <span className="sm:hidden">Tải .py</span>
            </button>
          )}

          {viewMode === 'shell' ? (
            <button
              type="button"
              onClick={handleRestartShell}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Khởi động lại Shell</span>
            </button>
          ) : isRunning ? (
            <button
              type="button"
              onClick={handleInterrupt}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-white bg-[#DC2626] rounded-md hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Dừng chạy
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRunModule}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium text-white bg-[#0284C7] rounded-md hover:bg-[#0369A1] transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="sm:hidden">Chạy (F5)</span>
              <span className="hidden sm:inline">Chạy chương trình (F5)</span>
            </button>
          )}
        </div>
      </div>

      {/* Main IDLE Window Area */}
      <div
        className={`flex-1 min-h-0 ${
          viewMode === 'split'
            ? 'grid grid-cols-1 grid-rows-2 lg:grid-cols-2 lg:grid-rows-1 gap-2.5 sm:gap-3'
            : 'flex flex-col'
        }`}
      >
        {(viewMode === 'editor' || viewMode === 'split') && (
          <div className="min-w-0 min-h-0 h-full">
            <IdleEditor
              file={activeFile}
              fontSize={fontSize}
              showLineNumbers={showLineNumbers}
              isRunning={isRunning}
              onChangeCode={(code) =>
                setFiles((prev) =>
                  prev.map((f) => (f.id === activeFile.id ? { ...f, code } : f))
                )
              }
              onRunModule={handleRunModule}
              onNewFile={handleNewFile}
              onOpenLocalFile={handleOpenLocalFile}
              onDownloadFile={handleDownloadFile}
              onRenameFile={(newName) =>
                setFiles((prev) =>
                  prev.map((f) => (f.id === activeFile.id ? { ...f, filename: newName } : f))
                )
              }
              onToggleLineNumbers={() => setShowLineNumbers((v) => !v)}
              onChangeFontSize={setFontSize}
              onSwitchToShell={() => setViewMode('shell')}
              onToggleSplit={() => setViewMode(viewMode === 'split' ? 'editor' : 'split')}
              onOpenSamples={() => setShowSamplesModal(true)}
              onMaximize={() => setViewMode(viewMode === 'editor' ? 'split' : 'editor')}
            />
          </div>
        )}

        {(viewMode === 'shell' || viewMode === 'split') && (
          <div className="min-w-0 min-h-0 h-full">
            <IdleShell
              entries={entries}
              isRunning={isRunning}
              runtimeStatus={runtimeStatus}
              waitingInput={waitingInput}
              fontSize={fontSize}
              promptSymbol={promptSymbol}
              autoIndent={autoIndent}
              onSubmitCommandLine={handleSubmitCommandLine}
              onSubmitRuntimeInput={handleSubmitRuntimeInput}
              onRestartShell={handleRestartShell}
              onInterrupt={handleInterrupt}
              onClearShell={handleClearShell}
              onSwitchToEditor={() => setViewMode('editor')}
              onToggleSplit={() => setViewMode(viewMode === 'split' ? 'shell' : 'split')}
              onOpenSamples={() => setShowSamplesModal(true)}
              onChangeFontSize={setFontSize}
              onSaveLog={handleSaveShellLog}
              isMaximized={viewMode === 'shell'}
              onMaximize={() => setViewMode(viewMode === 'shell' ? 'split' : 'shell')}
            />
          </div>
        )}
      </div>

      {/* Python Samples Picker Modal */}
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
                  Bài tập mẫu Python (Chương trình Tin học)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chọn một bài mẫu để mở vào cửa sổ Soạn thảo và nhấn F5 để chạy thử
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSamplesModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                aria-label="Đóng danh sách bài mẫu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-[65vh] overflow-y-auto">
              {PYTHON_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample)}
                  className="w-full px-5 py-3.5 text-left hover:bg-sky-50/60 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">{sample.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {sample.filename} · {sample.level}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#0284C7] whitespace-nowrap shrink-0">
                    Mở vào Editor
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
