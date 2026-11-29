import React, { useRef, useState } from 'react';
import { IdleWindowFrame, MenuGroup } from './IdleMenuBar';
import { renderPythonHighlighted } from '../utils/pythonHighlight';

export interface PythonFileTab {
  id: string;
  filename: string;
  code: string;
  savedCode: string;
}

interface IdleEditorProps {
  file: PythonFileTab;
  fontSize: number;
  showLineNumbers: boolean;
  isRunning: boolean;
  onChangeCode: (newCode: string) => void;
  onRunModule: () => void;
  onNewFile: () => void;
  onOpenLocalFile: (filename: string, content: string) => void;
  onDownloadFile: () => void;
  onRenameFile: (newName: string) => void;
  onToggleLineNumbers: () => void;
  onChangeFontSize: (size: number) => void;
  onSwitchToShell: () => void;
  onToggleSplit: () => void;
  onOpenSamples: () => void;
  onMaximize: () => void;
}

export const IdleEditor: React.FC<IdleEditorProps> = ({
  file,
  fontSize,
  showLineNumbers,
  isRunning,
  onChangeCode,
  onRunModule,
  onNewFile,
  onOpenLocalFile,
  onDownloadFile,
  onRenameFile,
  onToggleLineNumbers,
  onChangeFontSize,
  onSwitchToShell,
  onToggleSplit,
  onOpenSamples,
  onMaximize,
}) => {
  const [cursorPos, setCursorPos] = useState<{ ln: number; col: number }>({ ln: 1, col: 0 });
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(file.filename);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isDirty = file.code !== file.savedCode;
  const windowTitle = `${isDirty ? '*' : ''}${file.filename} - D:/${file.filename} (3.8.7)${isDirty ? '*' : ''}`;

  const updateCursorStats = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart ?? 0;
    const before = el.value.slice(0, pos);
    const lines = before.split('\n');
    setCursorPos({
      ln: lines.length,
      col: lines[lines.length - 1].length,
    });
  };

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

  const applyLineTransform = (mode: 'indent' | 'dedent' | 'comment' | 'uncomment') => {
    const ta = textareaRef.current;
    if (!ta) return;
    const val = file.code;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;

    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = val.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = val.length;

    const selectedBlock = val.slice(lineStart, lineEnd);
    const lines = selectedBlock.split('\n');

    const transformed = lines.map((line) => {
      if (mode === 'indent') return '    ' + line;
      if (mode === 'dedent') {
        if (line.startsWith('    ')) return line.slice(4);
        if (line.startsWith('\t')) return line.slice(1);
        return line.replace(/^ {1,4}/, '');
      }
      if (mode === 'comment') return '## ' + line;
      // uncomment
      return line.replace(/^(\s*)##?\s?/, '$1');
    });

    const replacement = transformed.join('\n');
    const nextCode = val.slice(0, lineStart) + replacement + val.slice(lineEnd);
    onChangeCode(nextCode);

    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(lineStart, lineStart + replacement.length);
      updateCursorStats(ta);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const val = file.code;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;

    if (e.key === 'F5') {
      e.preventDefault();
      onRunModule();
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onDownloadFile();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        applyLineTransform('dedent');
        return;
      }
      if (start !== end && val.slice(start, end).includes('\n')) {
        applyLineTransform('indent');
        return;
      }
      const next = val.slice(0, start) + '    ' + val.slice(end);
      onChangeCode(next);
      requestAnimationFrame(() => {
        ta.setSelectionRange(start + 4, start + 4);
        updateCursorStats(ta);
      });
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;
      const currentLineBeforeCursor = val.slice(lineStart, start);
      const indentMatch = currentLineBeforeCursor.match(/^(\s*)/);
      let indent = indentMatch ? indentMatch[1] : '';
      if (currentLineBeforeCursor.trimEnd().endsWith(':')) {
        indent += '    ';
      }
      const insertText = '\n' + indent;
      const next = val.slice(0, start) + insertText + val.slice(end);
      onChangeCode(next);
      requestAnimationFrame(() => {
        const nextPos = start + insertText.length;
        ta.setSelectionRange(nextPos, nextPos);
        updateCursorStats(ta);
      });
    }
  };

  const lineCount = Math.max(1, file.code.split('\n').length);

  const menus: MenuGroup[] = [
    {
      label: 'File',
      items: [
        { label: 'New File', shortcut: 'Ctrl+N', onClick: onNewFile },
        { label: 'Open... (.py)', shortcut: 'Ctrl+O', onClick: () => fileInputRef.current?.click() },
        { label: 'Save / Tải về (.py)', shortcut: 'Ctrl+S', onClick: onDownloadFile },
        {
          label: 'Đổi tên tệp...',
          onClick: () => {
            setRenameValue(file.filename);
            setIsRenaming(true);
          },
        },
        { type: 'divider' },
        { label: 'Mở bài tập mẫu...', onClick: onOpenSamples },
      ],
    },
    {
      label: 'Edit',
      items: [
        {
          label: 'Select All',
          shortcut: 'Ctrl+A',
          onClick: () => {
            textareaRef.current?.focus();
            textareaRef.current?.select();
          },
        },
        { label: 'Xóa toàn bộ code', onClick: () => onChangeCode('') },
      ],
    },
    {
      label: 'Format',
      items: [
        { label: 'Indent Region', shortcut: 'Tab', onClick: () => applyLineTransform('indent') },
        { label: 'Dedent Region', shortcut: 'Shift+Tab', onClick: () => applyLineTransform('dedent') },
        { type: 'divider' },
        { label: 'Comment Out Region', onClick: () => applyLineTransform('comment') },
        { label: 'Uncomment Region', onClick: () => applyLineTransform('uncomment') },
      ],
    },
    {
      label: 'Run',
      items: [
        { label: 'Run Module', shortcut: 'F5', onClick: onRunModule, disabled: isRunning },
      ],
    },
    {
      label: 'Options',
      items: [
        { label: showLineNumbers ? 'Ẩn số dòng' : 'Hiện số dòng (Line Numbers)', onClick: onToggleLineNumbers },
        { type: 'divider' },
        { label: 'Cỡ chữ nhỏ (13px)', onClick: () => onChangeFontSize(13) },
        { label: 'Cỡ chữ chuẩn (14px)', onClick: () => onChangeFontSize(14) },
        { label: 'Cỡ chữ lớn (16px)', onClick: () => onChangeFontSize(16) },
        { label: 'Cỡ chữ rất lớn (18px)', onClick: () => onChangeFontSize(18) },
      ],
    },
    {
      label: 'Window',
      items: [
        { label: 'Chuyển sang IDLE Shell (Gõ lệnh)', onClick: onSwitchToShell },
        { label: 'Chia đôi màn hình (Shell + Editor)', onClick: onToggleSplit },
      ],
    },
    {
      label: 'Help',
      items: [
        { label: 'Bài tập mẫu Python (Tin học)', onClick: onOpenSamples },
      ],
    },
  ];

  return (
    <IdleWindowFrame
      title={windowTitle}
      menus={menus}
      ln={cursorPos.ln}
      col={cursorPos.col}
      onMinimize={onSwitchToShell}
      onMaximize={onMaximize}
      onClose={onSwitchToShell}
      statusLeft={
        isRenaming ? (
          <form
            className="flex items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              const clean = renameValue.trim();
              if (clean) {
                onRenameFile(clean.endsWith('.py') ? clean : `${clean}.py`);
              }
              setIsRenaming(false);
            }}
          >
            <span className="text-slate-600">Tên tệp:</span>
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={() => setIsRenaming(false)}
              className="px-1.5 py-0 border border-sky-400 rounded text-[11px] text-slate-900 outline-none bg-white w-32"
            />
          </form>
        ) : (
          <span>Nhấn F5 hoặc chọn Run → Run Module để chạy tệp</span>
        )
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".py,.txt"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (!picked) return;
          const reader = new FileReader();
          reader.onload = () => {
            onOpenLocalFile(picked.name, String(reader.result ?? ''));
          };
          reader.readAsText(picked);
          e.target.value = '';
        }}
      />

      <div className="flex-1 min-h-0 flex bg-white relative overflow-hidden">
        {/* Optional Line Numbers Gutter */}
        {showLineNumbers && (
          <div
            ref={gutterRef}
            aria-hidden="true"
            className="w-11 bg-[#F8FAFC] border-r border-[#E2E8F0] text-[#64748B] text-right pr-2 pt-1.5 pb-6 font-code overflow-hidden select-none shrink-0 tabular-nums"
            style={{ fontSize: `${fontSize}px`, lineHeight: 1.45 }}
          >
            {Array.from({ length: lineCount }, (_, idx) => (
              <div key={idx}>{idx + 1}</div>
            ))}
          </div>
        )}

        {/* Code Canvas with Synchronized IDLE Syntax Highlighting */}
        <div className="relative flex-1 min-w-0 h-full overflow-hidden bg-white">
          <pre
            ref={highlightRef}
            aria-hidden="true"
            className="code-layer absolute inset-0 m-0 px-2 py-1.5 overflow-hidden whitespace-pre pointer-events-none select-none"
            style={{ fontSize: `${fontSize}px`, lineHeight: 1.45 }}
          >
            {file.code ? renderPythonHighlighted(file.code) : null}
            {'\n'}
          </pre>

          <textarea
            ref={textareaRef}
            value={file.code}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
            onChange={(e) => {
              onChangeCode(e.target.value);
              updateCursorStats(e.target);
            }}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            onClick={(e) => updateCursorStats(e.currentTarget)}
            onKeyUp={(e) => updateCursorStats(e.currentTarget)}
            className="code-layer idle-scroll overscroll-contain relative w-full h-full m-0 px-2 py-1.5 bg-transparent text-transparent caret-black outline-none border-none resize-none overflow-auto whitespace-pre"
            style={{ fontSize: `${fontSize}px`, lineHeight: 1.45 }}
            aria-label={`Soạn thảo tệp ${file.filename}`}
          />
        </div>
      </div>

      {/* Mobile Touch Quick-Symbol Strip (visible on phones only) */}
      <div className="sm:hidden flex items-center gap-1.5 px-2 py-1 bg-[#F8FAFC] border-t border-[#E5E5E5] overflow-x-auto no-scrollbar shrink-0">
        {[
          { label: 'Tab', insert: '    ', moveBack: 0 },
          { label: ':', insert: ':', moveBack: 0 },
          { label: '()', insert: '()', moveBack: 1 },
          { label: '""', insert: '""', moveBack: 1 },
          { label: '=', insert: ' = ', moveBack: 0 },
          { label: '#', insert: '# ', moveBack: 0 },
        ].map((btn) => (
          <button
            key={btn.label}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const ta = textareaRef.current;
              const val = file.code;
              if (!ta) return;
              const start = ta.selectionStart ?? val.length;
              const end = ta.selectionEnd ?? val.length;
              const next = val.slice(0, start) + btn.insert + val.slice(end);
              onChangeCode(next);
              requestAnimationFrame(() => {
                ta.focus();
                const pos = start + btn.insert.length - btn.moveBack;
                ta.setSelectionRange(pos, pos);
                updateCursorStats(ta);
              });
            }}
            className="px-2.5 py-1 min-h-[30px] text-xs font-code bg-white border border-slate-300 rounded text-slate-800 active:bg-sky-50 whitespace-nowrap shrink-0"
          >
            {btn.label}
          </button>
        ))}
      </div>
    </IdleWindowFrame>
  );
};
