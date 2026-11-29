import React, { useEffect, useRef, useState } from 'react';
import { Minus, Square, X } from 'lucide-react';

export interface MenuItemAction {
  type?: 'item' | 'divider';
  label?: string;
  shortcut?: string;
  onClick?: () => void;
  disabled?: boolean;
}

export interface MenuGroup {
  label: string;
  items: MenuItemAction[];
}

interface IdleWindowFrameProps {
  title: string;
  menus: MenuGroup[];
  ln: number;
  col: number;
  statusLeft?: React.ReactNode;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
  children: React.ReactNode;
}

export const IdlePythonIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
    <rect x="2" y="1" width="10" height="13" rx="1" fill="#FFFFFF" stroke="#64748B" strokeWidth="1" />
    <path d="M9.5 1V4.5H13" stroke="#64748B" strokeWidth="1" />
    <path
      d="M5.2 6.2C5.2 5.4 5.9 5 7 5H8.3C9.1 5 9.6 5.4 9.6 6.1V7.3C9.6 7.9 9.1 8.3 8.3 8.3H6.5C5.7 8.3 5.2 8.7 5.2 9.4V10.4C5.2 11.1 5.8 11.5 6.8 11.5H8.5C9.4 11.5 10.1 11 10.1 10.2"
      stroke="#3776AB"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <circle cx="6.5" cy="6.1" r="0.6" fill="#FFD43B" />
    <circle cx="8.8" cy="10.4" r="0.6" fill="#3776AB" />
  </svg>
);

export const IdleWindowFrame: React.FC<IdleWindowFrameProps> = ({
  title,
  menus,
  ln,
  col,
  statusLeft,
  onMinimize,
  onMaximize,
  onClose,
  children,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-white border border-[#9E9E9E] shadow-[0_2px_10px_rgba(15,23,42,0.08)] overflow-hidden select-none">
      {/* Classic Windows 10 Title Bar */}
      <div className="flex items-center justify-between h-[30px] px-2 sm:px-2.5 bg-white border-b border-[#EFEFEF] shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <IdlePythonIcon />
          <span className="text-[12px] text-[#1F1F1F] truncate font-normal">{title}</span>
        </div>
        <div className="flex items-center h-full -mr-2 sm:-mr-2.5 shrink-0">
          <button
            type="button"
            onClick={onMinimize}
            title="Thu nhỏ / Chuyển cửa sổ"
            className="h-full w-8 sm:w-10 flex items-center justify-center text-[#333333] hover:bg-[#E5E5E5] transition-colors"
          >
            <Minus className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onMaximize}
            title="Phóng to cửa sổ"
            className="h-full w-8 sm:w-10 flex items-center justify-center text-[#333333] hover:bg-[#E5E5E5] transition-colors"
          >
            <Square className="w-3 h-3" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Đóng cửa sổ này"
            className="h-full w-8 sm:w-10 flex items-center justify-center text-[#333333] hover:bg-[#E81123] hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Classic IDLE Menu Bar */}
      <div
        ref={menuBarRef}
        className="relative flex flex-wrap items-center min-h-[26px] sm:min-h-[24px] px-1 py-0.5 sm:py-0 bg-white border-b border-[#E5E5E5] shrink-0 z-20"
      >
        {menus.map((group, groupIdx) => {
          const isOpen = openMenu === group.label;
          const alignRightOnMobile = groupIdx >= 3;
          return (
            <div key={group.label} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(isOpen ? null : group.label)}
                onMouseEnter={() => {
                  if (openMenu !== null && window.matchMedia('(hover: hover)').matches) {
                    setOpenMenu(group.label);
                  }
                }}
                className={`px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-[12px] leading-[18px] text-[#1E1E1E] border transition-colors whitespace-nowrap shrink-0 ${
                  isOpen
                    ? 'bg-[#CCE8FF] border-[#99D1FF]'
                    : 'border-transparent hover:bg-[#E5F3FF] hover:border-[#CCE8FF]'
                }`}
              >
                {group.label}
              </button>

              {isOpen && (
                <div
                  className={`absolute top-full min-w-[210px] max-w-[calc(100vw-24px)] bg-[#F2F2F2] border border-[#CCCCCC] shadow-md py-1 z-30 ${
                    alignRightOnMobile ? 'right-0 sm:left-0 sm:right-auto' : 'left-0'
                  }`}
                >
                  {group.items.map((item, idx) =>
                    item.type === 'divider' ? (
                      <div key={idx} className="my-1 border-t border-[#D7D7D7]" />
                    ) : (
                      <button
                        key={idx}
                        type="button"
                        disabled={item.disabled}
                        onClick={() => {
                          setOpenMenu(null);
                          item.onClick?.();
                        }}
                        className="w-full flex items-center justify-between gap-4 sm:gap-6 px-3.5 sm:px-4 py-1.5 sm:py-1 text-left text-[12px] text-[#1E1E1E] hover:bg-[#91C9F7] disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
                      >
                        <span className="truncate">{item.label}</span>
                        {item.shortcut && (
                          <span className="text-[11px] text-[#555555] whitespace-nowrap shrink-0">{item.shortcut}</span>
                        )}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Main White IDLE Content Area */}
      <div className="flex-1 min-h-0 flex flex-col bg-white relative">{children}</div>

      {/* Classic IDLE Status Bar */}
      <div className="flex items-center justify-between h-[22px] px-3 bg-white border-t border-[#E5E5E5] text-[12px] text-[#333333] shrink-0">
        <div className="flex items-center gap-3 min-w-0 truncate text-[11px] text-[#64748B]">
          {statusLeft}
        </div>
        <div className="flex items-center gap-4 tabular-nums whitespace-nowrap shrink-0">
          <span>Ln: {ln}</span>
          <span>Col: {col}</span>
        </div>
      </div>
    </div>
  );
};
