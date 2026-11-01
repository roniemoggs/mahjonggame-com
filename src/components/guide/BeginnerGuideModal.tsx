import React from 'react';
import { BeginnerGuide } from './BeginnerGuide';
import { X, BookOpen } from 'lucide-react';

export interface BeginnerGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang?: 'ja' | 'en';
}

export const BeginnerGuideModal: React.FC<BeginnerGuideModalProps> = ({
  isOpen,
  onClose,
  lang = 'en',
}) => {
  if (!isOpen) return null;

  const isEn = lang === 'en';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-slate-950 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800/80 bg-slate-900/60">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {isEn ? 'Beginner Mahjong Guide & Rules' : '超初心者向け麻雀ルール入門'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isEn ? 'Learn step-by-step without leaving the game' : '対局画面から離れずに確認できます'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
            aria-label="Close Guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto p-4 sm:p-6 space-y-6">
          <BeginnerGuide
            lang={lang}
            isModal={true}
            onClose={onClose}
            onPlayGame={onClose}
          />
        </div>
      </div>
    </div>
  );
};

export default BeginnerGuideModal;
