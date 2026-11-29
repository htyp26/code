import React, { useEffect, useRef, useState } from 'react';
import { IdleWindowFrame, MenuGroup } from './IdleMenuBar';
import { renderPythonHighlighted } from '../utils/pythonHighlight';

export type ShellEntry =
  | { id: string; type: 'banner'; text: string }
  | { id: string; type: 'restart'; text: string }
  | { id: string; type: 'command'; prompt: '>>> ' | '... '; code: string }
  | { id: string; type: 'stdout'; text: string }
  | { id: string; type: 'stderr'; text: string }
  | { id: string; type: 'input_record'; prompt: string; value: string };

interface IdleShellProps {
  entries: ShellEntry[];
  isRunning: boolean;
  runtimeStatus: 'idle' | 'loading' | 'ready' | 'error';
  waitingInput: { prompt: string } | null;
  fontSize: number;
  promptSymbol?: '>>> ' | '... ';
  autoIndent?: string;
  onSubmitCommandLine: (line: string) => void;
  onSubmitRuntimeInput: (value: string) => void;
  onRestartShell: () => void;
  onInterrupt: () => void;
  onClearShell: () => void;
  onSwitchToEditor: () => void;
  onToggleSplit: () => void;
  onOpenSamples: () => void;
  onChangeFontSize: (size: number) => void;
  onSaveLog: () => void;
  isMaximized: boolean;
  onMaximize: () => void;
}

