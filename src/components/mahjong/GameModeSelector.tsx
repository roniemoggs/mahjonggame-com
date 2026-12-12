import React, { useState } from 'react';
import { CHARACTERS, type MahjongCharacter } from '../../lib/mahjong/characters';
import { Play, Sparkles, Trophy, Shield, Zap, ExternalLink } from 'lucide-react';

export type DifficultyMode = 'tutorial' | 'normal' | 'strong';
export type GameLengthMode = 'tonpuu' | 'hanchan';

export interface GameModeSelectorProps {
  lang?: 'ja' | 'en';
  onStartGame?: (config: {
    difficulty: DifficultyMode;
    length: GameLengthMode;
    characterId: string;
    openInNewTab?: boolean;
  }) => void;
  targetUrl?: string; // Optional custom target url base e.g. '/play' or '/en/play'
}

export const GameModeSelector: React.FC<GameModeSelectorProps> = ({
  lang = 'ja',
  onStartGame,
  targetUrl,
}) => {
  const isEn = lang === 'en';
  const [difficulty, setDifficulty] = useState<DifficultyMode>('normal');
  const [gameLength, setGameLength] = useState<GameLengthMode>('tonpuu');
  const [selectedCharId, setSelectedCharId] = useState<string>('ren');
  const [openInNewTab, setOpenInNewTab] = useState<boolean>(false);

  const selectedChar = CHARACTERS.find((c) => c.id === selectedCharId) || CHARACTERS[0];

  const handleStart = () => {
    if (onStartGame) {
      onStartGame({
        difficulty,
        length: gameLength,
        characterId: selectedCharId,
        openInNewTab,
      });
      return;
    }

    const basePath = targetUrl || (isEn ? '/en/play' : '/play');
    const url = `${basePath}?difficulty=${difficulty}&length=${gameLength}&char=${selectedCharId}`;

    if (openInNewTab) {
      window.open(url, '_blank');
    } else {
      window.location.href = url;
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto rounded-3xl bg-[#0f1715]/95 border border-[#d4af6a]/30 shadow-2xl p-6 sm:p-8 backdrop-blur-md text-[#ecefe9] select-none">
      {/* Title Header */}
      <div className="text-center sm:text-left mb-7">
        <h2 className="text-2xl sm:text-3xl font-black font-['Zen_Maru_Gothic',serif] tracking-wide text-[#f4eee0] flex items-center justify-center sm:justify-start gap-2.5">
          <span>{isEn ? 'Play vs AI' : 'AI対戦'}</span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#d4af6a]/20 border border-[#d4af6a]/40 text-[#e9cf92] font-medium tracking-normal">
            {isEn ? 'Instant Play' : '即座に対局'}
          </span>
        </h2>
        <p className="text-sm text-[#a8b3a8] mt-1.5">
          {isEn
            ? 'Instant game against three AI players on our luxury Japanese Riichi board'
            : '美麗な緑絨毯と3D牌の対局台で、3名のAIプレイヤーと真剣勝負'}
        </p>
      </div>

      <div className="space-y-6">
        {/* Difficulty Selection */}
        <div>
          <h3 className="block text-xs uppercase tracking-widest text-[#d4af6a] font-bold mb-2.5 bg-transparent border-0">
            {isEn ? 'Difficulty' : '難易度'}
          </h3>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              {
                id: 'tutorial',
                label: isEn ? 'Tutorial' : '入門 (簡単)',
                desc: isEn ? 'Beginner-friendly' : '初級者向け・鳴き控えめ',
              },
              {
                id: 'normal',
                label: isEn ? 'Normal' : '標準 (バランス)',
                desc: isEn ? 'Balanced CPU' : '標準的な牌効率',
              },
              {
                id: 'strong',
                label: isEn ? 'Strong' : '強敵 (本格)',
                desc: isEn ? 'Aggressive / Tactical' : '鋭い攻守判断・猛攻',
              },
            ].map((d) => {
              const active = difficulty === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDifficulty(d.id as DifficultyMode)}
                  className={`py-3 px-3 rounded-xl border text-sm font-semibold transition-all duration-150 flex flex-col items-center justify-center text-center cursor-pointer ${
                    active
                      ? 'border-[#d4af6a] bg-[#d4af6a]/15 text-[#f4eee0] shadow-[0_0_15px_rgba(212,175,106,0.3)] ring-1 ring-[#d4af6a]'
                      : 'border-white/10 bg-white/[0.03] text-[#a8b3a8] hover:border-white/20 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span className="font-bold">{d.label}</span>
                  <span className="text-[10px] mt-0.5 opacity-70 truncate max-w-full">
                    {d.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Game Length Selection */}
        <div>
          <h3 className="block text-xs uppercase tracking-widest text-[#d4af6a] font-bold mb-2.5 bg-transparent border-0">
            {isEn ? 'Game Length' : '対局形式'}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              {
                id: 'tonpuu',
                label: isEn ? 'East round (quick)' : '東風戦 (サクッと)',
                desc: isEn ? 'approx. 5-10 mins' : '東場4局・スピーディ',
              },
              {
                id: 'hanchan',
                label: isEn ? 'Full game (East + South)' : '半荘戦 (じっくり)',
                desc: isEn ? 'approx. 15-20 mins' : '東場＋南場・本格派',
              },
            ].map((g) => {
              const active = gameLength === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGameLength(g.id as GameLengthMode)}
                  className={`py-3 px-4 rounded-xl border text-sm font-semibold transition-all duration-150 flex flex-col items-center justify-center text-center cursor-pointer ${
                    active
                      ? 'border-[#d4af6a] bg-[#d4af6a]/15 text-[#f4eee0] shadow-[0_0_15px_rgba(212,175,106,0.3)] ring-1 ring-[#d4af6a]'
                      : 'border-white/10 bg-white/[0.03] text-[#a8b3a8] hover:border-white/20 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span className="font-bold">{g.label}</span>
                  <span className="text-[11px] mt-0.5 opacity-75">{g.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Character Selection Grid */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <label className="text-xs uppercase tracking-widest text-[#d4af6a] font-bold">
              {isEn ? 'Choose your character' : '対局キャラクター選択'}
            </label>
            <span className="text-xs text-[#e9cf92] font-medium">
              {selectedChar.name[lang] || selectedChar.name.ja} (
              {selectedChar.title[lang] || selectedChar.title.ja})
            </span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 max-h-56 overflow-y-auto pr-1 py-1 scrollbar-thin scrollbar-thumb-white/10">
            {CHARACTERS.map((char) => {
              const active = selectedCharId === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => setSelectedCharId(char.id)}
                  title={`${char.name[lang]}: ${char.title[lang]}`}
                  className={`group relative p-1.5 rounded-xl border transition-all duration-150 flex flex-col items-center cursor-pointer ${
                    active
                      ? 'border-[#d4af6a] bg-[#d4af6a]/20 shadow-[0_0_14px_rgba(212,175,106,0.4)] scale-105 ring-2 ring-[#d4af6a]'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-900 border border-white/10">
                    <img
                      src={char.avatar}
                      alt={char.name[lang]}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      loading="lazy"
                    />
                  </div>
                  <span className="text-[11px] mt-1 font-semibold text-[#f4eee0] truncate max-w-full">
                    {char.name[lang] || char.name.ja}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Open in new window/tab option */}
        <div className="flex items-center justify-between pt-1 text-xs text-[#a8b3a8]">
          <label className="flex items-center gap-2 cursor-pointer select-none hover:text-white">
            <input
              type="checkbox"
              checked={openInNewTab}
              onChange={(e) => setOpenInNewTab(e.target.checked)}
              className="rounded border-white/20 bg-white/5 text-[#d4af6a] focus:ring-[#d4af6a]"
            />
            <span>
              {isEn
                ? 'Open game board in a new tab'
                : '対局台を新しいタブで全画面起動する'}
            </span>
          </label>
        </div>

        {/* Start Game Action Button */}
        <button
          type="button"
          onClick={handleStart}
          className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#d4af6a] via-[#e9cf92] to-[#d4af6a] hover:from-[#e9cf92] hover:to-[#d4af6a] text-[#1c1a16] font-black text-lg tracking-wider transition-all duration-200 shadow-[0_8px_25px_rgba(212,175,106,0.35)] hover:shadow-[0_12px_32px_rgba(212,175,106,0.5)] active:scale-[0.99] flex items-center justify-center gap-2.5 cursor-pointer border border-[#fff4d1]/40"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>{isEn ? 'Start game' : '対局を開始する'}</span>
        </button>
      </div>
    </div>
  );
};

