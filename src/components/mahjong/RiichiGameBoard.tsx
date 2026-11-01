import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useMahjongGame } from '../../hooks/useMahjongGame';
import { AtlasTile } from './AtlasTile';
import { AgariModal } from './AgariModal';
import { soundManager } from '../../lib/mahjong/sound';
import {
  CHARACTERS,
  getCharacter,
  getRandomOpponents,
  type MahjongCharacter,
} from '../../lib/mahjong/characters';
import type { DiscardTile, Meld, RoundResult, SeatName } from '../../lib/mahjong/types';
import {
  Volume2,
  VolumeX,
  Zap,
  RotateCw,
  Settings,
  X,
  ArrowLeft,
  Flame,
  Sparkles,
  Play,
  Check,
} from 'lucide-react';

const SEAT_WINDS: SeatName[] = ['東', '南', '西', '北'];

export interface RiichiGameBoardProps {
  lang?: 'ja' | 'en';
  difficulty?: 'tutorial' | 'normal' | 'strong';
  gameLength?: 'tonpuu' | 'hanchan';
  characterId?: string;
  onBackToLobby?: () => void;
  initialMode?: 'setup' | 'playing';
}

export const RiichiGameBoard: React.FC<RiichiGameBoardProps> = ({
  lang = 'ja',
  difficulty: propDifficulty = 'normal',
  gameLength: propGameLength = 'tonpuu',
  characterId: propCharacterId = 'akari',
  onBackToLobby,
  initialMode = 'setup',
}) => {
  const isEn = lang === 'en';

  // State to toggle between setup lobby view and active game board
  const [viewMode, setViewMode] = useState<'setup' | 'playing'>(() => {
    if (typeof window !== 'undefined') {
      const search = new URLSearchParams(window.location.search);
      if (search.get('auto') === 'true' || search.get('char') || initialMode === 'playing') {
        return 'playing';
      }
    }
    return initialMode;
  });

  // Read query parameters or props
  const [selectedDifficulty, setSelectedDifficulty] = useState<'tutorial' | 'normal' | 'strong'>(
    () => {
      if (typeof window !== 'undefined') {
        const diff = new URLSearchParams(window.location.search).get('difficulty');
        if (diff === 'tutorial' || diff === 'strong') return diff;
      }
      return propDifficulty;
    }
  );

  const [selectedLength, setSelectedLength] = useState<'tonpuu' | 'hanchan'>(() => {
    if (typeof window !== 'undefined') {
      const len = new URLSearchParams(window.location.search).get('length');
      if (len === 'hanchan') return 'hanchan';
    }
    return propGameLength;
  });

  const [selectedCharId, setSelectedCharId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const char = new URLSearchParams(window.location.search).get('char');
      if (char) return char;
    }
    return propCharacterId;
  });

  // Responsive scale to fit 1672 x 941 virtual table coordinate system
  const [scale, setScale] = useState<number>(1);
  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? soundManager.isMuted() : false;
  });
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [isRiichiMode, setIsRiichiMode] = useState<boolean>(false);

  // Setup characters: Player (seat 0) + 3 opponents (seats 1, 2, 3)
  const playerChar = useMemo(() => getCharacter(selectedCharId), [selectedCharId]);
  const opponentChars = useMemo(
    () => getRandomOpponents(playerChar.id, 3),
    [playerChar.id]
  );

  // Player profiles for 4 seats: [Player(東), Shimocha(南), Toimen(西), Kamicha(北)]
  const allSeatChars: MahjongCharacter[] = useMemo(
    () => [playerChar, opponentChars[0], opponentChars[1], opponentChars[2]],
    [playerChar, opponentChars]
  );

  // CPU delay based on difficulty
  const turnDelayMs =
    selectedDifficulty === 'tutorial' ? 1200 : selectedDifficulty === 'strong' ? 500 : 800;

  // Initialize game engine
  const {
    round,
    scores,
    myHand,
    doraIndicators,
    discards,
    melds,
    remainingTiles,
    activeTurn,
    availableActions,
    players,
    gameStatus,
    speedMode,
    roundResult,
    finalResult,
    lastDiscard,
    discard,
    declareRiichi,
    declareTsumo,
    declareRon,
    callChi,
    callPeng,
    callGang,
    passAction,
    startNewGame,
    nextRound,
    setSpeedMode,
  } = useMahjongGame({
    gameType: selectedLength,
    turnDelayMs,
    playerNames: allSeatChars.map((c, i) =>
      i === 0 ? (isEn ? 'You' : 'あなた') : c.name[lang] || c.name.ja
    ),
  });

  // Calculate scaling factor on mount & resize
  useEffect(() => {
    const updateScale = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const s = Math.min(vw / 1672, vh / 941);
      setScale(s);
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // Play deal sound when round starts
  useEffect(() => {
    if (viewMode === 'playing' && gameStatus === 'playing') {
      soundManager.playTileDiscard();
    }
  }, [viewMode, gameStatus, round.roundNumber]);

  // Handle tile click in player's hand
  const handleTileClick = (index: number, tile: string) => {
    if (activeTurn !== 0 || gameStatus !== 'playing') return;

    soundManager.playTileClick();

    if (isRiichiMode) {
      declareRiichi(tile);
      setIsRiichiMode(false);
      setSelectedTileIndex(null);
      return;
    }

    if (selectedTileIndex === index) {
      // Discard tile on second click
      discard(tile);
      soundManager.playTileDiscard();
      setSelectedTileIndex(null);
    } else {
      // First click raises the tile
      setSelectedTileIndex(index);
    }
  };

  const toggleSound = () => {
    const nextMuted = soundManager.toggleMute();
    setIsMuted(nextMuted);
  };

  const toggleSpeed = () => {
    const next = speedMode === 'normal' ? 'fast' : 'normal';
    setSpeedMode(next);
  };

  const handleStartGame = () => {
    setViewMode('playing');
    startNewGame({
      gameType: selectedLength,
      turnDelayMs,
    });
  };

  const handleBack = () => {
    if (viewMode === 'playing') {
      setViewMode('setup');
    } else if (onBackToLobby) {
      onBackToLobby();
    } else {
      window.location.href = isEn ? '/en' : '/';
    }
  };

  // Convert round wind and hand count e.g. "East 1" or "東1局"
  const roundWindName = round.wind === '南' ? (isEn ? 'South' : '南') : isEn ? 'East' : '東';
  const roundDisplay = isEn
    ? `${roundWindName} ${round.roundNumber}`
    : `${roundWindName}${round.roundNumber}局`;

  const activeTurnWind = SEAT_WINDS[activeTurn] || '東';
  const isMyTurn = activeTurn === 0;

  // Render 14 top wall double stacked tiles
  const topWallTiles = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => ({
      left: 580 + i * 37,
      top: 84,
    }));
  }, []);

  // Separate standing hand tiles from the 14th drawn tile
  const standingTiles = myHand.tsumoTile ? myHand.concealedTiles : myHand.tiles;
  const drawnTile = myHand.tsumoTile;

  // Render Setup Lobby Screen if in setup mode
  if (viewMode === 'setup') {
    return (
      <div className="min-h-screen bg-[#070809] text-[#ecefe9] flex flex-col items-center justify-center p-4 sm:p-8 font-['Zen_Maru_Gothic',-apple-system,sans-serif]">
        <div className="w-full max-w-[640px] bg-[#0d1412]/95 border border-[#d4af6a]/30 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
          {/* Title Header */}
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#f4eee0] flex items-center gap-3">
              <span>{isEn ? 'Play vs AI' : 'AI対戦 (シングルプレイ)'}</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#d4af6a]/20 border border-[#d4af6a]/40 text-[#e9cf92] font-semibold">
                {isEn ? 'Instant' : '即対局'}
              </span>
            </h1>
            <p className="text-sm text-[#a8b3a8] mt-1.5">
              {isEn
                ? 'Instant game against three AI players on our luxury Japanese Riichi board'
                : '美麗な緑絨毯とリアルな3D牌の対局台で、3名のAI雀士と真剣勝負'}
            </p>
          </div>

          <div className="space-y-6">
            {/* Difficulty Selection */}
            <div>
              <h2 className="text-sm font-bold text-[#d4af6a] uppercase tracking-wider mb-2.5">
                {isEn ? 'Difficulty' : '難易度'}
              </h2>
              <div className="flex gap-2 flex-wrap">
                {[
                  { id: 'tutorial', label: isEn ? 'Tutorial' : '入門 (易しい)' },
                  { id: 'normal', label: isEn ? 'Normal' : '標準 (バランス)' },
                  { id: 'strong', label: isEn ? 'Strong' : '強敵 (本格)' },
                ].map((d) => {
                  const active = selectedDifficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDifficulty(d.id as any)}
                      className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                        active
                          ? 'border-2 border-[#d4af6a] bg-[#d4af6a]/15 text-[#f4eee0] shadow-[0_0_12px_rgba(212,175,106,0.3)]'
                          : 'border border-white/10 bg-white/5 text-[#a8b3a8] hover:bg-white/10'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Game Length Selection */}
            <div>
              <h2 className="text-sm font-bold text-[#d4af6a] uppercase tracking-wider mb-2.5">
                {isEn ? 'Game length' : '対局形式'}
              </h2>
              <div className="flex gap-2 flex-wrap">
                {[
                  { id: 'tonpuu', label: isEn ? 'East round (quick)' : '東風戦 (スピーディ)' },
                  { id: 'hanchan', label: isEn ? 'Full game (East + South)' : '半荘戦 (東南戦)' },
                ].map((l) => {
                  const active = selectedLength === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setSelectedLength(l.id as any)}
                      className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                        active
                          ? 'border-2 border-[#d4af6a] bg-[#d4af6a]/15 text-[#f4eee0] shadow-[0_0_12px_rgba(212,175,106,0.3)]'
                          : 'border border-white/10 bg-white/5 text-[#a8b3a8] hover:bg-white/10'
                      }`}
                    >
                      {l.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Choose Your Character */}
            <div>
              <h2 className="text-sm font-bold text-[#d4af6a] uppercase tracking-wider mb-2.5">
                {isEn ? 'Choose your character' : '対局キャラクター選択'}
              </h2>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 max-h-[260px] overflow-y-auto p-1 pr-2">
                {CHARACTERS.map((char) => {
                  const active = selectedCharId === char.id;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => setSelectedCharId(char.id)}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all cursor-pointer ${
                        active
                          ? 'border-2 border-[#d4af6a] bg-[#d4af6a]/20 shadow-[0_0_12px_rgba(212,175,106,0.4)]'
                          : 'border border-white/5 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div className="w-[52px] h-[65px] rounded-lg overflow-hidden bg-slate-900 border border-white/10 flex-shrink-0">
                        <img
                          src={char.avatar}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-xs font-bold text-[#ecefe9] truncate max-w-full">
                        {char.name[lang] || char.name.ja}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start Game Button */}
            <button
              type="button"
              onClick={handleStartGame}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#d4af6a] via-[#e9cf92] to-[#c29b4e] text-[#1c1a16] font-black text-lg tracking-wider shadow-[0_8px_24px_rgba(212,175,106,0.4)] hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer mt-4"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{isEn ? 'Start game' : '対局を開始する'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Fullscreen Riichi Game Board
  return (
    <div className="rm-board-container fixed inset-0 bg-[#070809] overflow-hidden select-none font-['Zen_Maru_Gothic',-apple-system,sans-serif]">
      {/* Scaled Virtual Table (1672 x 941) */}
      <div
        className="rm-board-scaler"
        style={{
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
      >
        {/* Table Background (Felt Mat & Dark Wood Bevel Border) */}
        <img
          alt="Mahjong Table"
          width="1672"
          height="941"
          src="/table-v2/table-bg.webp"
          className="absolute inset-0 w-[1672px] h-[941px] max-w-none pointer-events-none"
        />

        {/* Top Tile Wall (14 stacked tiles) */}
        {topWallTiles.map((pos, idx) => (
          <img
            key={idx}
            alt=""
            width="35"
            height="60"
            src="/table-v2/backs/jade/tile-back-top.png"
            className="absolute max-w-none pointer-events-none drop-shadow-[0_4px_4px_rgba(2,6,4,0.4)]"
            style={{
              left: `${pos.left}px`,
              top: `${pos.top}px`,
              width: '35px',
              height: '60px',
            }}
          />
        ))}

        {/* Left 3D Rail Wall */}
        <div
          className="absolute w-[46px] pointer-events-none drop-shadow-[-3px_4px_5px_rgba(2,6,4,0.45)]"
          style={{
            left: '400px',
            top: '160px',
            transform: 'rotate(6deg)',
            transformOrigin: 'left top',
          }}
        >
          <img
            alt=""
            width="46"
            height="540"
            src="/table-v2/backs/jade/rail-left.png"
            className="w-[46px] h-[540px] block"
          />
        </div>

        {/* Right 3D Rail Wall */}
        <div
          className="absolute w-[46px] pointer-events-none drop-shadow-[3px_4px_5px_rgba(2,6,4,0.45)]"
          style={{
            left: '1224px',
            top: '160px',
            transform: 'rotate(-6deg)',
            transformOrigin: 'left top',
          }}
        >
          <img
            alt=""
            width="46"
            height="540"
            src="/table-v2/backs/jade/rail-right.png"
            className="w-[46px] h-[540px] block"
          />
        </div>

        {/* Center Compass HUD Console */}
        <div
          className="absolute w-[203px] h-[178px] rounded-[22px] bg-gradient-to-b from-[#141517] to-[#0e1011] border border-[#d4af6a]/30 shadow-[0_10px_24px_rgba(0,0,0,0.6)] text-center select-none"
          style={{ left: '734px', top: '357px' }}
        >
          {/* Top Wind Chip (West / Seat 2 Toimen) */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '86.5px', top: '8px' }}
          >
            西
            {activeTurn === 2 && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] animate-pulse" />
            )}
          </div>

          {/* Left Wind Chip (North / Seat 3 Kamicha) */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '10px', top: '72px' }}
          >
            北
            {activeTurn === 3 && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] animate-pulse" />
            )}
          </div>

          {/* Right Wind Chip (South / Seat 1 Shimocha) */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '163px', top: '72px' }}
          >
            南
            {activeTurn === 1 && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] animate-pulse" />
            )}
          </div>

          {/* Bottom Wind Chip (East / Seat 0 You) */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '86.5px', top: '138px' }}
          >
            東
            {activeTurn === 0 && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] animate-pulse" />
            )}
          </div>

          {/* Round Header */}
          <div
            className="absolute font-serif text-[19px] font-bold text-[#d4af6a] tracking-[2px] drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]"
            style={{ top: '40px', left: '0px', width: '100%', textAlign: 'center' }}
          >
            {roundDisplay}
          </div>

          {/* Counters: Riichi sticks & Honba */}
          <div
            className="absolute flex justify-center items-center gap-3.5"
            style={{ top: '68px', left: '0px', width: '100%' }}
          >
            {/* Riichi 1000pt sticks */}
            <span className="inline-flex items-center gap-1.5">
              <svg width="26" height="9" viewBox="0 0 26 9" className="block">
                <rect x="0.5" y="0.5" width="25" height="8" rx="4" fill="#f2ecdc" stroke="rgba(0,0,0,0.35)" />
                <circle cx="13" cy="4.5" r="2.1" fill="#c8281c" />
              </svg>
              <span className="text-[11px] text-[#b9b3a4] tracking-wider font-semibold">
                ×{round.riichiSticks || 0}
              </span>
            </span>

            {/* Honba 100pt sticks */}
            <span className="inline-flex items-center gap-1.5">
              <svg width="26" height="9" viewBox="0 0 26 9" className="block">
                <rect x="0.5" y="0.5" width="25" height="8" rx="4" fill="#f2ecdc" stroke="rgba(0,0,0,0.35)" />
                <circle cx="7" cy="4.5" r="1.5" fill="#1c1a16" />
                <circle cx="10" cy="4.5" r="1.5" fill="#1c1a16" />
                <circle cx="13" cy="4.5" r="1.5" fill="#c8281c" />
                <circle cx="16" cy="4.5" r="1.5" fill="#1c1a16" />
                <circle cx="19" cy="4.5" r="1.5" fill="#1c1a16" />
              </svg>
              <span className="text-[11px] text-[#b9b3a4] tracking-wider font-semibold">
                ×{round.honba || 0}
              </span>
            </span>
          </div>

          {/* Remaining Tiles in Wall */}
          <div
            className="absolute"
            style={{ top: '92px', left: '0px', width: '100%', textAlign: 'center' }}
          >
            <div className="text-[26px] font-bold text-[#f4eee0] leading-none">
              {remainingTiles}
            </div>
            <div className="text-[10px] text-[#8e887a] tracking-wider uppercase mt-1">
              {isEn ? 'Tiles left' : '残り枚数'}
            </div>
          </div>
        </div>

        {/* Action Buttons (Riichi, Chi, Pon, Kan, Ron, Tsumo, Pass) above Turn Indicator */}
        {gameStatus === 'playing' && (
          <div
            className="absolute flex items-center justify-center gap-3 z-50 pointer-events-auto"
            style={{ left: '600px', top: '655px', width: '472px' }}
          >
            {/* Riichi Action */}
            {availableActions.riichi?.allowed && !isRiichiMode && (
              <button
                type="button"
                onClick={() => {
                  setIsRiichiMode(true);
                  soundManager.playRiichi();
                }}
                className="px-7 py-2.5 rounded-full bg-gradient-to-r from-[#e9cf92] via-[#d4af6a] to-[#c29b4e] text-[#1c1a16] font-black font-serif text-[17px] tracking-widest shadow-[0_0_20px_rgba(212,175,106,0.6)] hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                {isEn ? 'Riichi' : '立直'}
              </button>
            )}

            {/* Chi Action */}
            {availableActions.chi && availableActions.chi.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  callChi(availableActions.chi[0].meld);
                  soundManager.playCall();
                }}
                className="px-6 py-2 rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-black font-serif text-[17px] tracking-wider shadow-lg hover:brightness-110 transition-all cursor-pointer"
              >
                {isEn ? 'Chi' : 'チー'}
              </button>
            )}

            {/* Pon Action */}
            {availableActions.peng && availableActions.peng.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  callPeng(availableActions.peng[0].meld);
                  soundManager.playCall();
                }}
                className="px-6 py-2 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-black font-serif text-[17px] tracking-wider shadow-lg hover:brightness-110 transition-all cursor-pointer"
              >
                {isEn ? 'Pon' : 'ポン'}
              </button>
            )}

            {/* Kan Action */}
            {availableActions.gang && availableActions.gang.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  callGang(availableActions.gang[0].meld);
                  soundManager.playCall();
                }}
                className="px-6 py-2 rounded-full bg-gradient-to-r from-indigo-600 to-purple-500 text-white font-black font-serif text-[17px] tracking-wider shadow-lg hover:brightness-110 transition-all cursor-pointer"
              >
                {isEn ? 'Kan' : 'カン'}
              </button>
            )}

            {/* Tsumo Action */}
            {availableActions.tsumo && (
              <button
                type="button"
                onClick={() => {
                  declareTsumo();
                  soundManager.playWin();
                }}
                className="px-8 py-2.5 rounded-full bg-gradient-to-r from-[#e04030] to-[#ff6050] text-white font-black font-serif text-[19px] tracking-widest shadow-[0_0_24px_rgba(224,64,48,0.7)] hover:scale-105 transition-all cursor-pointer"
              >
                {isEn ? 'Tsumo' : 'ツモ'}
              </button>
            )}

            {/* Ron Action */}
            {availableActions.ron && (
              <button
                type="button"
                onClick={() => {
                  declareRon();
                  soundManager.playWin();
                }}
                className="px-8 py-2.5 rounded-full bg-gradient-to-r from-[#e04030] to-[#ff6050] text-white font-black font-serif text-[19px] tracking-widest shadow-[0_0_24px_rgba(224,64,48,0.7)] hover:scale-105 transition-all cursor-pointer"
              >
                {isEn ? 'Ron' : 'ロン'}
              </button>
            )}

            {/* Pass Action */}
            {(isRiichiMode ||
              (availableActions.riichi?.allowed && !isRiichiMode) ||
              (availableActions.chi && availableActions.chi.length > 0) ||
              (availableActions.peng && availableActions.peng.length > 0) ||
              (availableActions.gang && availableActions.gang.length > 0) ||
              availableActions.ron) && (
              <button
                type="button"
                onClick={() => {
                  if (isRiichiMode) {
                    setIsRiichiMode(false);
                  } else {
                    passAction();
                  }
                }}
                className="px-6 py-2 rounded-full bg-[#141618]/90 border border-white/15 text-[#cfc5b2] hover:text-white text-sm font-bold hover:bg-[#1e2022] transition-all cursor-pointer shadow-md"
              >
                {isEn ? 'Pass' : 'パス'}
              </button>
            )}
          </div>
        )}

        {/* Turn Pill (above player hand) */}
        <div
          className="absolute h-[35px] px-6 rounded-full bg-gradient-to-b from-[#141517] to-[#0e1011] border border-[#d4af6a]/30 shadow-lg flex items-center justify-center gap-2 select-none"
          style={{ left: '734px', top: '710px', minWidth: '201px' }}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] animate-pulse" />
          <span className="font-serif text-[16px] text-[#d4af6a] font-bold tracking-widest whitespace-nowrap drop-shadow">
            {isEn ? `${activeTurnWind} to play` : `${activeTurnWind}の手番`}
          </span>
        </div>

        {/* 4 Discard Rivers (Kawa - 河) with authentic 3D jade tiles */}
        {/* Seat 0: You (Bottom River) */}
        <div
          className="absolute flex flex-col gap-1.5"
          style={{
            left: '655px',
            top: '546px',
            transform: 'scale(0.85)',
            transformOrigin: 'left top',
          }}
        >
          {chunkDiscards(discards[0] || []).map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1">
              {row.map((dt, cIdx) => (
                <AtlasTile
                  key={cIdx}
                  tile={dt.tile}
                  variant="discard"
                  direction="bottom"
                  isSideways={dt.isRiichi}
                  isLast={
                    lastDiscard?.seat === 0 &&
                    lastDiscard.tile === dt.tile &&
                    rIdx === Math.floor(((discards[0]?.length || 1) - 1) / 6) &&
                    cIdx === ((discards[0]?.length || 1) - 1) % 6
                  }
                />
              ))}
            </div>
          ))}
        </div>

        {/* Seat 1: Shimocha (Right River) */}
        <div
          className="absolute flex flex-col gap-1.5"
          style={{
            left: '949px',
            top: '292px',
            transform: 'scale(0.85)',
            transformOrigin: 'left top',
          }}
        >
          {chunkDiscards(discards[1] || []).map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1">
              {row.map((dt, cIdx) => (
                <AtlasTile
                  key={cIdx}
                  tile={dt.tile}
                  variant="discard"
                  direction="right"
                  isSideways={dt.isRiichi}
                  isLast={
                    lastDiscard?.seat === 1 &&
                    lastDiscard.tile === dt.tile &&
                    rIdx === Math.floor(((discards[1]?.length || 1) - 1) / 6) &&
                    cIdx === ((discards[1]?.length || 1) - 1) % 6
                  }
                />
              ))}
            </div>
          ))}
        </div>

        {/* Seat 2: Toimen (Top River) */}
        <div
          className="absolute flex flex-col gap-1.5"
          style={{
            left: '655px',
            top: '168px',
            transform: 'scale(0.85)',
            transformOrigin: 'left top',
          }}
        >
          {chunkDiscards(discards[2] || []).map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1">
              {row.map((dt, cIdx) => (
                <AtlasTile
                  key={cIdx}
                  tile={dt.tile}
                  variant="discard"
                  direction="top"
                  isSideways={dt.isRiichi}
                  isLast={
                    lastDiscard?.seat === 2 &&
                    lastDiscard.tile === dt.tile &&
                    rIdx === Math.floor(((discards[2]?.length || 1) - 1) / 6) &&
                    cIdx === ((discards[2]?.length || 1) - 1) % 6
                  }
                />
              ))}
            </div>
          ))}
        </div>

        {/* Seat 3: Kamicha (Left River) */}
        <div
          className="absolute flex flex-col gap-1.5"
          style={{
            left: '496.75px',
            top: '357px',
            transform: 'scale(0.85)',
            transformOrigin: 'left top',
            zIndex: 800,
          }}
        >
          {chunkDiscards(discards[3] || []).map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1">
              {row.map((dt, cIdx) => (
                <AtlasTile
                  key={cIdx}
                  tile={dt.tile}
                  variant="discard"
                  direction="left"
                  isSideways={dt.isRiichi}
                  isLast={
                    lastDiscard?.seat === 3 &&
                    lastDiscard.tile === dt.tile &&
                    rIdx === Math.floor(((discards[3]?.length || 1) - 1) / 6) &&
                    cIdx === ((discards[3]?.length || 1) - 1) % 6
                  }
                />
              ))}
            </div>
          ))}
        </div>

        {/* 4 Player Seat Chips */}
        {/* Bottom-Right: You (Seat 0) */}
        <div
          className={`absolute flex flex-col items-center gap-1.5 p-3 rounded-2xl w-[152px] bg-gradient-to-b from-[#111415]/95 to-[#0a0c0d]/95 border transition-all duration-200 ${
            activeTurn === 0
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a]'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '1475px', top: '619px', zIndex: 50 }}
        >
          {/* Seat wind badge on corner */}
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {SEAT_WINDS[0]}
              {round.dealerIndex === 0 && (
                <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#c8281c] shadow" />
              )}
            </div>
          </div>

          <div className="w-[84px] h-[84px] rounded-xl overflow-hidden bg-slate-900 border border-white/10 mt-1">
            <img
              src={playerChar.avatar}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-[14px] font-bold text-[#ecefe9] truncate max-w-full">
            {isEn ? 'You' : 'あなた'}
          </span>
          <span className="text-[19px] font-black font-serif text-[#d4af6a] tabular-nums leading-none">
            {(scores[0] ?? 25000).toLocaleString()}
          </span>
        </div>

        {/* Top-Right: Shimocha (Seat 1) */}
        <div
          className={`absolute flex flex-col items-center gap-1.5 p-3 rounded-2xl w-[152px] bg-gradient-to-b from-[#111415]/95 to-[#0a0c0d]/95 border transition-all duration-200 ${
            activeTurn === 1
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a]'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '1475px', top: '214px', zIndex: 50 }}
        >
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {SEAT_WINDS[1]}
              {round.dealerIndex === 1 && (
                <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#c8281c] shadow" />
              )}
            </div>
          </div>

          <div className="w-[84px] h-[84px] rounded-xl overflow-hidden bg-slate-900 border border-white/10 mt-1">
            <img
              src={allSeatChars[1].avatar}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-[14px] font-bold text-[#ecefe9] truncate max-w-full">
            {allSeatChars[1].name[lang] || allSeatChars[1].name.ja}
          </span>
          <span className="text-[19px] font-black font-serif text-[#d4af6a] tabular-nums leading-none">
            {(scores[1] ?? 25000).toLocaleString()}
          </span>
        </div>

        {/* Top-Left: Toimen (Seat 2) */}
        <div
          className={`absolute flex flex-col items-center gap-1.5 p-3 rounded-2xl w-[152px] bg-gradient-to-b from-[#111415]/95 to-[#0a0c0d]/95 border transition-all duration-200 ${
            activeTurn === 2
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a]'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '43px', top: '134px', zIndex: 50 }}
        >
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {SEAT_WINDS[2]}
              {round.dealerIndex === 2 && (
                <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#c8281c] shadow" />
              )}
            </div>
          </div>

          <div className="w-[84px] h-[84px] rounded-xl overflow-hidden bg-slate-900 border border-white/10 mt-1">
            <img
              src={allSeatChars[2].avatar}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-[14px] font-bold text-[#ecefe9] truncate max-w-full">
            {allSeatChars[2].name[lang] || allSeatChars[2].name.ja}
          </span>
          <span className="text-[19px] font-black font-serif text-[#d4af6a] tabular-nums leading-none">
            {(scores[2] ?? 25000).toLocaleString()}
          </span>
        </div>

        {/* Bottom-Left: Kamicha (Seat 3) */}
        <div
          className={`absolute flex flex-col items-center gap-1.5 p-3 rounded-2xl w-[152px] bg-gradient-to-b from-[#111415]/95 to-[#0a0c0d]/95 border transition-all duration-200 ${
            activeTurn === 3
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a]'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '43px', top: '364px', zIndex: 50 }}
        >
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {SEAT_WINDS[3]}
              {round.dealerIndex === 3 && (
                <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#c8281c] shadow" />
              )}
            </div>
          </div>

          <div className="w-[84px] h-[84px] rounded-xl overflow-hidden bg-slate-900 border border-white/10 mt-1">
            <img
              src={allSeatChars[3].avatar}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-[14px] font-bold text-[#ecefe9] truncate max-w-full">
            {allSeatChars[3].name[lang] || allSeatChars[3].name.ja}
          </span>
          <span className="text-[19px] font-black font-serif text-[#d4af6a] tabular-nums leading-none">
            {(scores[3] ?? 25000).toLocaleString()}
          </span>
        </div>

        {/* Bottom-Left Info Panel (Round Wind & Honba) */}
        <div
          className="absolute w-[180px] h-[132px] rounded-2xl bg-gradient-to-b from-[#141517] to-[#0e1011] border border-[#d4af6a]/30 p-3.5 flex flex-col justify-between shadow-xl"
          style={{ left: '28px', top: '748px' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold text-[#ecefe9] tracking-wider uppercase">
              {isEn ? 'Round Wind' : '場風'}
            </span>
            <span className="px-2.5 py-0.5 rounded-lg bg-[#020303] border border-[#d4af6a]/20 font-serif font-black text-[#d4af6a] text-[18px]">
              {round.wind}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs text-[#a8b3a8]">
            <span className="font-semibold">{isEn ? 'Honba' : '本場'}</span>
            <span className="font-serif font-bold text-[#f4eee0] text-sm">{round.honba || 0}</span>
          </div>

          <div className="flex items-center justify-between text-xs text-[#a8b3a8]">
            <span className="font-semibold">{isEn ? 'Riichi Pot' : '供託'}</span>
            <span className="font-serif font-bold text-[#e9cf92] text-sm">
              {((round.riichiSticks || 0) * 1000).toLocaleString()} pt
            </span>
          </div>
        </div>

        {/* Bottom-Right Info Panel (Dora Indicators) */}
        <div
          className="absolute w-[170px] h-[98px] rounded-xl bg-gradient-to-b from-[#141517] to-[#0e1011] border border-[#d4af6a]/30 p-2 text-center shadow-xl"
          style={{ left: '1297px', top: '781px' }}
        >
          <div className="text-[13px] font-bold text-[#d9d2c0] tracking-wider">
            {isEn ? 'Dora Indicators' : 'ドラ表示牌'}
          </div>
          <div className="flex justify-center items-center gap-1.5 mt-2">
            {Array.from({ length: 5 }, (_, idx) => {
              const dTile = doraIndicators[idx];
              if (dTile) {
                return (
                  <AtlasTile
                    key={idx}
                    tile={dTile}
                    variant="dora"
                    style={{ width: '28px', height: '38px' }}
                  />
                );
              }
              return (
                <div
                  key={idx}
                  className="w-[28px] h-[38px] rounded bg-gradient-to-b from-[#2e6b50] to-[#1d4936] border border-[#4a2f1d]/40 shadow-inner"
                />
              );
            })}
          </div>
        </div>

        {/* Player's Hand Tiles */}
        <div className="absolute flex items-end select-none" style={{ left: '250px', top: '781px' }}>
          {/* Standing hand tiles (up to 13 tiles) */}
          {standingTiles.map((tile, idx) => {
            const isSelected = selectedTileIndex === idx;
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${idx * 73.2}px`,
                  top: isSelected ? '-14px' : '0px',
                  transition: 'top 120ms ease-out',
                }}
              >
                <AtlasTile
                  tile={tile}
                  variant="hand"
                  selected={isSelected}
                  tileIndex={idx}
                  onClick={() => handleTileClick(idx, tile)}
                />
              </div>
            );
          })}

          {/* Drawn 14th tile (separated by distinct gap) */}
          {drawnTile && (
            <div
              style={{
                position: 'absolute',
                left: `${standingTiles.length * 73.2 + 18}px`,
                top: selectedTileIndex === standingTiles.length ? '-14px' : '0px',
                transition: 'top 120ms ease-out',
              }}
            >
              <AtlasTile
                tile={drawnTile}
                variant="hand"
                selected={selectedTileIndex === standingTiles.length}
                tileIndex={standingTiles.length}
                onClick={() => handleTileClick(standingTiles.length, drawnTile)}
              />
            </div>
          )}
        </div>

        {/* Top-Left: Back to Lobby Button */}
        <button
          type="button"
          onClick={handleBack}
          className="absolute h-[40px] px-5 rounded-full bg-gradient-to-b from-[#1a1c1e] to-[#121415] border border-white/10 shadow-[0_6px_16px_rgba(0,0,0,0.5)] text-[#ddd6c6] hover:text-white hover:border-[#d4af6a]/50 flex items-center gap-2.5 text-[15px] font-semibold tracking-wider transition-all cursor-pointer"
          style={{ left: '18px', top: '22px' }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isEn ? 'Back to lobby' : 'ロビーへ戻る'}</span>
        </button>

        {/* Top-Right: Settings Button */}
        <button
          type="button"
          onClick={() => setShowSettingsModal(true)}
          aria-label="Settings"
          className="absolute w-[40px] h-[40px] rounded-full bg-gradient-to-b from-[#1a1c1e] to-[#121415] border border-white/10 shadow-[0_6px_16px_rgba(0,0,0,0.5)] text-[#ddd6c6] hover:text-white hover:border-[#d4af6a]/50 flex items-center justify-center transition-all cursor-pointer"
          style={{ left: '1610px', top: '22px' }}
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center z-[100] p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#0f1715] border border-[#d4af6a]/40 p-6 shadow-2xl text-[#ecefe9]">
            <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
              <h3 className="text-xl font-bold font-serif text-[#f4eee0] flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#d4af6a]" />
                {isEn ? 'Game Settings' : '対局設定'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Sound Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="font-semibold">{isEn ? 'Sound Effects' : '効果音'}</span>
                <button
                  type="button"
                  onClick={toggleSound}
                  className={`p-2.5 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                    !isMuted
                      ? 'border-[#d4af6a] bg-[#d4af6a]/20 text-[#e9cf92]'
                      : 'border-white/10 bg-white/5 text-[#a8b3a8]'
                  }`}
                >
                  {!isMuted ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                  <span className="text-sm font-bold">{!isMuted ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              {/* Game Speed Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="font-semibold">{isEn ? 'AI Speed' : 'AI打牌速度'}</span>
                <button
                  type="button"
                  onClick={toggleSpeed}
                  className={`p-2.5 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                    speedMode === 'fast'
                      ? 'border-[#d4af6a] bg-[#d4af6a]/20 text-[#e9cf92]'
                      : 'border-white/10 bg-white/5 text-[#a8b3a8]'
                  }`}
                >
                  <Zap className="w-5 h-5" />
                  <span className="text-sm font-bold">
                    {speedMode === 'fast' ? (isEn ? 'Fast' : '高速') : isEn ? 'Normal' : '標準'}
                  </span>
                </button>
              </div>

              {/* Restart Game */}
              <button
                type="button"
                onClick={() => {
                  startNewGame({
                    gameType: selectedLength,
                    turnDelayMs,
                  });
                  setShowSettingsModal(false);
                }}
                className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                <span>{isEn ? 'Restart Match' : '対局を最初からやり直す'}</span>
              </button>

              {/* Return to Lobby */}
              <button
                type="button"
                onClick={() => {
                  setShowSettingsModal(false);
                  handleBack();
                }}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#d4af6a] to-[#e9cf92] text-[#1c1a16] font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isEn ? 'Exit to Lobby' : 'ロビーへ戻る'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Agari / Round End Modal */}
      {(roundResult || finalResult) && (
        <AgariModal
          roundResult={roundResult}
          finalResult={finalResult}
          round={round}
          players={players}
          scores={scores}
          isGameOver={gameStatus === 'game_over'}
          onNextRound={nextRound}
          onRestartGame={() =>
            startNewGame({
              gameType: selectedLength,
              turnDelayMs,
            })
          }
          lang={lang}
        />
      )}
    </div>
  );
};

function chunkDiscards(discards: DiscardTile[], size = 6): DiscardTile[][] {
  const chunks: DiscardTile[][] = [];
  if (!discards || discards.length === 0) return [[]];
  for (let i = 0; i < discards.length; i += size) {
    chunks.push(discards.slice(i, i + size));
  }
  return chunks;
}

export default RiichiGameBoard;
