import React, { useState } from 'react';
import type { AvailableActions, ChiOption, GangOption, PengOption } from '../../lib/mahjong/types';
import { MahjongTile } from './MahjongTile';
import { useMahjongLanguage, type MahjongLang } from '../../lib/mahjong/i18n';
import { Flame, Sparkles, Zap, X } from 'lucide-react';

export interface MahjongActionBarProps {
  availableActions: AvailableActions;
  isTenpai?: boolean;
  isRiichiMode: boolean;
  onRiichiToggle: () => void;
  onTsumo: () => void;
  onRon: () => void;
  onChi: (meld: string) => void;
  onPon: (meld: string) => void;
  onKan: (meld: string) => void;
  onPass: () => void;
  onKyuushuu?: () => void;
  className?: string;
  lang?: MahjongLang;
  isPaused?: boolean;
}

export const MahjongActionBar: React.FC<MahjongActionBarProps> = ({
  availableActions,
  isTenpai = false,
  isRiichiMode,
  onRiichiToggle,
  onTsumo,
  onRon,
  onChi,
  onPon,
  onKan,
  onPass,
  onKyuushuu,
  className = '',
  lang: propLang,
}) => {
  const context = useMahjongLanguage();
  const effectiveLang: MahjongLang = propLang || context?.lang || 'ja';
  const isEn = effectiveLang === 'en';

  const canRiichi = availableActions.riichi.allowed && isTenpai;
  const canTsumo = availableActions.tsumo;
  const canRon = availableActions.ron;
  const canPon = availableActions.peng.length > 0;
  const canChi = availableActions.chi.length > 0;
  const canKan = availableActions.gang.length > 0;
  const canPass = availableActions.pass;
  const canKyuushuu = availableActions.kyuushuu;

  const hasAnyAction =
    canTsumo ||
    canRon ||
    canRiichi ||
    canPon ||
    canChi ||
    canKan ||
    canPass ||
    canKyuushuu;

  if (!hasAnyAction) {
    return null;
  }

  return (
    <div
      className={`relative flex items-center justify-center gap-2.5 sm:gap-3 z-30 transition-all duration-200 animate-in fade-in slide-in-from-bottom-2 select-none ${className}`}
    >
      {/* =========================================================================
          [ ロン (RON) ] - Glowing Crimson Card
          ========================================================================= */}
      {canRon && (
        <button
          onClick={onRon}
          className="group relative flex flex-col items-center justify-center gap-1 px-4 py-2 sm:px-5 sm:py-2.5 rounded-2xl bg-[#280c14]/95 border-2 border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.45)] hover:shadow-[0_0_25px_rgba(244,63,94,0.7)] hover:scale-105 active:scale-95 transition-all cursor-pointer backdrop-blur-md"
        >
          <div className="flex items-center gap-1.5 text-white font-black text-xs sm:text-sm tracking-wide">
            <Flame className="w-4 h-4 fill-rose-500 text-rose-400 animate-pulse" />
            <span>{isEn ? 'Ron' : 'ロン'}</span>
          </div>
          <span className="text-[10px] text-rose-200/80 font-bold uppercase tracking-wider">
            {isEn ? 'Win' : '和了'}
          </span>
        </button>
      )}

      {/* =========================================================================
          [ ツモ (TSUMO) ] - Glowing Crimson/Gold Card
          ========================================================================= */}
      {canTsumo && (
        <button
          onClick={onTsumo}
          className="group relative flex flex-col items-center justify-center gap-1 px-4 py-2 sm:px-5 sm:py-2.5 rounded-2xl bg-[#280c14]/95 border-2 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.45)] hover:shadow-[0_0_25px_rgba(251,191,36,0.7)] hover:scale-105 active:scale-95 transition-all cursor-pointer backdrop-blur-md"
        >
          <div className="flex items-center gap-1.5 text-white font-black text-xs sm:text-sm tracking-wide">
            <Sparkles className="w-4 h-4 fill-amber-400 text-amber-300 animate-pulse" />
            <span>{isEn ? 'Tsumo' : 'ツモ'}</span>
          </div>
          <span className="text-[10px] text-amber-200/80 font-bold uppercase tracking-wider">
            {isEn ? 'Self-Draw' : '自摸和了'}
          </span>
        </button>
      )}

      {/* =========================================================================
          [ リーチ (RIICHI) ] - Glowing Amber Card
          ========================================================================= */}
      {canRiichi && (
        <button
          onClick={onRiichiToggle}
          className={`group relative flex flex-col items-center justify-center gap-1 px-4 py-2 sm:px-5 sm:py-2.5 rounded-2xl border-2 transition-all cursor-pointer backdrop-blur-md hover:scale-105 active:scale-95 ${
            isRiichiMode
              ? 'bg-[#3b2a0d]/95 border-amber-300 shadow-[0_0_25px_rgba(251,191,36,0.6)] animate-pulse'
              : 'bg-[#261b0c]/95 border-amber-500/80 shadow-[0_0_18px_rgba(245,158,11,0.35)]'
          }`}
        >
          <div className="flex items-center gap-1.5 text-amber-300 font-black text-xs sm:text-sm tracking-wide">
            <Zap className="w-4 h-4 fill-current text-amber-400" />
            <span>{isEn ? 'Riichi' : 'リーチ'}</span>
          </div>
          {/* Riichi Stick Graphic */}
          <div className="w-7 h-2 rounded-[2px] bg-slate-100 border border-slate-300 flex items-center justify-center shadow-inner">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 shadow-sm" />
          </div>
        </button>
      )}

      {/* =========================================================================
          [ ポン (PON) ] - Cyan Neon Border Card with Candidate Tiles Inside
          ========================================================================= */}
      {canPon &&
        availableActions.peng.map((option: PengOption, index: number) => (
          <button
            key={`pon-${index}`}
            onClick={() => onPon(option.meld)}
            className="group relative flex flex-col items-center justify-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-2xl bg-[#0c1824]/95 border-2 border-cyan-400 shadow-[0_0_18px_rgba(34,211,238,0.35)] hover:shadow-[0_0_25px_rgba(34,211,238,0.65)] hover:scale-105 active:scale-95 transition-all cursor-pointer backdrop-blur-md"
            title={isEn ? 'Call Pon (Pung)' : 'ポンする'}
          >
            <span className="font-bold text-xs sm:text-sm text-cyan-200 tracking-wide">
              {isEn ? 'Pon' : 'ポン'}
            </span>
            <div className="flex items-center gap-0.5 pointer-events-none">
              {option.tiles.map((t, tIdx) => (
                <MahjongTile key={tIdx} tile={t} size="sm" lang={effectiveLang} />
              ))}
            </div>
          </button>
        ))}

      {/* =========================================================================
          [ チー (CHI) ] - Cyan Neon Border Card with Sequence Tiles Inside
          ========================================================================= */}
      {canChi &&
        availableActions.chi.map((option: ChiOption, index: number) => (
          <button
            key={`chi-${index}`}
            onClick={() => onChi(option.meld)}
            className="group relative flex flex-col items-center justify-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-2xl bg-[#0c1824]/95 border-2 border-cyan-400 shadow-[0_0_18px_rgba(34,211,238,0.35)] hover:shadow-[0_0_25px_rgba(34,211,238,0.65)] hover:scale-105 active:scale-95 transition-all cursor-pointer backdrop-blur-md"
            title={isEn ? 'Call Chi (Chow)' : 'チーする'}
          >
            <span className="font-bold text-xs sm:text-sm text-cyan-200 tracking-wide">
              {isEn ? 'Chi' : 'チー'}
            </span>
            <div className="flex items-center gap-0.5 pointer-events-none">
              {option.tiles.map((t, tIdx) => (
                <MahjongTile key={tIdx} tile={t} size="sm" lang={effectiveLang} />
              ))}
            </div>
          </button>
        ))}

      {/* =========================================================================
          [ カン (KAN) ] - Teal Neon Border Card with Kong Tiles Inside
          ========================================================================= */}
      {canKan &&
        availableActions.gang.map((option: GangOption, index: number) => (
          <button
            key={`kan-${index}`}
            onClick={() => onKan(option.meld)}
            className="group relative flex flex-col items-center justify-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-2xl bg-[#0b2223]/95 border-2 border-teal-400 shadow-[0_0_18px_rgba(45,212,191,0.35)] hover:shadow-[0_0_25px_rgba(45,212,191,0.65)] hover:scale-105 active:scale-95 transition-all cursor-pointer backdrop-blur-md"
            title={isEn ? 'Call Kan (Kong)' : 'カンする'}
          >
            <span className="font-bold text-xs sm:text-sm text-teal-200 tracking-wide">
              {isEn ? 'Kan' : 'カン'}
            </span>
            <div className="flex items-center gap-0.5 pointer-events-none">
              {option.tiles.map((t, tIdx) => (
                <MahjongTile key={tIdx} tile={t} size="sm" lang={effectiveLang} />
              ))}
            </div>
          </button>
        ))}

      {/* =========================================================================
          [ 九種九牌 (KYUUSHUU) ] - Abortive Draw
          ========================================================================= */}
      {canKyuushuu && onKyuushuu && (
        <button
          onClick={onKyuushuu}
          className="flex flex-col items-center justify-center px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-slate-600 text-slate-200 font-bold text-xs hover:border-slate-400 hover:text-white transition-all cursor-pointer active:scale-95"
        >
          <span>{isEn ? '9 Terminals' : '九種九牌'}</span>
          <span className="text-[10px] text-slate-400">{isEn ? 'Abort' : '流局'}</span>
        </button>
      )}

      {/* =========================================================================
          [ パス (PASS) ] - Clean Dark Glass Button (Matches Reference)
          ========================================================================= */}
      {canPass && (
        <button
          onClick={onPass}
          className="px-5 py-3 sm:px-6 sm:py-3.5 rounded-2xl bg-[#121620]/90 hover:bg-[#1a202c]/95 border border-slate-600/80 hover:border-slate-400 text-slate-200 hover:text-white font-bold text-xs sm:text-sm shadow-xl hover:shadow-2xl transition-all cursor-pointer active:scale-95 backdrop-blur-md flex items-center gap-1.5"
          title={isEn ? 'Pass this action' : 'パスして見送る'}
        >
          <X className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
          <span>{isEn ? 'Pass' : 'パス'}</span>
        </button>
      )}
    </div>
  );
};

export default MahjongActionBar;