export const IdleShell: React.FC<IdleShellProps> = ({
  entries,
  isRunning,
  runtimeStatus,
  waitingInput,
  fontSize,
  promptSymbol = '>>> ',
  autoIndent = '',
  onSubmitCommandLine,
  onSubmitRuntimeInput,
  onRestartShell,
  onInterrupt,
  onClearShell,
  onSwitchToEditor,
  onToggleSplit,
  onOpenSamples,
  onChangeFontSize,
  onSaveLog,
  onMaximize,
}) => {
  const [currentInput, setCurrentInput] = useState('');
  const [runtimeInputVal, setRuntimeInputVal] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [colOffset, setColOffset] = useState<number>(4);

  const scrollRef = useRef<HTMLDivElement>(null);
  const cmdInputRef = useRef<HTMLInputElement>(null);
  const stdInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (promptSymbol === '... ' && autoIndent && currentInput === '') {
      setCurrentInput(autoIndent);
      setColOffset(4 + autoIndent.length);
    }
  }, [promptSymbol, autoIndent]);

  // Auto-scroll to bottom when entries or waitingInput change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries, waitingInput, isRunning]);

  // Focus appropriate input
  useEffect(() => {
    if (waitingInput) {
      setRuntimeInputVal('');
      setTimeout(() => stdInputRef.current?.focus(), 10);
    } else if (!isRunning) {
      setTimeout(() => cmdInputRef.current?.focus(), 10);
    }
  }, [waitingInput, isRunning]);


  const handleContainerClick = () => {
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) return;
    if (waitingInput) {
      stdInputRef.current?.focus();
    } else if (!isRunning) {
      cmdInputRef.current?.focus();
    }
  };

  // Compute total line count for classic IDLE Ln / Col display
  const totalLinesInTranscript = entries.reduce((acc, item) => {
    if (item.type === 'banner' || item.type === 'restart') {
      return acc + item.text.split('\n').length;
    }
    if (item.type === 'command') {
      return acc + item.code.split('\n').length;
    }
    if (item.type === 'stdout' || item.type === 'stderr') {
      // trailing newline adds line
      const lines = item.text.split('\n');
      return acc + (lines.length - 1);
    }
    if (item.type === 'input_record') {
      return acc + 1;
    }
    return acc;
  }, 0);

  const currentLn = totalLinesInTranscript + 1;

  const updateCursorCol = (el: HTMLInputElement | null, prefixLen: number) => {
    if (!el) return;
    const pos = el.selectionStart ?? el.value.length;
    setColOffset(prefixLen + pos);
  };

  const menus: MenuGroup[] = [
    {
      label: 'File',
      items: [
        { label: 'New File (Soạn thảo mới)', shortcut: 'Ctrl+N', onClick: onSwitchToEditor },
        { label: 'Mở bài tập mẫu...', onClick: onOpenSamples },
        { type: 'divider' },
        { label: 'Lưu nhật ký Shell (.txt)', onClick: onSaveLog },
        { label: 'Xóa màn hình Shell', onClick: onClearShell },
      ],
    },
    {
      label: 'Edit',
      items: [
        {
          label: 'Copy toàn bộ nội dung',
          onClick: () => {
            const text = entries
              .map((e) => {
                if (e.type === 'command') return `${e.prompt}${e.code}`;
                if (e.type === 'input_record') return `${e.prompt}${e.value}`;
                return e.text;
              })
              .join('\n');
            navigator.clipboard?.writeText(text);
          },
        },
        { label: 'Xóa dòng đang gõ', onClick: () => setCurrentInput('') },
      ],
    },
    {
      label: 'Shell',
      items: [
        { label: 'Restart Shell', shortcut: 'Ctrl+F6', onClick: onRestartShell },
        { label: 'Interrupt Execution (Dừng)', shortcut: 'Ctrl+C', onClick: onInterrupt, disabled: !isRunning },
        { type: 'divider' },
        { label: 'Clear Shell', onClick: onClearShell },
      ],
    },
    {
      label: 'Debug',
      items: [
        { label: 'Kiểm tra trạng thái Python', onClick: () => onSubmitCommandLine('import sys; print("Python", sys.version.split()[0])') },
      ],
    },
    {
      label: 'Options',
      items: [
        { label: 'Cỡ chữ nhỏ (13px)', onClick: () => onChangeFontSize(13) },
        { label: 'Cỡ chữ chuẩn (14px)', onClick: () => onChangeFontSize(14) },
        { label: 'Cỡ chữ lớn (16px)', onClick: () => onChangeFontSize(16) },
        { label: 'Cỡ chữ rất lớn (18px)', onClick: () => onChangeFontSize(18) },
      ],
    },
    {
      label: 'Window',
      items: [
        { label: 'Chuyển sang Soạn thảo (Editor)', onClick: onSwitchToEditor },
        { label: 'Chia đôi màn hình (Shell + Editor)', onClick: onToggleSplit },
      ],
    },
    {
      label: 'Help',
      items: [
        { label: 'Bài tập mẫu Python (Tin học)', onClick: onOpenSamples },
        { label: 'Thử lệnh print() mẫu', onClick: () => onSubmitCommandLine('print("Xin chào Python!")') },
      ],
    },
  ];


  return (
    <IdleWindowFrame
      title="IDLE Shell 3.8.7"
      menus={menus}
      ln={currentLn}
      col={colOffset}
      onMinimize={onSwitchToEditor}
      onMaximize={onMaximize}
      onClose={onSwitchToEditor}
      statusLeft={
        runtimeStatus === 'loading' ? (
          <span>Đang tải trình thông dịch Python...</span>
        ) : runtimeStatus === 'error' ? (
          <span className="text-[#CC0000]">Lỗi tải Python — hãy thử tải lại trang</span>
        ) : isRunning ? (
          <span className="text-[#0369A1]">Đang chạy chương trình...</span>
        ) : (
          <span>Python 3.8.7 · Gõ lệnh trực tiếp</span>
        )
      }
    >
      <div
        ref={scrollRef}
        onClick={handleContainerClick}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-auto overscroll-contain bg-white px-2 py-1.5 idle-scroll cursor-text select-text"
        style={{ fontSize: `${fontSize}px`, lineHeight: 1.4 }}
      >
        <div className="font-code whitespace-pre-wrap break-words">
          {entries.map((entry) => {
            if (entry.type === 'banner') {
              return (
                <div key={entry.id} className="text-black">
                  {entry.text}
                </div>
              );
            }
            if (entry.type === 'restart') {
              return (
                <div key={entry.id} className="text-[#0000FF] my-0.5">
                  {entry.text}
                </div>
              );
            }
            if (entry.type === 'command') {
              return (
                <div key={entry.id}>
                  <span className="text-[#770000] select-none">{entry.prompt}</span>
                  <span>{renderPythonHighlighted(entry.code)}</span>
                </div>
              );
            }
            if (entry.type === 'stdout') {
              return (
                <span key={entry.id} className="text-[#0000FF]">
                  {entry.text}
                </span>
              );
            }
            if (entry.type === 'stderr') {
              return (
                <span key={entry.id} className="text-[#CC0000]">
                  {entry.text}
                </span>
              );
            }
            if (entry.type === 'input_record') {
              return (
                <div key={entry.id}>
                  <span className="text-[#0000FF]">{entry.prompt}</span>
                  <span className="text-[#007700]">{entry.value}</span>
                </div>
              );
            }
            return null;
          })}

          {/* Inline interactive input() prompt during execution */}
          {waitingInput && (
            <div className="flex items-baseline flex-wrap">
              {waitingInput.prompt && (
                <span className="text-[#0000FF] whitespace-pre">{waitingInput.prompt}</span>
              )}
              <input
                ref={stdInputRef}
                type="text"
                enterKeyHint="done"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                value={runtimeInputVal}
                onChange={(e) => {
                  setRuntimeInputVal(e.target.value);
                  updateCursorCol(e.target, waitingInput.prompt.length);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const val = runtimeInputVal;
                    setRuntimeInputVal('');
                    onSubmitRuntimeInput(val);
                  } else if (e.key === 'c' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    onInterrupt();
                  }
                }}
                onSelect={(e) => updateCursorCol(e.currentTarget, waitingInput.prompt.length)}
                className="flex-1 min-w-[120px] bg-transparent outline-none border-none text-[#007700] font-code p-0 m-0"
                style={{ fontSize: `${fontSize}px`, lineHeight: 1.4 }}
                aria-label="Nhập dữ liệu cho lệnh input"
              />
            </div>
          )}

          {/* Active >>> or ... prompt when ready */}
          {!isRunning && !waitingInput && (
            <ShellPromptInput
              inputRef={cmdInputRef}
              value={currentInput}
              fontSize={fontSize}
              prompt={promptSymbol}
              onChange={(val, el) => {
                setCurrentInput(val);
                updateCursorCol(el, 4);
              }}
              onSelect={(el) => updateCursorCol(el, 4)}
              onSubmit={(line) => {
                if (line.trim()) {
                  setHistory((prev) => [line, ...prev.slice(0, 49)]);
                }
                setHistoryIdx(-1);
                setCurrentInput('');
                setColOffset(4);
                onSubmitCommandLine(line);
              }}
              onHistoryUp={() => {
                if (history.length === 0) return;
                const nextIdx = Math.min(historyIdx + 1, history.length - 1);
                setHistoryIdx(nextIdx);
                setCurrentInput(history[nextIdx]);
              }}
              onHistoryDown={() => {
                if (historyIdx <= 0) {
                  setHistoryIdx(-1);
                  setCurrentInput('');
                  return;
                }
                const nextIdx = historyIdx - 1;
                setHistoryIdx(nextIdx);
                setCurrentInput(history[nextIdx]);
              }}
              onInterrupt={onInterrupt}
              onRestart={onRestartShell}
            />
          )}
        </div>
      </div>
    </IdleWindowFrame>
  );
};

