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
} from 'lucide-react';

const SEAT_WINDS: SeatName[] = ['東', '南', '西', '北'];

export interface RiichiGameBoardProps {
  lang?: 'ja' | 'en';
  difficulty?: 'tutorial' | 'normal' | 'strong';
  gameLength?: 'tonpuu' | 'hanchan';
  characterId?: string;
  onBackToLobby?: () => void;
}

export const RiichiGameBoard: React.FC<RiichiGameBoardProps> = ({
  lang = 'ja',
  difficulty: propDifficulty = 'normal',
  gameLength: propGameLength = 'tonpuu',
  characterId: propCharacterId = 'akari',
  onBackToLobby,
}) => {
  const isEn = lang === 'en';

  // Read query parameters if present in URL
  const [params, setParams] = useState<{
    difficulty: 'tutorial' | 'normal' | 'strong';
    gameLength: 'tonpuu' | 'hanchan';
    characterId: string;
  }>(() => {
    if (typeof window !== 'undefined') {
      const search = new URLSearchParams(window.location.search);
      const diff = search.get('difficulty') as any;
      const len = search.get('length') as any;
      const char = search.get('char');
      return {
        difficulty: diff === 'tutorial' || diff === 'strong' ? diff : propDifficulty,
        gameLength: len === 'hanchan' ? 'hanchan' : propGameLength,
        characterId: char || propCharacterId,
      };
    }
    return {
      difficulty: propDifficulty,
      gameLength: propGameLength,
      characterId: propCharacterId,
    };
  });

  const { difficulty, gameLength, characterId } = params;

  // Responsive scale to fit 1672 x 941 virtual table coordinate system
  const [scale, setScale] = useState<number>(1);
  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? soundManager.isMuted() : false;
  });
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [isRiichiMode, setIsRiichiMode] = useState<boolean>(false);

  // Setup characters: Player (seat 0) + 3 opponents (seats 1, 2, 3)
  const playerChar = useMemo(() => getCharacter(characterId), [characterId]);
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
  const turnDelayMs = difficulty === 'tutorial' ? 1200 : difficulty === 'strong' ? 500 : 800;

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
    gameType: gameLength,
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

  // Start new match on mount if idle
  useEffect(() => {
    if (gameStatus === 'idle') {
      startNewGame();
    }
  }, []);

  // Play deal sound when game starts
  useEffect(() => {
    if (gameStatus === 'playing') {
      soundManager.playTileDiscard();
    }
  }, [gameStatus, round.roundNumber]);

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

  const handleBack = () => {
    if (onBackToLobby) {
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
          {/* Top Wind Chip */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '86.5px', top: '8px' }}
          >
            西
            {activeTurn === 2 && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] rm-beacon-active" />
            )}
          </div>

          {/* Left Wind Chip */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '10px', top: '72px' }}
          >
            北
            {activeTurn === 3 && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] rm-beacon-active" />
            )}
          </div>

          {/* Right Wind Chip */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '163px', top: '72px' }}
          >
            南
            {activeTurn === 1 && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] rm-beacon-active" />
            )}
          </div>

          {/* Bottom Wind Chip */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '86.5px', top: '138px' }}
          >
            東
            {activeTurn === 0 && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] rm-beacon-active" />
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
            <div className="text-[22px] font-bold text-[#f4eee0] leading-none">
              {remainingTiles}
            </div>
            <div className="text-[10px] text-[#8e887a] tracking-wider uppercase mt-0.5">
              {isEn ? 'Tiles left' : '残り枚数'}
            </div>
          </div>
        </div>

        {/* Turn Pill (above player hand) */}
        <div
          className="absolute h-[35px] px-6 rounded-full bg-gradient-to-b from-[#141517] to-[#0e1011] border border-[#d4af6a]/30 shadow-lg flex items-center justify-center gap-2 select-none"
          style={{ left: '734px', top: '710px', minWidth: '201px' }}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] rm-beacon-active" />
          <span className="font-serif text-[16px] text-[#d4af6a] font-bold tracking-widest whitespace-nowrap drop-shadow">
            {isEn ? `${activeTurnWind} to play` : `${activeTurnWind}の手番`}
          </span>
        </div>

        {/* 4 Discard Rivers (Kawa - 河) */}
        {/* Seat 0: You (Bottom River) */}
        <div
          className="absolute flex flex-col gap-1.5"
          style={{ left: '655px', top: '546px' }}
        >
          {chunkDiscards(discards[0] || []).map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1">
              {row.map((dt, cIdx) => (
                <AtlasTile
                  key={cIdx}
                  tile={dt.tile}
                  variant="discard"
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
          style={{ left: '960px', top: '350px' }}
        >
          {chunkDiscards(discards[1] || []).map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1">
              {row.map((dt, cIdx) => (
                <AtlasTile
                  key={cIdx}
                  tile={dt.tile}
                  variant="discard"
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
          style={{ left: '655px', top: '168px' }}
        >
          {chunkDiscards(discards[2] || []).map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1">
              {row.map((dt, cIdx) => (
                <AtlasTile
                  key={cIdx}
                  tile={dt.tile}
                  variant="discard"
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
          style={{ left: '495px', top: '350px' }}
        >
          {chunkDiscards(discards[3] || []).map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1">
              {row.map((dt, cIdx) => (
                <AtlasTile
                  key={cIdx}
                  tile={dt.tile}
                  variant="discard"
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
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a] rm-seat-turn-active'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '1475px', top: '619px', zIndex: 50 }}
        >
          {/* Seat wind badge on corner */}
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {SEAT_WINDS[0]}
              {round.dealerSeat === 0 && (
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

        {/* Right: Shimocha (Seat 1) */}
        <div
          className={`absolute flex flex-col items-center gap-1.5 p-3 rounded-2xl w-[152px] bg-gradient-to-b from-[#111415]/95 to-[#0a0c0d]/95 border transition-all duration-200 ${
            activeTurn === 1
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a] rm-seat-turn-active'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '1475px', top: '214px', zIndex: 50 }}
        >
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {SEAT_WINDS[1]}
              {round.dealerSeat === 1 && (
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
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a] rm-seat-turn-active'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '43px', top: '134px', zIndex: 50 }}
        >
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {SEAT_WINDS[2]}
              {round.dealerSeat === 2 && (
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
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a] rm-seat-turn-active'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '43px', top: '364px', zIndex: 50 }}
        >
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {SEAT_WINDS[3]}
              {round.dealerSeat === 3 && (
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
          <div className="flex justify-center items-center gap-1.5 mt-1.5">
            {Array.from({ length: 5 }, (_, idx) => {
              const dTile = doraIndicators[idx];
              if (dTile) {
                return (
                  <AtlasTile
                    key={idx}
                    tile={dTile}
                    variant="discard"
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
          {/* Standing hand tiles (13 tiles) */}
          {myHand.tiles.map((tile, idx) => {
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
                  onClick={() => handleTileClick(idx, tile)}
                />
              </div>
            );
          })}

          {/* Drawn 14th tile (separated by distinct gap) */}
          {myHand.drawnTile && (
            <div
              style={{
                position: 'absolute',
                left: `${13 * 73.2 + 20}px`,
                top: selectedTileIndex === 13 ? '-14px' : '0px',
                transition: 'top 120ms ease-out',
              }}
            >
              <AtlasTile
                tile={myHand.drawnTile}
                variant="hand"
                selected={selectedTileIndex === 13}
                onClick={() => handleTileClick(13, myHand.drawnTile!)}
              />
            </div>
          )}
        </div>

        {/* Interactive Action Bar (Chi, Pon, Kan, Riichi, Tsumo, Ron, Pass) */}
        {gameStatus === 'playing' && (
          <div
            className="absolute flex items-center gap-3 z-50 pointer-events-auto"
            style={{ left: '700px', top: '655px' }}
          >
            {/* Riichi Action */}
            {availableActions.riichi && !isRiichiMode && (
              <button
                type="button"
                onClick={() => {
                  setIsRiichiMode(true);
                  soundManager.playRiichi();
                }}
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#d4af6a] to-[#e9cf92] text-[#1c1a16] font-black font-serif text-[18px] tracking-widest shadow-xl hover:scale-105 active:scale-95 transition-all rm-btn-gold cursor-pointer"
              >
                {isEn ? 'Riichi' : '立直'}
              </button>
            )}

            {/* Chi Action */}
            {availableActions.chi && availableActions.chi.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  callChi(availableActions.chi![0]);
                  soundManager.playCall();
                }}
                className="px-5 py-2 rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-black font-serif text-[17px] tracking-wider shadow-lg hover:scale-105 transition-all cursor-pointer"
              >
                {isEn ? 'Chi' : 'チー'}
              </button>
            )}

            {/* Pon Action */}
            {availableActions.peng && availableActions.peng.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  callPeng(availableActions.peng![0]);
                  soundManager.playCall();
                }}
                className="px-5 py-2 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-black font-serif text-[17px] tracking-wider shadow-lg hover:scale-105 transition-all cursor-pointer"
              >
                {isEn ? 'Pon' : 'ポン'}
              </button>
            )}

            {/* Kan Action */}
            {availableActions.gang && availableActions.gang.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  callGang(availableActions.gang![0]);
                  soundManager.playCall();
                }}
                className="px-5 py-2 rounded-full bg-gradient-to-r from-indigo-600 to-purple-500 text-white font-black font-serif text-[17px] tracking-wider shadow-lg hover:scale-105 transition-all cursor-pointer"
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
                className="px-7 py-3 rounded-full bg-gradient-to-r from-[#e04030] to-[#ff6050] text-white font-black font-serif text-[20px] tracking-widest shadow-2xl hover:scale-110 transition-all rm-btn-win cursor-pointer"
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
                className="px-7 py-3 rounded-full bg-gradient-to-r from-[#e04030] to-[#ff6050] text-white font-black font-serif text-[20px] tracking-widest shadow-2xl hover:scale-110 transition-all rm-btn-win cursor-pointer"
              >
                {isEn ? 'Ron' : 'ロン'}
              </button>
            )}

            {/* Pass Action */}
            {(availableActions.chi || availableActions.peng || availableActions.gang || availableActions.ron) && (
              <button
                type="button"
                onClick={passAction}
                className="px-4 py-2 rounded-full bg-black/60 border border-white/20 text-[#a8b3a8] hover:text-white text-sm font-semibold hover:bg-black/80 transition-all cursor-pointer"
              >
                {isEn ? 'Pass' : 'パス'}
              </button>
            )}
          </div>
        )}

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
          style={{ right: '18px', top: '22px' }}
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
                className="p-1 rounded-lg text-slate-400 hover:text-white"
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
                  className={`p-2.5 rounded-xl border flex items-center gap-2 transition-all ${
                    !isMuted
                      ? 'border-[#d4af6a] bg-[#d4af6a]/20 text-[#e9cf92]'
                      : 'border-white/10 bg-white/5 text-[#a8b3a8]'
                  }`}
                >
                  {!isMuted ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                  <span className="text-sm font-bold">{!isMuted ? (isEn ? 'ON' : 'ON') : 'OFF'}</span>
                </button>
              </div>

              {/* Game Speed Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="font-semibold">{isEn ? 'AI Speed' : 'AI打牌速度'}</span>
                <button
                  type="button"
                  onClick={toggleSpeed}
                  className={`p-2.5 rounded-xl border flex items-center gap-2 transition-all ${
                    speedMode === 'fast'
                      ? 'border-[#d4af6a] bg-[#d4af6a]/20 text-[#e9cf92]'
                      : 'border-white/10 bg-white/5 text-[#a8b3a8]'
                  }`}
                >
                  <Zap className="w-5 h-5" />
                  <span className="text-sm font-bold">{speedMode === 'fast' ? (isEn ? 'Fast' : '高速') : (isEn ? 'Normal' : '標準')}</span>
                </button>
              </div>

              {/* Restart Game */}
              <button
                type="button"
                onClick={() => {
                  startNewGame();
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
                onClick={handleBack}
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
      {roundResult && (
        <AgariModal
          result={roundResult}
          onNextRound={nextRound}
          onNewGame={() => startNewGame()}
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
