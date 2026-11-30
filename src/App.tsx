/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { PythonWorkspace } from './components/PythonWorkspace';
import { HtmlWorkspace } from './components/HtmlWorkspace';

type MainTab = 'python' | 'html';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('python');
  const [showGuide, setShowGuide] = useState(false);

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#F1F4F8] text-slate-900 overflow-hidden">
      {/* Top Bar: Brand + 2 Main Language Tabs + Guide Action */}
      <header className="h-12 sm:h-13 bg-white border-b border-slate-200 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-6 lg:gap-8 shrink-0">
        {/* Zone 1: Brand Title */}
        <div className="text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          <span className="sm:hidden">CodeLab</span>
          <span className="hidden sm:inline">CodeLab Học Sinh</span>
        </div>

        {/* Zone 2: 2 Main Tabs (Python & HTML) */}
        <nav className="flex items-center gap-0.5 sm:gap-1.5 h-full" aria-label="Ngôn ngữ lập trình">
          <button
            type="button"
            onClick={() => setActiveTab('python')}
            className={`relative h-full px-2.5 sm:px-4 flex items-center gap-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'python'
                ? 'text-[#0284C7]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Python (IDLE)</span>
            {activeTab === 'python' && (
              <span className="absolute bottom-0 left-1.5 right-1.5 sm:left-2 sm:right-2 h-0.5 bg-[#0284C7] rounded-t" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('html')}
            className={`relative h-full px-2.5 sm:px-4 flex items-center gap-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'html'
                ? 'text-[#0284C7]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>HTML &amp; CSS</span>
            {activeTab === 'html' && (
              <span className="absolute bottom-0 left-1.5 right-1.5 sm:left-2 sm:right-2 h-0.5 bg-[#0284C7] rounded-t" />
            )}
          </button>
        </nav>

        {/* Zone 3: Single Primary Help Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden xs:inline sm:inline">Hướng dẫn</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Viewport */}
      <main className="flex-1 min-h-0 p-2 sm:p-3 lg:p-4 flex flex-col">
        <div className={activeTab === 'python' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
          <PythonWorkspace />
        </div>
        <div className={activeTab === 'html' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
          <HtmlWorkspace />
        </div>
      </main>

      {/* Quick Student Guide Modal */}
      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Hướng dẫn sử dụng nhanh cho học sinh
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                aria-label="Đóng hướng dẫn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm text-slate-700 leading-relaxed">
              <div>
                <h3 className="font-semibold text-slate-900">1. Tab Python (IDLE 3.8.7)</h3>
                <ul className="mt-1.5 list-disc pl-5 space-y-1 text-slate-600">
                  <li>
                    <strong>Chế độ gõ lệnh trực tiếp (Shell):</strong> Gõ từng câu lệnh ngay sau dấu nhắc{' '}
                    <code className="font-code text-[#770000]">&gt;&gt;&gt;</code> và nhấn Enter để xem kết quả ngay.
                  </li>
                  <li>
                    <strong>Chế độ soạn thảo (Editor):</strong> Viết chương trình nhiều dòng trong tệp{' '}
                    <code className="font-code">Bai1.py</code>, sau đó nhấn{' '}
                    <strong>F5</strong> hoặc chọn <strong>Run → Run Module</strong> để chạy.
                  </li>
                  <li>
                    <strong>Chế độ Song song:</strong> Mở đồng thời cả cửa sổ Soạn thảo và IDLE Shell cạnh nhau. Hỗ trợ đầy đủ lệnh <code className="font-code">input()</code> trực tiếp trong Shell.
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">2. Tab HTML &amp; CSS</h3>
                <ul className="mt-1.5 list-disc pl-5 space-y-1 text-slate-600">
                  <li>
                    Soạn mã HTML và CSS ở khung bên trái, xem ngay giao diện trang web hiển thị trực tiếp ở khung bên phải.
                  </li>
                  <li>
                    Có thể chuyển đổi bố cục Soạn mã / Chia đôi / Xem trước, phóng to màn hình viết mã, điều chỉnh cỡ chữ (<code className="font-code">A-</code> / <code className="font-code">A+</code>) hoặc mở và tải tệp <code className="font-code">index.html</code>.
                  </li>
                  <li>
                    <strong>Chèn ảnh, âm thanh, video:</strong> Bấm nút <strong>Thêm media</strong> để chọn tệp từ điện thoại/máy tính, rồi ghi đúng tên tệp vào thẻ <code className="font-code">&lt;img src=&quot;...&quot;&gt;</code>, <code className="font-code">&lt;audio src=&quot;...&quot; controls&gt;</code> hoặc <code className="font-code">&lt;video src=&quot;...&quot; controls&gt;</code> (hoặc dán link <code className="font-code">https://...</code>).
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