interface ShellPromptInputProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: string;
  fontSize: number;
  prompt?: string;
  onChange: (val: string, el: HTMLInputElement) => void;
  onSelect: (el: HTMLInputElement) => void;
  onSubmit: (line: string) => void;
  onHistoryUp: () => void;
  onHistoryDown: () => void;
  onInterrupt: () => void;
  onRestart: () => void;
}

const ShellPromptInput: React.FC<ShellPromptInputProps> = ({
  inputRef,
  value,
  fontSize,
  prompt = '>>> ',
  onChange,
  onSelect,
  onSubmit,
  onHistoryUp,
  onHistoryDown,
  onInterrupt,
  onRestart,
}) => {
  return (
    <div className="flex items-baseline w-full">
      <span className="text-[#770000] select-none shrink-0">{prompt}</span>
      <div className="relative flex-1 min-w-0">
        {/* Syntax-highlighted visual layer */}
        <div
          aria-hidden="true"
          className="font-code pointer-events-none whitespace-pre overflow-hidden"
          style={{ fontSize: `${fontSize}px`, lineHeight: 1.4 }}
        >
          {value ? renderPythonHighlighted(value) : '\u00A0'}
        </div>
        {/* Real transparent-text input with visible caret */}
        <input
          ref={inputRef}
          type="text"
          value={value}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          enterKeyHint="send"
          onChange={(e) => onChange(e.target.value, e.target)}
          onSelect={(e) => onSelect(e.currentTarget)}
          onKeyUp={(e) => onSelect(e.currentTarget)}
          onClick={(e) => onSelect(e.currentTarget)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onSubmit(value);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              onHistoryUp();
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              onHistoryDown();
            } else if (e.key === 'Tab') {
              e.preventDefault();
              const el = e.currentTarget;
              const start = el.selectionStart ?? value.length;
              const end = el.selectionEnd ?? value.length;
              const next = value.slice(0, start) + '    ' + value.slice(end);
              onChange(next, el);
              requestAnimationFrame(() => {
                el.setSelectionRange(start + 4, start + 4);
              });
            } else if (e.key === 'F6' && e.ctrlKey) {
              e.preventDefault();
              onRestart();
            } else if (e.key === 'c' && e.ctrlKey && !window.getSelection()?.toString()) {
              e.preventDefault();
              onInterrupt();
            }
          }}
          className="absolute inset-0 w-full bg-transparent outline-none border-none text-transparent caret-black font-code p-0 m-0"
          style={{ fontSize: `${fontSize}px`, lineHeight: 1.4 }}
          aria-label="Nhập lệnh Python trực tiếp"
        />
      </div>
    </div>
  );
};
