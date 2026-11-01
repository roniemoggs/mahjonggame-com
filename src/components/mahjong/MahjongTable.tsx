import React, { useState, useEffect, useRef } from 'react';
import { useMahjongGame } from '../../hooks/useMahjongGame';
import {
  MahjongTile,
  StandingTileHorizontal,
  StandingTileVertical,
} from './MahjongTile';
import { MahjongActionBar } from './MahjongActionBar';
import { AgariModal } from './AgariModal';
import { OnlineLobbyModal } from './OnlineLobbyModal';
import { BeginnerGuideModal } from '../guide/BeginnerGuideModal';
import { soundManager } from '../../lib/mahjong/sound';
import { CPU_PROFILES } from '../../lib/mahjong/cpuPlayer';
import type {
  DiscardTile,
  Meld,
  RoundResult,
  SeatName,
  MahjongGameState,
  PlayerInfo,
} from '../../lib/mahjong/types';
import type { PeerMultiplayerSession } from '../../lib/mahjong/peerMultiplayer';
import {
  MahjongLanguageContext,
  formatSeatName,
  formatRoundDisplayName,
  formatPlayerDisplayName,
  formatCpuLevel,
  formatCpuTitle,
  type MahjongLang,
} from '../../lib/mahjong/i18n';
import {
  Trophy,
  Play,
  Pause,
  RotateCw,
  Flame,
  Zap,
  Volume2,
  VolumeX,
  User,
  Clock,
  Sparkles,
  Layers,
  Users,
  Globe,
  LogOut,
  BookOpen,
  Settings,
  X,
  Bot,
  ChevronDown,
} from 'lucide-react';

const SEAT_NAMES: SeatName[] = ['東', '南', '西', '北'];

interface MahjongTableProps {
  lang?: MahjongLang;
}

/**
 * 6 tiles per row for Japanese Mahjong discard pond (河 - Kawa)
 */
function chunkDiscards(discards: DiscardTile[], size = 6): DiscardTile[][] {
  const chunks: DiscardTile[][] = [];
  if (!discards || discards.length === 0) return [[]];
  for (let i = 0; i < discards.length; i += size) {
    chunks.push(discards.slice(i, i + size));
  }
  return chunks;
}

export const MahjongTable: React.FC<MahjongTableProps> = ({ lang: propLang = 'ja' }) => {
  const isEn = propLang === 'en';
  const [showIndices, setShowIndices] = useState<boolean>(isEn);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [showLobbyView, setShowLobbyView] = useState<boolean>(false);

  const {
    round: localRound,
    scores: localScores,
    myHand: localMyHand,
    doraIndicators: localDora,
    discards: localDiscards,
    melds: localMelds,
    remainingTiles: localRemainingTiles,
    activeTurn: localActiveTurn,
    availableActions: localAvailableActions,
    players: localPlayers,
    gameStatus: localGameStatus,
    isPaused,
    speedMode,
    roundResult: localRoundResult,
    finalResult: localFinalResult,
    lastDiscard: localLastDiscard,
    discard: localDiscard,
    declareRiichi: localDeclareRiichi,
    declareTsumo: localDeclareTsumo,
    declareRon: localDeclareRon,
    callChi: localCallChi,
    callPeng: localCallPeng,
    callGang: localCallGang,
    passAction: localPassAction,
    declareKyuushuu: localDeclareKyuushuu,
    startNewGame,
    nextRound: localNextRound,
    togglePause,
    setSpeedMode,
  } = useMahjongGame();

  // Online Multiplayer State
  const [onlineSession, setOnlineSession] = useState<PeerMultiplayerSession | null>(null);
  const [isOnlineLobbyOpen, setIsOnlineLobbyOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return !!new URLSearchParams(window.location.search).get('room');
    }
    return false;
  });
  const [multiplayerState, setMultiplayerState] = useState<MahjongGameState | null>(null);

  useEffect(() => {
    if (!onlineSession) {
      setMultiplayerState(null);
      return;
    }
    const unsub = onlineSession.onStateChange((st) => {
      setMultiplayerState({ ...st });
    });
    return () => unsub();
  }, [onlineSession]);

  const isMultiplayer = !!onlineSession;

  // Table Mode State: 'ai' | 'friend' | 'practice' | 'learn'
  type TableMode = 'ai' | 'friend' | 'practice' | 'learn';
  const [activeMode, setActiveMode] = useState<TableMode>(() => {
    if (typeof window !== 'undefined') {
      if (new URLSearchParams(window.location.search).get('room')) {
        return 'friend';
      }
    }
    return 'ai';
  });

  const [selectedGameType, setSelectedGameType] = useState<'tonpuu' | 'hanchan'>('tonpuu');

  useEffect(() => {
    if (onlineSession) {
      setActiveMode('friend');
    }
  }, [onlineSession]);

  const round = isMultiplayer && multiplayerState ? multiplayerState.round : localRound;
  const scores = isMultiplayer && multiplayerState ? multiplayerState.scores : localScores;
  const myHand = isMultiplayer && multiplayerState ? multiplayerState.myHand : localMyHand;
  const doraIndicators = isMultiplayer && multiplayerState ? multiplayerState.doraIndicators : localDora;
  const discards = isMultiplayer && multiplayerState ? multiplayerState.discards : localDiscards;
  const melds = isMultiplayer && multiplayerState ? multiplayerState.melds : localMelds;
  const remainingTiles = isMultiplayer && multiplayerState ? multiplayerState.remainingTiles : localRemainingTiles;
  const activeTurn = isMultiplayer && multiplayerState ? multiplayerState.activeTurn : localActiveTurn;
  const availableActions = isMultiplayer && multiplayerState ? multiplayerState.availableActions : localAvailableActions;
  const players = isMultiplayer && multiplayerState ? multiplayerState.players : localPlayers;
  const gameStatus = isMultiplayer && multiplayerState ? multiplayerState.gameStatus : localGameStatus;
  const roundResult = isMultiplayer && multiplayerState ? multiplayerState.roundResult : localRoundResult;
  const finalResult = isMultiplayer && multiplayerState ? multiplayerState.finalResult : localFinalResult;
  const lastDiscard = isMultiplayer && multiplayerState ? multiplayerState.lastDiscard : localLastDiscard;

  const [selectedTile, setSelectedTile] = useState<string | null>(null);
  const [isRiichiMode, setIsRiichiMode] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => soundManager.isMuted());
  const [riichiBanner, setRiichiBanner] = useState<string | null>(null);

  const hasCallPrompt =
    availableActions.pass ||
    availableActions.ron ||
    availableActions.chi.length > 0 ||
    availableActions.peng.length > 0 ||
    availableActions.gang.some((g) => g.type === 'minkan');

  // Preview / Inspection states for evaluation modal
  const [previewResult, setPreviewResult] = useState<RoundResult | null>(null);
  const [isPreviewGameOver, setIsPreviewGameOver] = useState<boolean>(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState<boolean>(false);

  const showDemoRon = () => {
    setPreviewResult({
      type: 'hule',
      name: isEn ? 'Ron Win (Haneman)' : 'ロン和了',
      winnerSeat: 0,
      winnerName: isEn ? 'You' : 'あなた',
      loserSeat: 1,
      loserName: isEn ? 'Chiyo' : 'ちよ',
      han: 7,
      fu: 40,
      points: 18000,
      initialScores: [25000, 25000, 25000, 25000],
      deltaScores: [18000, -18000, 0, 0],
      doraIndicators: ['1s', '4p'],
      uraDoraIndicators: ['6s'],
      winTile: '9s',
      winType: 'ron',
      yaku: [
        { name: '立直', han: 1 },
        { name: '断幺九', han: 1 },
        { name: '平和', han: 1 },
        { name: 'ドラ', han: 2 },
        { name: '赤ドラ', han: 1 },
        { name: '裏ドラ', han: 1 },
      ],
      winningHand: {
        seat: 0,
        playerName: isEn ? 'You' : 'あなた',
        isDealer: true,
        isRiichi: true,
        concealedTiles: ['2m', '3m', '4m', '5p', '0p', '6p', '7p', '2s', '3s', '4s', '7s', '8s'],
        winTile: '9s',
        winType: 'ron',
        melds: [],
        doraIndicators: ['1s', '4p'],
        uraDoraIndicators: ['6s'],
      },
    });
    setIsPreviewGameOver(false);
    setShowSettingsMenu(false);
  };

  const showDemoTsumo = () => {
    setPreviewResult({
      type: 'hule',
      name: isEn ? 'Tsumo Win (Mangan)' : 'ツモ和了',
      winnerSeat: 0,
      winnerName: isEn ? 'You' : 'あなた',
      han: 5,
      fu: 40,
      points: 8000,
      initialScores: [25000, 25000, 25000, 25000],
      deltaScores: [8000, -2000, -4000, -2000],
      doraIndicators: ['5m'],
      uraDoraIndicators: ['3p'],
      winTile: '0s',
      winType: 'tsumo',
      yaku: [
        { name: '門前清自摸和', han: 1 },
        { name: '断幺九', han: 1 },
        { name: '一盃口', han: 1 },
        { name: 'ドラ', han: 1 },
        { name: '赤ドラ', han: 1 },
      ],
      winningHand: {
        seat: 0,
        playerName: isEn ? 'You' : 'あなた',
        isDealer: false,
        isRiichi: false,
        concealedTiles: ['2m', '2m', '3m', '3m', '4m', '4m', '6p', '7p', '8p', '2s', '3s', '4s'],
        winTile: '0s',
        winType: 'tsumo',
        melds: [],
        doraIndicators: ['5m'],
      },
    });
    setIsPreviewGameOver(false);
    setShowSettingsMenu(false);
  };

  const showDemoRyukyoku = () => {
    setPreviewResult({
      type: 'pingju',
      name: isEn ? 'Exhaustive Draw (Ryukyoku)' : '荒牌平局 (流局)',
      initialScores: [25000, 25000, 25000, 25000],
      deltaScores: [3000, -1000, -1000, -1000],
      doraIndicators: ['1m'],
      revealedHands: [
        {
          seat: 0,
          playerName: isEn ? 'You' : 'あなた',
          tiles: ['1m', '2m', '3m', '4p', '5p', '6p', '7s', '8s', '9s', '1z', '1z', '1z', '2z'],
          melds: [],
          isTenpai: true,
          waits: ['2z'],
        },
        {
          seat: 1,
          playerName: isEn ? 'Chiyo' : 'ちよ',
          tiles: ['1m', '4m', '7m', '2p', '5p', '8p', '3s', '6s', '9s', '1z', '3z', '5z', '7z'],
          melds: [],
          isTenpai: false,
        },
        {
          seat: 2,
          playerName: isEn ? 'Sakura' : 'さくら',
          tiles: ['2m', '5m', '8m', '3p', '6p', '9p', '1s', '4s', '7s', '2z', '4z', '6z', '7z'],
          melds: [],
          isTenpai: false,
        },
        {
          seat: 3,
          playerName: isEn ? 'Jin' : 'じん',
          tiles: ['3m', '6m', '9m', '1p', '4p', '7p', '2s', '5s', '8s', '1z', '2z', '3z', '4z'],
          melds: [],
          isTenpai: false,
        },
      ],
    });
    setIsPreviewGameOver(false);
    setShowSettingsMenu(false);
  };

  const showDemoGameOver = () => {
    setIsPreviewGameOver(true);
    setPreviewResult(null);
    setShowSettingsMenu(false);
  };

  // Track previous Riichi state to trigger dramatic banner & sound
  const prevRiichiState = useRef<boolean[]>([false, false, false, false]);

  useEffect(() => {
    players.forEach((p, idx) => {
      if (p.isRiichi && !prevRiichiState.current[idx]) {
        soundManager.playRiichi();
        const announcerName =
          idx === 0
            ? isEn
              ? 'You'
              : 'あなた'
            : isEn
            ? formatPlayerDisplayName(p.name, 'en')
            : p.name;
        setRiichiBanner(
          isEn
            ? `${announcerName} declared Riichi!`
            : `${announcerName} が立直（リーチ）を宣言！`
        );
        const timer = setTimeout(() => setRiichiBanner(null), 3000);
        return () => clearTimeout(timer);
      }
    });
    prevRiichiState.current = players.map((p) => p.isRiichi);
  }, [players, isEn]);

  // Seat 0: Human (Bottom), 1: Shimocha (Right), 2: Toimen (Top), 3: Kamicha (Left)
  const humanPlayer = players[0] || {
    id: 0,
    name: isEn ? 'You' : 'あなた',
    shortName: isEn ? 'You' : 'あなた',
    image: '/avatars/you.png',
    score: 25000,
    isDealer: false,
    isRiichi: false,
    seat: '南',
    handCount: 13,
  };
  const shimocha = players[1] || {
    id: 1,
    name: CPU_PROFILES[1].name,
    shortName: CPU_PROFILES[1].shortName,
    image: '/avatars/chiyo.png',
    score: 25000,
    isDealer: false,
    isRiichi: false,
    seat: '西',
    handCount: 13,
  };
  const toimen = players[2] || {
    id: 2,
    name: CPU_PROFILES[2].name,
    shortName: CPU_PROFILES[2].shortName,
    image: '/avatars/sakura.png',
    score: 25000,
    isDealer: false,
    isRiichi: false,
    seat: '北',
    handCount: 13,
  };
  const kamicha = players[3] || {
    id: 3,
    name: CPU_PROFILES[3].name,
    shortName: CPU_PROFILES[3].shortName,
    image: '/avatars/jin.png',
    score: 25000,
    isDealer: true,
    isRiichi: false,
    seat: '東',
    handCount: 13,
  };

  const handleToggleMute = () => {
    const nextMuted = soundManager.toggleMute();
    setIsMuted(nextMuted);
  };

  const handleExecuteDiscard = (tile: string) => {
    if (gameStatus !== 'playing') return;
    if (!availableActions.canDiscard) return;

    if (isRiichiMode) {
      if (availableActions.riichi.discardTiles.includes(tile)) {
        soundManager.playRiichi();
        if (onlineSession) {
          onlineSession.declareRiichi(tile);
        } else {
          localDeclareRiichi(tile);
        }
        setIsRiichiMode(false);
        setSelectedTile(null);
      }
      return;
    }

    soundManager.playTileDiscard();
    if (onlineSession) {
      onlineSession.discard(tile);
    } else {
      localDiscard(tile);
    }
    setSelectedTile(null);
  };

  const handleTileClick = (tile: string) => {
    if (gameStatus !== 'playing') return;
    if (!availableActions.canDiscard) return;

    if (isRiichiMode) {
      handleExecuteDiscard(tile);
      return;
    }

    if (selectedTile === tile) {
      handleExecuteDiscard(tile);
    } else {
      soundManager.playTileClick();
      setSelectedTile(tile);
    }
  };

  const handleDragStart = (e: React.DragEvent, tile: string) => {
    if (gameStatus !== 'playing' || !availableActions.canDiscard) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', tile);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedTile = e.dataTransfer.getData('text/plain');
    if (droppedTile) {
      handleExecuteDiscard(droppedTile);
    }
  };

  // Discard Pond Player Metadata Helper
  const getPondPlayerMeta = (seatIndex: number) => {
    switch (seatIndex) {
      case 0:
        return {
          player: humanPlayer,
          name: isEn ? 'You' : 'あなた',
          icon: '👤',
          isTurn: hasCallPrompt || (!hasCallPrompt && (activeTurn === 0 || availableActions.canDiscard)),
        };
      case 1:
        return {
          player: shimocha,
          name: isEn ? 'Chiyo' : 'ちよ',
          icon: '👧',
          isTurn: !hasCallPrompt && activeTurn === 1,
        };
      case 2:
        return {
          player: toimen,
          name: isEn ? 'Sakura' : 'さくら',
          icon: '🌸',
          isTurn: !hasCallPrompt && activeTurn === 2,
        };
      case 3:
        return {
          player: kamicha,
          name: isEn ? 'Jin' : 'じん',
          icon: '⚡',
          isTurn: !hasCallPrompt && activeTurn === 3,
        };
      default:
        return {
          player: humanPlayer,
          name: '',
          icon: '',
          isTurn: false,
        };
    }
  };

  // Discard Pond: Horizontal (Top / Bottom) - 6 tiles per row
  const renderHorizontalDiscardPond = (seatIndex: number, isTop: boolean) => {
    const pondTiles = discards[seatIndex] || [];
    const rows = chunkDiscards(pondTiles, 6);
    const meta = getPondPlayerMeta(seatIndex);

    const riverBadge = (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold border transition-all select-none shadow-sm ${
          meta.isTurn
            ? 'bg-red-950/90 border-red-500/70 text-red-200 ring-1 ring-red-400 shadow-[0_0_10px_rgba(239,68,68,0.5)]'
            : 'bg-[#0c0e14]/90 border-white/10 text-slate-300'
        }`}
        title={`${meta.name} (${meta.player.seat}) - ${pondTiles.length} ${isEn ? 'discards' : '枚打牌'}`}
      >
        <span>{meta.icon}</span>
        <span>{meta.name}</span>
        <span className="font-serif px-1 rounded bg-white/15 text-[9px] text-amber-300 font-black">
          {meta.player.seat}
        </span>
        {meta.isTurn && (
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-ping ml-0.5" />
        )}
      </div>
    );

    return (
      <div
        className="flex flex-col items-center justify-center gap-1"
        data-seat={seatIndex}
      >
        {isTop && riverBadge}

        <div
          className={`flex ${isTop ? 'flex-col-reverse' : 'flex-col'} items-center justify-center gap-[2px] p-1 rounded-xl bg-black/25 border transition-all ${
            meta.isTurn
              ? 'border-amber-400/40 shadow-[0_0_12px_rgba(245,158,11,0.15)] ring-1 ring-amber-400/20'
              : 'border-transparent'
          }`}
        >
          {rows.map((row, rIdx) => (
            <div key={rIdx} className="flex items-center justify-center gap-[2px]">
              {row.map((d, cIdx) => {
                const globalIdx = rIdx * 6 + cIdx;
                const isLatest =
                  lastDiscard?.seat === seatIndex && globalIdx === pondTiles.length - 1;
                const tileTooltip = `${d.tile}${d.isRiichi ? ' [Riichi]' : ''} · ${meta.name} (${meta.player.seat})`;

                return (
                  <div key={globalIdx} className="relative" title={tileTooltip}>
                    <MahjongTile
                      tile={d.tile}
                      size="sm"
                      isSideways={d.isRiichi}
                      className={`
                        ${d.isCalled ? 'opacity-30 grayscale filter' : ''}
                        ${
                          d.isRiichi
                            ? 'ring-2 ring-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.9)] rounded-[3px] z-10'
                            : ''
                        }
                        ${isLatest ? 'ring-2 ring-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)] brightness-110 rounded-[3px] z-20' : ''}
                      `}
                    />
                    {isLatest && (
                      <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400 animate-ping pointer-events-none" />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {!isTop && riverBadge}
      </div>
    );
  };

  // Discard Pond: Vertical (Left / Right) - 6 tiles per column
  const renderVerticalDiscardPond = (seatIndex: number, isLeft: boolean) => {
    const pondTiles = discards[seatIndex] || [];
    const cols = chunkDiscards(pondTiles, 6);
    const meta = getPondPlayerMeta(seatIndex);

    const riverBadge = (
      <div
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold border transition-all select-none shadow-sm mb-1 ${
          meta.isTurn
            ? 'bg-red-950/90 border-red-500/70 text-red-200 ring-1 ring-red-400 shadow-[0_0_10px_rgba(239,68,68,0.5)]'
            : 'bg-[#0c0e14]/90 border-white/10 text-slate-300'
        }`}
        title={`${meta.name} (${meta.player.seat}) - ${pondTiles.length} ${isEn ? 'discards' : '枚打牌'}`}
      >
        <span>{meta.icon}</span>
        <span>{meta.name}</span>
        <span className="font-serif px-1 rounded bg-white/15 text-[9px] text-amber-300 font-black">
          {meta.player.seat}
        </span>
        {meta.isTurn && (
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-ping ml-0.5" />
        )}
      </div>
    );

    return (
      <div
        className="flex flex-col items-center justify-center"
        data-seat={seatIndex}
      >
        {riverBadge}

        <div
          className={`flex ${isLeft ? 'flex-row-reverse' : 'flex-row'} items-center justify-center gap-[2px] p-1 rounded-xl bg-black/25 border transition-all ${
            meta.isTurn
              ? 'border-amber-400/40 shadow-[0_0_12px_rgba(245,158,11,0.15)] ring-1 ring-amber-400/20'
              : 'border-transparent'
          }`}
        >
          {cols.map((col, cIdx) => (
            <div key={cIdx} className="flex flex-col items-center justify-center gap-[2px]">
              {col.map((d, rIdx) => {
                const globalIdx = cIdx * 6 + rIdx;
                const isLatest =
                  lastDiscard?.seat === seatIndex && globalIdx === pondTiles.length - 1;
                const tileTooltip = `${d.tile}${d.isRiichi ? ' [Riichi]' : ''} · ${meta.name} (${meta.player.seat})`;

                return (
                  <div key={globalIdx} className="relative" title={tileTooltip}>
                    <MahjongTile
                      tile={d.tile}
                      size="sm"
                      isSideways={d.isRiichi}
                      className={`
                        ${d.isCalled ? 'opacity-30 grayscale filter' : ''}
                        ${
                          d.isRiichi
                            ? 'ring-2 ring-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.9)] rounded-[3px] z-10'
                            : ''
                        }
                        ${isLatest ? 'ring-2 ring-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)] brightness-110 rounded-[3px] z-20' : ''}
                      `}
                    />
                    {isLatest && (
                      <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400 animate-ping pointer-events-none" />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Mini seat badge for Center Compass (with player name & turn glow)
  const renderCompassSeatBadge = (
    seat: SeatName,
    playerIndex: number,
    playerName: string,
    position: 'top' | 'bottom' | 'left' | 'right'
  ) => {
    const isCurrentTurn =
      playerIndex === 0
        ? hasCallPrompt || (!hasCallPrompt && (activeTurn === 0 || availableActions.canDiscard))
        : !hasCallPrompt && activeTurn === playerIndex;

    const shortDisplayName = playerName.length > 5 ? playerName.slice(0, 4) + '…' : playerName;

    return (
      <div
        className={`relative flex items-center justify-center ${
          position === 'top' || position === 'bottom' ? 'flex-col gap-0.5' : 'flex-row gap-1'
        }`}
        title={`${formatSeatName(seat, propLang)}: ${playerName}`}
      >
        {position === 'left' && (
          <span
            className={`text-[8px] sm:text-[9px] font-bold tracking-tight select-none transition-colors ${
              isCurrentTurn ? 'text-amber-300 font-black' : 'text-slate-400'
            }`}
          >
            {shortDisplayName}
          </span>
        )}
        {position === 'top' && (
          <span
            className={`text-[8px] sm:text-[9px] font-bold tracking-tight select-none transition-colors ${
              isCurrentTurn ? 'text-amber-300 font-black' : 'text-slate-400'
            }`}
          >
            {shortDisplayName}
          </span>
        )}

        <div className="relative flex items-center justify-center">
          {/* Glow indicator dot when it's this seat's turn */}
          {isCurrentTurn && (
            <span className="absolute -inset-1 rounded-md bg-red-500/40 animate-ping pointer-events-none" />
          )}
          <div
            className={`w-5 h-5 sm:w-6 sm:h-6 rounded-[4px] shadow-sm flex items-center justify-center font-black text-xs transition-all ${
              isCurrentTurn
                ? 'bg-red-600 text-white shadow-[0_0_8px_rgba(239,68,68,0.85)] ring-1 ring-red-400 scale-105'
                : 'bg-white text-slate-900 border border-slate-300'
            }`}
          >
            {seat}
          </div>
        </div>

        {position === 'bottom' && (
          <span
            className={`text-[8px] sm:text-[9px] font-bold tracking-tight select-none transition-colors ${
              isCurrentTurn ? 'text-amber-300 font-black' : 'text-slate-400'
            }`}
          >
            {shortDisplayName}
          </span>
        )}
        {position === 'right' && (
          <span
            className={`text-[8px] sm:text-[9px] font-bold tracking-tight select-none transition-colors ${
              isCurrentTurn ? 'text-amber-300 font-black' : 'text-slate-400'
            }`}
          >
            {shortDisplayName}
          </span>
        )}
      </div>
    );
  };

  // Render open melds neatly grouped
  const renderOpenMelds = (meldList: Meld[], size: 'sm' | 'md' = 'sm') => {
    if (!meldList || meldList.length === 0) return null;
    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        {meldList.map((m, mIdx) => (
          <div
            key={mIdx}
            className="flex items-center gap-0.5 bg-black/50 border border-white/15 px-1 py-0.5 rounded-lg shadow-inner"
          >
            {m.tiles.map((t, tIdx) => {
              const isCalledTile =
                t === m.calledTile &&
                ((m.direction === 'kamicha' && tIdx === 0) ||
                  (m.direction === 'toimen' && tIdx === 1) ||
                  (m.direction === 'shimocha' && tIdx === m.tiles.length - 1));

              return (
                <MahjongTile
                  key={tIdx}
                  tile={t}
                  size={size}
                  isSideways={isCalledTile}
                />
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  /**
   * Reusable Glassmorphism Player Character Card
   * Matching Reference: Top-left seat badge with red dealer dot, anime portrait, name, score
   */
  const renderPlayerCard = (
    player: PlayerInfo,
    defaultImage: string,
    defaultNameEn: string,
    defaultNameJa: string,
    playerIndex: number
  ) => {
    const isCurrentTurn =
      playerIndex === 0
        ? hasCallPrompt || (!hasCallPrompt && (activeTurn === 0 || availableActions.canDiscard))
        : !hasCallPrompt && activeTurn === playerIndex;

    const displayName = isEn
      ? formatPlayerDisplayName(player.name, 'en') || defaultNameEn
      : formatPlayerDisplayName(player.name, 'ja') || defaultNameJa;

    const avatarSrc = player.image || defaultImage;

    // Relative seat role label
    const seatRoleLabel =
      playerIndex === 0
        ? isEn ? 'You' : '自家'
        : playerIndex === 1
        ? isEn ? 'Right' : '下家'
        : playerIndex === 2
        ? isEn ? 'Across' : '対面'
        : isEn ? 'Left' : '上家';

    return (
      <div
        className={`relative w-[80px] sm:w-[92px] p-1.5 sm:p-2 rounded-2xl bg-[#0c0e14]/90 border border-white/10 shadow-2xl backdrop-blur-md flex flex-col items-center select-none transition-all duration-200 ${
          isCurrentTurn
            ? 'ring-2 ring-emerald-400/80 shadow-[0_0_15px_rgba(52,211,153,0.3)]'
            : player.isRiichi
            ? 'ring-2 ring-amber-400/80 shadow-[0_0_15px_rgba(251,191,36,0.3)]'
            : 'hover:border-white/20'
        }`}
      >
        {/* Seat Badge (Top-Left of Card) */}
        <div
          className={`absolute -top-1.5 -left-1.5 min-w-[20px] h-[20px] px-1 rounded-md flex items-center justify-center font-black text-[11px] shadow-md z-30 ${
            player.isDealer
              ? 'bg-red-600 text-white shadow-[0_0_8px_rgba(220,38,38,0.7)]'
              : 'bg-white text-slate-900 border border-slate-300'
          }`}
          title={player.isDealer ? (isEn ? 'Dealer' : '親') : ''}
        >
          {player.seat}
          {player.isDealer && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300 ml-0.5 animate-pulse" />
          )}
        </div>

        {/* Position Role Badge (Top-Right of Card) */}
        <div
          className="absolute -top-1.5 -right-1.5 px-1 py-0.5 rounded-md bg-[#161c28] border border-white/20 text-[9px] font-bold text-amber-200/95 shadow-md z-30 leading-none"
          title={isEn ? `Position: ${seatRoleLabel}` : `位置: ${seatRoleLabel}`}
        >
          {seatRoleLabel}
        </div>

        {/* Anime Character Portrait */}
        <div className="w-[64px] h-[64px] sm:w-[74px] sm:h-[74px] rounded-xl overflow-hidden border border-white/10 shadow-inner bg-slate-950 flex items-center justify-center shrink-0">
          <img
            src={avatarSrc}
            alt={displayName}
            className="w-full h-full object-cover"
            onError={(e) => {
              const target = e.currentTarget;
              target.style.display = 'none';
              if (target.parentElement) {
                target.parentElement.innerHTML = `<div class="w-full h-full flex items-center justify-center text-2xl">${
                  player.avatar?.emoji || '👤'
                }</div>`;
              }
            }}
          />
        </div>

        {/* Player Name */}
        <span className="font-bold text-[11px] sm:text-xs text-slate-100 text-center mt-1 truncate max-w-full tracking-wide">
          {displayName}
        </span>

        {/* Player Score */}
        <span className="font-mono font-black text-xs sm:text-sm text-amber-300/95 text-center leading-none mt-0.5 tracking-tight">
          {player.score.toLocaleString()}
        </span>

        {/* Riichi Status Indicator */}
        {player.isRiichi && (
          <div className="flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50">
            <div className="w-3.5 h-1 rounded-[1px] bg-white border border-slate-300 flex items-center justify-center">
              <span className="w-0.5 h-0.5 rounded-full bg-red-600" />
            </div>
            <span className="text-[9px] font-bold text-amber-300 uppercase tracking-tighter">
              {isEn ? 'Riichi' : '立直'}
            </span>
          </div>
        )}

        {/* CPU Thinking Indicator (Only for bots) */}
        {playerIndex !== 0 && isCurrentTurn && player.isThinking && (
          <div className="flex items-center gap-1 mt-1 px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300 text-[9px] font-semibold animate-pulse">
            <span className="w-1 h-1 rounded-full bg-cyan-400 animate-ping" />
            <span>{isEn ? 'Thinking' : '思考中'}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <MahjongLanguageContext.Provider value={{ lang: propLang, showIndices, setShowIndices }}>
      {/* =========================================================================
          LOBBY / MODE CONFIGURATION BAR (Collapsible or visible before game start)
          ========================================================================= */}
      {(showLobbyView || gameStatus === 'idle') && (
        <div className="w-full max-w-5xl mx-auto flex flex-col items-center gap-2.5 mb-3 px-1 sm:px-0 animate-in fade-in duration-200">
          {/* Top Pill Navigation Bar */}
          <div className="inline-flex items-center gap-1 sm:gap-2 p-1 sm:p-1.5 bg-slate-900/90 border border-slate-800 rounded-full shadow-2xl backdrop-blur-md overflow-x-auto max-w-full">
            <button
              onClick={() => setActiveMode('ai')}
              className={`px-3.5 sm:px-4 py-1.5 rounded-full font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeMode === 'ai'
                  ? 'bg-slate-800 text-white shadow-md ring-1 ring-white/10'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Bot className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'AI Match' : 'AI対戦'}</span>
            </button>

            <button
              onClick={() => {
                setActiveMode('friend');
                if (!isMultiplayer) setIsOnlineLobbyOpen(true);
              }}
              className={`px-3.5 sm:px-4 py-1.5 rounded-full font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeMode === 'friend'
                  ? 'bg-slate-800 text-white shadow-md ring-1 ring-white/10'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>{isEn ? 'Friend Match' : '友達対戦'}</span>
              {isMultiplayer && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
            </button>

            <button
              onClick={() => {
                setActiveMode('practice');
                setShowIndices(true);
              }}
              className={`px-3.5 sm:px-4 py-1.5 rounded-full font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeMode === 'practice'
                  ? 'bg-slate-800 text-white shadow-md ring-1 ring-white/10'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>{isEn ? 'Practice Mode' : '練習モード'}</span>
            </button>

            <button
              onClick={() => setActiveMode('learn')}
              className={`px-3.5 sm:px-4 py-1.5 rounded-full font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeMode === 'learn'
                  ? 'bg-slate-800 text-white shadow-md ring-1 ring-white/10'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'Learn' : '学ぶ'}</span>
            </button>
          </div>

          {/* Sub Controls: Format & Speed */}
          <div className="w-full rounded-2xl bg-slate-900/90 border border-slate-800/90 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5 shadow-xl backdrop-blur-md">
            <div className="flex items-center flex-wrap gap-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <span className="text-slate-400 font-medium">{isEn ? 'Format:' : '形式:'}</span>
                <select
                  value={selectedGameType}
                  onChange={(e) => {
                    const nextType = e.target.value as 'tonpuu' | 'hanchan';
                    setSelectedGameType(nextType);
                    startNewGame({ gameType: nextType, speedMode });
                  }}
                  className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1 font-semibold cursor-pointer"
                >
                  <option value="tonpuu">{isEn ? 'East Round (Tonpuu ~15m)' : '東風戦 (約15分)'}</option>
                  <option value="hanchan">{isEn ? 'Half Game (Hanchan ~30m)' : '半荘戦 (約30分)'}</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <span className="text-slate-400 font-medium">{isEn ? 'AI Speed:' : '思考速度:'}</span>
                <select
                  value={speedMode}
                  onChange={(e) => setSpeedMode(e.target.value as 'normal' | 'fast')}
                  className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1 font-semibold cursor-pointer"
                >
                  <option value="normal">{isEn ? 'Normal (800ms)' : '標準 (800ms)'}</option>
                  <option value="fast">{isEn ? 'Fast (350ms)' : '高速 (350ms)'}</option>
                </select>
              </div>
            </div>

            {gameStatus !== 'idle' && (
              <button
                onClick={() => setShowLobbyView(false)}
                className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 hover:text-white font-semibold transition"
              >
                {isEn ? 'Close Panel' : 'パネルを閉じる'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MAIN PLAYING TABLE CONTAINER (ELEGANT DARK MAHOGANY BEZEL & RICH FELT)
          Matching Reference Image:
          - Rounded dark mahogany wood rim with inner highlight & shadow
          - Deep forest green felt mat
          - 4 anime player cards (Sakura top-left, Jin left, Chiyo top-right, You bottom-right)
          - 3D standing racks for opponents
          - Center square compass with turn glow
          - Bottom-left Round Wind box & Bottom-right Dora Indicators box
          - Glowing action buttons & crisp hand tiles
          ========================================================================= */}
      <div className="w-full max-w-5xl mx-auto flex flex-col items-center select-none font-sans">
        {/* Table Wooden Frame Bezel */}
        <div
          className="relative w-full rounded-[36px] sm:rounded-[44px] md:rounded-[48px] p-2.5 sm:p-4 md:p-5 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] overflow-hidden"
          style={{
            background: 'linear-gradient(145deg, #382015 0%, #25140d 45%, #180b06 100%)',
            boxShadow:
              '0 25px 60px -15px rgba(0,0,0,0.95), inset 0 2px 2px rgba(255,255,255,0.25), inset 0 -2px 3px rgba(0,0,0,0.85)',
          }}
        >
          {/* Inner Wooden Rim Bevel Highlight */}
          <div className="absolute inset-[2px] rounded-[34px] sm:rounded-[42px] md:rounded-[46px] border border-amber-900/40 pointer-events-none" />

          {/* Table Green Felt Mat */}
          <div
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            className="relative w-full rounded-[26px] sm:rounded-[34px] md:rounded-[38px] min-h-[580px] sm:min-h-[640px] md:min-h-[680px] p-3 sm:p-5 flex flex-col justify-between items-center overflow-hidden"
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, #175438 0%, #0d3b25 60%, #061e12 100%)',
              boxShadow:
                'inset 0 0 50px rgba(0,0,0,0.85), 0 2px 4px rgba(0,0,0,0.6)',
            }}
          >
            {/* Subtle Cloth Microtexture & Demarcation Felt Seam Lines */}
            <div
              className="absolute inset-0 opacity-10 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(#34d399 1px, transparent 1px), radial-gradient(#34d399 1px, #061e12 1px)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 10px 10px',
              }}
            />
            {/* Subtle Inset Guide Grooves in Felt */}
            <div className="absolute inset-6 sm:inset-10 rounded-[20px] border border-emerald-900/30 pointer-events-none" />

            {/* Dramatic Riichi Announcement Banner */}
            {riichiBanner && (
              <div className="absolute top-14 z-50 px-6 py-2 rounded-2xl bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 text-slate-950 font-black text-sm sm:text-base shadow-2xl ring-4 ring-amber-300 animate-in zoom-in-95 duration-200 flex items-center gap-2">
                <Zap className="w-5 h-5 fill-current animate-bounce text-slate-950" />
                <span>{riichiBanner}</span>
              </div>
            )}

            {/* Paused Overlay */}
            {isPaused && (
              <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200">
                <div className="w-16 h-16 rounded-3xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-2xl mb-4 animate-pulse">
                  <Pause className="w-8 h-8" />
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-white mb-2">
                  {isEn ? 'Match Paused' : '対局を一時停止中'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 max-w-sm mb-6 leading-relaxed">
                  {isEn
                    ? 'Review your hand, discards, and points. Click "Resume Match" when ready.'
                    : '手牌や捨て牌、点数をじっくり確認できます。準備ができたら「対局を再開」を押してください。'}
                </p>
                <button
                  onClick={togglePause}
                  className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm shadow-xl shadow-emerald-950 flex items-center gap-2 cursor-pointer transition-all hover:scale-105 active:scale-95"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {isEn ? 'Resume Match' : '対局を再開する'}
                </button>
              </div>
            )}

            {/* =====================================================================
                TOP NAVIGATION BAR (Clean: ← Back to lobby on Left, Settings on Right)
                ===================================================================== */}
            <div className="relative z-30 w-full flex items-center justify-between px-2 pt-0.5 pb-1">
              {/* Top-Left: Back to lobby button */}
              <button
                onClick={() => setShowLobbyView(!showLobbyView)}
                className="px-3.5 py-1.5 rounded-full bg-[#121620]/80 hover:bg-[#1a202c]/95 border border-white/10 hover:border-white/25 text-slate-300 hover:text-white font-medium text-xs shadow-lg backdrop-blur-md transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title={isEn ? 'Toggle mode lobby' : 'ロビー・設定メニューの表示'}
              >
                <span>←</span>
                <span>{isEn ? 'Back to lobby' : 'ロビーへ'}</span>
              </button>

              {/* Start Game prompt if idle */}
              {gameStatus === 'idle' && (
                <button
                  onClick={() => startNewGame({ gameType: selectedGameType, speedMode })}
                  className="px-4 py-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg shadow-emerald-950/60 transition-all flex items-center gap-1.5 cursor-pointer animate-pulse"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isEn ? 'Start Game' : '対局開始'}</span>
                </button>
              )}

              {/* Top-Right: Settings Gear Icon */}
              <div className="relative">
                <button
                  onClick={() => setShowSettingsMenu((prev) => !prev)}
                  className={`w-8 h-8 rounded-full border flex items-center justify-center transition-all cursor-pointer backdrop-blur-md shadow-lg ${
                    showSettingsMenu
                      ? 'bg-slate-700 border-amber-400 text-white ring-1 ring-amber-400/50'
                      : 'bg-[#121620]/80 hover:bg-[#1a202c]/95 border-white/10 text-slate-300 hover:text-white'
                  }`}
                  title={isEn ? 'Game Settings' : '設定'}
                >
                  <Settings className="w-4 h-4" />
                </button>

                {/* Settings Dropdown Popover */}
                {showSettingsMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowSettingsMenu(false)}
                    />
                    <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-slate-900/98 border border-slate-700 rounded-2xl shadow-2xl p-4 z-50 text-xs backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 space-y-4">
                      {/* Header */}
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <div className="flex items-center gap-2">
                          <Settings className="w-4 h-4 text-emerald-400" />
                          <span className="font-bold text-sm text-white">
                            {isEn ? 'Game Options' : '対局設定'}
                          </span>
                        </div>
                        <button
                          onClick={() => setShowSettingsMenu(false)}
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Sound & Beginner Options */}
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3">
                          <div className="font-bold text-slate-200">
                            {isEn ? 'Sound Effects' : '効果音'}
                          </div>
                          <button
                            onClick={handleToggleMute}
                            className={`p-1.5 rounded-lg border text-xs font-bold cursor-pointer transition ${
                              isMuted
                                ? 'bg-red-950/40 border-red-500/40 text-red-400'
                                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400'
                            }`}
                          >
                            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                          </button>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3">
                          <div>
                            <div className="font-bold text-slate-200">
                              {isEn ? 'Tile Number Hints' : '牌の英数字表示'}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {isEn ? 'Shows 1-9 numbers & suit letters' : '牌の角に1-9や英字を表示'}
                            </div>
                          </div>
                          <button
                            onClick={() => setShowIndices(!showIndices)}
                            className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer transition ${
                              showIndices
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {showIndices ? (isEn ? 'ON' : '入') : (isEn ? 'OFF' : '切')}
                          </button>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3">
                          <div className="font-bold text-slate-200">{isEn ? 'AI Speed' : 'AI思考速度'}</div>
                          <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                            <button
                              onClick={() => setSpeedMode('normal')}
                              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer transition ${
                                speedMode === 'normal' ? 'bg-emerald-600 text-white' : 'text-slate-400'
                              }`}
                            >
                              {isEn ? 'Normal' : '標準'}
                            </button>
                            <button
                              onClick={() => setSpeedMode('fast')}
                              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer transition ${
                                speedMode === 'fast' ? 'bg-amber-600 text-white' : 'text-slate-400'
                              }`}
                            >
                              {isEn ? 'Fast' : '高速'}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Actions: Pause, Restart, How to Play */}
                      <div className="space-y-1.5 pt-1 border-t border-slate-800">
                        <button
                          onClick={() => {
                            setShowGuideModal(true);
                            setShowSettingsMenu(false);
                          }}
                          className="w-full p-2 rounded-xl bg-emerald-950/40 hover:bg-emerald-900/40 border border-emerald-500/30 text-emerald-300 font-bold flex items-center justify-center gap-2 cursor-pointer transition"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>{isEn ? 'How to Play Guide' : '入門ルール解説'}</span>
                        </button>

                        <button
                          onClick={() => {
                            togglePause();
                            setShowSettingsMenu(false);
                          }}
                          className="w-full p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium flex items-center justify-center gap-2 cursor-pointer transition"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          <span>{isPaused ? (isEn ? 'Resume' : '再開') : (isEn ? 'Pause' : '一時停止')}</span>
                        </button>

                        <button
                          onClick={() => {
                            startNewGame();
                            setShowSettingsMenu(false);
                          }}
                          className="w-full p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-medium flex items-center justify-center gap-2 cursor-pointer transition"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Restart East 1' : '東1局からやり直す'}</span>
                        </button>
                      </div>

                      {/* Screen Previews for Testing */}
                      <div className="border-t border-slate-800 pt-2 space-y-1">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                          {isEn ? 'Previews' : '画面確認'}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={showDemoRon}
                            className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 text-[10px] text-rose-300 text-left cursor-pointer"
                          >
                            {isEn ? 'Ron Win' : 'ロン和了'}
                          </button>
                          <button
                            onClick={showDemoTsumo}
                            className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 text-[10px] text-amber-300 text-left cursor-pointer"
                          >
                            {isEn ? 'Tsumo Win' : 'ツモ和了'}
                          </button>
                          <button
                            onClick={showDemoRyukyoku}
                            className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 text-[10px] text-teal-300 text-left cursor-pointer"
                          >
                            {isEn ? 'Exhaustive Draw' : '流局'}
                          </button>
                          <button
                            onClick={showDemoGameOver}
                            className="px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 text-[10px] text-amber-400 text-left cursor-pointer font-bold"
                          >
                            {isEn ? 'Final Results' : '終局順位'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* =====================================================================
                TOP OPPONENT SECTION: Toimen (Sakura / Seat 2)
                - Centered: Sakura Card + Standing Tile Rack (13+1 tiles) + Melds
                ===================================================================== */}
            <div className="relative z-20 w-full flex items-center justify-center gap-2 sm:gap-4 my-1">
              {renderPlayerCard(toimen, '/avatars/sakura.png', 'Sakura', 'さくら', 2)}

              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[10px] sm:text-xs font-bold text-slate-300 flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/70 border border-white/10 shadow-sm">
                    <span>🌸</span>
                    <span>{isEn ? "Sakura's Hand" : "さくらの手牌"}</span>
                    <span className="text-slate-400 font-normal">({toimen.handCount || 13})</span>
                  </span>
                </div>
                <div className="flex items-center gap-[1.5px] scale-90 sm:scale-100">
                  {Array.from({ length: Math.min(13, toimen.handCount || 13) }).map((_, i) => (
                    <StandingTileHorizontal key={`toimen-standing-${i}`} size="md" />
                  ))}
                  {/* Separated 14th drawn tile when it's Sakura's turn */}
                  {(toimen.handCount || 13) === 14 && (
                    <div className="ml-2 flex items-center">
                      <StandingTileHorizontal
                        key="toimen-drawn"
                        size="md"
                        className="ring-1 ring-amber-400/80 shadow-[0_0_8px_rgba(251,191,36,0.6)]"
                      />
                    </div>
                  )}
                </div>
                {renderOpenMelds(melds[2], 'sm')}
              </div>
            </div>

            {/* =====================================================================
                CENTER ARENA:
                - Left: Kamicha (Jin / Seat 3) Card + Vertical Standing Hand Rack
                - Center: 4 Discard River Ponds + Central Obsidian Console
                - Right: Shimocha (Chiyo / Seat 1) Vertical Standing Hand Rack + Card
                ===================================================================== */}
            <div className="relative z-10 w-full flex-1 flex items-center justify-between px-1 sm:px-3 my-auto">
              {/* Left Opponent (Jin / Kamicha) Card + Vertical Hand Rack */}
              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 z-20">
                {renderPlayerCard(kamicha, '/avatars/jin.png', 'Jin', 'じん', 3)}
                <div className="flex flex-col items-center">
                  <div className="text-[9px] font-bold text-slate-300 mb-0.5 flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-slate-900/70 border border-white/10 shadow-sm">
                    <span>⚡</span>
                    <span className="hidden sm:inline">{isEn ? "Jin" : "じん"}</span>
                    <span className="text-slate-400 font-normal text-[8px]">({kamicha.handCount || 13})</span>
                  </div>
                  <div className="flex flex-col items-center gap-[1.5px] scale-90 sm:scale-100">
                    {Array.from({ length: Math.min(13, kamicha.handCount || 13) }).map((_, i) => (
                      <StandingTileVertical key={`kamicha-standing-${i}`} side="left" size="md" />
                    ))}
                    {/* Separated 14th drawn tile when it's Jin's turn */}
                    {(kamicha.handCount || 13) === 14 && (
                      <div className="mt-1.5 flex flex-col items-center">
                        <StandingTileVertical
                          key="kamicha-drawn"
                          side="left"
                          size="md"
                          className="ring-1 ring-amber-400/80 shadow-[0_0_8px_rgba(251,191,36,0.6)]"
                        />
                      </div>
                    )}
                  </div>
                  {renderOpenMelds(melds[3], 'sm')}
                </div>
              </div>

              {/* 4-Directional Discard River Ponds + Central Obsidian Console */}
              <div className="flex flex-col items-center justify-center select-none mx-auto z-10">
                {/* Top Discard Pond (Toimen / Sakura 河) */}
                <div className="flex flex-col items-center justify-center w-full mb-1">
                  {renderHorizontalDiscardPond(2, true)}
                </div>

                {/* Middle Row: Left Discard Pond | Center Console | Right Discard Pond */}
                <div className="flex items-center justify-center my-0.5">
                  {/* Left Discard Pond (Kamicha / Jin 河) */}
                  <div className="flex flex-col items-center justify-center mr-1.5 sm:mr-2">
                    {renderVerticalDiscardPond(3, true)}
                  </div>

                  {/* Central Console */}
                  <div className="shrink-0 w-36 h-36 sm:w-44 sm:h-44 rounded-2xl bg-[#0c0e14]/95 border border-white/15 shadow-[0_10px_35px_rgba(0,0,0,0.85)] flex flex-col items-center justify-between p-2.5 sm:p-3 relative select-none">
                    {/* Top Compass Seat: Toimen (Sakura) */}
                    {renderCompassSeatBadge(
                      toimen.seat,
                      2,
                      formatPlayerDisplayName(toimen.name, propLang),
                      'top'
                    )}

                    {/* Middle Row: Left Wind, Center Info, Right Wind */}
                    <div className="w-full flex items-center justify-between px-1">
                      {/* Left Compass Seat: Kamicha (Jin) */}
                      {renderCompassSeatBadge(
                        kamicha.seat,
                        3,
                        formatPlayerDisplayName(kamicha.name, propLang),
                        'left'
                      )}

                      {/* Center Info Display (Matches Reference Image) */}
                      <div className="flex flex-col items-center text-center">
                        {/* Round Name: East 1 / 東 1局 */}
                        <span className="font-serif font-bold text-amber-200 text-xs sm:text-sm tracking-wider">
                          {formatRoundDisplayName(round.displayName, propLang)}
                        </span>

                        {/* Sticks Counter: Riichi Stick & Honba Dots */}
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-300 font-mono">
                          <span className="flex items-center gap-0.5 text-amber-200">
                            <span className="inline-block w-3 h-1 rounded-sm bg-slate-200 border border-slate-400 relative">
                              <span className="absolute inset-0 m-auto w-0.5 h-0.5 rounded-full bg-red-600" />
                            </span>
                            <span>x{round.riichiSticks}</span>
                          </span>
                          <span className="flex items-center gap-0.5 text-amber-300">
                            <span className="text-[8px] tracking-tighter">•••</span>
                            <span>x{round.honba}</span>
                          </span>
                        </div>

                        {/* Large Bold Remaining Tiles Counter */}
                        <span className="text-2xl sm:text-3xl font-black text-white leading-none mt-1 font-sans">
                          {remainingTiles}
                        </span>
                        <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium tracking-wider">
                          {isEn ? 'Tiles left' : '残牌'}
                        </span>
                      </div>

                      {/* Right Compass Seat: Shimocha (Chiyo) */}
                      {renderCompassSeatBadge(
                        shimocha.seat,
                        1,
                        formatPlayerDisplayName(shimocha.name, propLang),
                        'right'
                      )}
                    </div>

                    {/* Bottom Compass Seat: You (Human) */}
                    {renderCompassSeatBadge(
                      humanPlayer.seat,
                      0,
                      formatPlayerDisplayName(humanPlayer.name, propLang),
                      'bottom'
                    )}
                  </div>

                  {/* Right Discard Pond (Shimocha / Chiyo 河) */}
                  <div className="flex flex-col items-center justify-center ml-1.5 sm:ml-2">
                    {renderVerticalDiscardPond(1, false)}
                  </div>
                </div>

                {/* Bottom Discard Pond (You / Human 河) */}
                <div className="flex flex-col items-center justify-center w-full mt-1">
                  {renderHorizontalDiscardPond(0, false)}
                </div>
              </div>

              {/* Right Opponent (Chiyo / Shimocha) Hand Rack + Card */}
              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 z-20">
                <div className="flex flex-col items-center">
                  <div className="text-[9px] font-bold text-slate-300 mb-0.5 flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-slate-900/70 border border-white/10 shadow-sm">
                    <span>👧</span>
                    <span className="hidden sm:inline">{isEn ? "Chiyo" : "ちよ"}</span>
                    <span className="text-slate-400 font-normal text-[8px]">({shimocha.handCount || 13})</span>
                  </div>
                  <div className="flex flex-col items-center gap-[1.5px] scale-90 sm:scale-100">
                    {Array.from({ length: Math.min(13, shimocha.handCount || 13) }).map((_, i) => (
                      <StandingTileVertical key={`shimocha-standing-${i}`} side="right" size="md" />
                    ))}
                    {/* Separated 14th drawn tile when it's Chiyo's turn */}
                    {(shimocha.handCount || 13) === 14 && (
                      <div className="mt-1.5 flex flex-col items-center">
                        <StandingTileVertical
                          key="shimocha-drawn"
                          side="right"
                          size="md"
                          className="ring-1 ring-amber-400/80 shadow-[0_0_8px_rgba(251,191,36,0.6)]"
                        />
                      </div>
                    )}
                  </div>
                  {renderOpenMelds(melds[1], 'sm')}
                </div>
                {renderPlayerCard(shimocha, '/avatars/chiyo.png', 'Chiyo', 'ちよ', 1)}
              </div>
            </div>

            {/* Floating Action Callout Buttons Bar (Pon, Chi, Pass, etc.) */}
            <div className="w-full flex justify-center my-1 z-30">
              <MahjongActionBar
                availableActions={availableActions}
                isTenpai={myHand.isTenpai}
                isRiichiMode={isRiichiMode}
                onRiichiToggle={() => setIsRiichiMode(!isRiichiMode)}
                onTsumo={() => {
                  soundManager.playWin();
                  if (onlineSession) onlineSession.declareTsumo();
                  else localDeclareTsumo();
                }}
                onRon={() => {
                  soundManager.playWin();
                  if (onlineSession) onlineSession.declareRon();
                  else localDeclareRon();
                }}
                onChi={(meld) => {
                  soundManager.playCall();
                  if (onlineSession) onlineSession.callChi(meld);
                  else localCallChi(meld);
                }}
                onPon={(meld) => {
                  soundManager.playCall();
                  if (onlineSession) onlineSession.callPeng(meld);
                  else localCallPeng(meld);
                }}
                onKan={(meld) => {
                  soundManager.playCall();
                  if (onlineSession) onlineSession.callGang(meld);
                  else localCallGang(meld);
                }}
                onPass={() => {
                  if (onlineSession) onlineSession.passAction();
                  else localPassAction();
                }}
                onKyuushuu={() => {
                  if (onlineSession) onlineSession.declareKyuushuu();
                  else localDeclareKyuushuu();
                }}
                lang={propLang}
                isPaused={isPaused}
              />
            </div>

            {/* =====================================================================
                BOTTOM STATUS ROW:
                Bottom-Left (You Card + Round Wind Box) | Player Hand (Center) | Dora Indicators Box (Right)
                ===================================================================== */}
            <div className="relative z-20 w-full flex items-end justify-between px-1 sm:px-2 pt-1 pb-1">
              {/* ===============================================================
                  BOTTOM-LEFT: You Card + Round Wind & Honba
                  =============================================================== */}
              <div className="shrink-0 flex items-end gap-1.5 sm:gap-2">
                {renderPlayerCard(humanPlayer, '/avatars/you.png', 'You', 'あなた', 0)}
                <div className="hidden sm:flex shrink-0 w-24 sm:w-28 p-1.5 sm:p-2 rounded-2xl bg-[#0c0e14]/85 border border-white/10 shadow-2xl backdrop-blur-md flex-col gap-1 select-none">
                  {/* Round Wind */}
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-300 font-medium">
                      {isEn ? 'Round' : '場風'}
                    </span>
                    <div className="w-5 h-5 rounded bg-white text-slate-900 font-black text-xs flex items-center justify-center shadow">
                      {round.wind}
                    </div>
                  </div>

                  {/* Honba */}
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-300 font-medium">
                      {isEn ? 'Honba' : '本場'}
                    </span>
                    <span className="font-mono font-bold text-xs text-white">
                      {round.honba}
                    </span>
                  </div>

                  {/* Riichi Stick Graphic & Counter */}
                  <div className="flex items-center justify-between pt-0.5 border-t border-white/10">
                    <div className="flex items-center gap-1">
                      <div className="w-4 h-1.5 rounded-[1px] bg-slate-200 border border-slate-400 flex items-center justify-center">
                        <span className="w-1 h-1 rounded-full bg-red-600" />
                      </div>
                      <span className="font-mono text-[10px] text-amber-300 font-bold">
                        {round.riichiSticks}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 text-amber-300 text-[9px] font-mono">
                      <span>•••</span>
                      <span>{round.honba}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ===============================================================
                  BOTTOM-CENTER: Player Hand Tiles (13 Upright + Drawn Tile + Melds)
                  =============================================================== */}
              <div className="flex-1 flex flex-col items-center justify-center mx-2 sm:mx-4">
                {/* Turn Status Hint for Player */}
                {!isPaused && gameStatus === 'playing' && (
                  <div className="mb-1 text-center">
                    {availableActions.canDiscard ? (
                      <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[10px] sm:text-xs font-bold animate-pulse">
                        <Sparkles className="w-3 h-3 text-emerald-400" />
                        <span>
                          {selectedTile
                            ? isEn
                              ? `Selected: ${selectedTile} (click again to discard)`
                              : `選択中: ${selectedTile} (再クリックで打牌)`
                            : isEn
                            ? 'Your Turn: Click a tile to discard'
                            : 'あなたの番: 手牌をクリックして打牌'}
                        </span>
                      </div>
                    ) : (
                      myHand.isTenpai && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 text-[10px] font-semibold">
                          <span>{isEn ? 'Tenpai' : 'テンパイ'}</span>
                          {myHand.waits.length > 0 && (
                            <span className="font-mono text-emerald-200">
                              ({myHand.waits.join(', ')})
                            </span>
                          )}
                        </div>
                      )
                    )}
                  </div>
                )}

                {/* Hand Tiles Row */}
                <div className="flex items-end justify-center gap-1 max-w-full overflow-x-auto pb-0.5">
                  {/* 13 Concealed Hand Tiles */}
                  <div className="flex items-end gap-0.5 sm:gap-1">
                    {myHand.concealedTiles.map((tile, idx) => {
                      const isSelected = selectedTile === tile;
                      const isRiichiValid =
                        isRiichiMode && availableActions.riichi.discardTiles.includes(tile);
                      const isInteractive = availableActions.canDiscard;

                      return (
                        <div
                          key={`concealed-${idx}-${tile}`}
                          draggable={isInteractive}
                          onDragStart={(e) => handleDragStart(e, tile)}
                          className="relative"
                        >
                          <MahjongTile
                            tile={tile}
                            size="md"
                            selected={isSelected}
                            onClick={() => handleTileClick(tile)}
                            className={`
                              transition-all duration-150 ease-out
                              ${
                                isInteractive
                                  ? 'hover:-translate-y-2 hover:brightness-105 active:translate-y-0 cursor-pointer'
                                  : ''
                              }
                              ${
                                isRiichiValid
                                  ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-slate-950 rounded-sm animate-pulse'
                                  : isRiichiMode
                                  ? 'opacity-50'
                                  : ''
                              }
                            `}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Separated 14th Drawn Tile Slot (ツモ牌) */}
                  {myHand.tsumoTile && (
                    <div className="ml-2 sm:ml-4 flex flex-col items-center">
                      <span className="text-[8px] sm:text-[9px] font-bold text-emerald-400 mb-0.5 tracking-wider uppercase">
                        {isEn ? 'DRAW' : 'ツモ'}
                      </span>
                      <div
                        draggable={availableActions.canDiscard}
                        onDragStart={(e) => handleDragStart(e, myHand.tsumoTile!)}
                        className="relative"
                      >
                        <MahjongTile
                          tile={myHand.tsumoTile}
                          size="md"
                          selected={selectedTile === myHand.tsumoTile}
                          onClick={() => handleTileClick(myHand.tsumoTile!)}
                          className={`
                            transition-all duration-150 ease-out
                            ${
                              availableActions.canDiscard
                                ? 'hover:-translate-y-2 hover:brightness-105 active:translate-y-0 cursor-pointer'
                                : ''
                            }
                            ring-1 ring-emerald-400/80 ring-offset-1 ring-offset-emerald-950 rounded-sm
                          `}
                        />
                      </div>
                    </div>
                  )}

                  {/* Open Melds (鳴き) Placed on Bottom-Right of Hand */}
                  {melds[0] && melds[0].length > 0 && (
                    <div className="ml-3 flex items-end gap-2 border-l border-white/20 pl-2">
                      {renderOpenMelds(melds[0], 'sm')}
                    </div>
                  )}
                </div>
              </div>

              {/* ===============================================================
                  BOTTOM-RIGHT: Dora Indicators Box (Clean & Spacious)
                  =============================================================== */}
              <div className="shrink-0 w-24 sm:w-32 p-2 sm:p-2.5 rounded-2xl bg-[#0c0e14]/85 border border-white/10 shadow-2xl backdrop-blur-md flex flex-col items-center gap-1.5 select-none">
                <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium tracking-wide text-center">
                  {isEn ? 'Dora Indicators' : 'ドラ表示牌'}
                </span>
                <div className="flex items-center gap-1">
                  {doraIndicators.map((dora, i) => (
                    <MahjongTile key={`dora-${i}`} tile={dora} size="sm" isDora />
                  ))}
                  {/* Unrevealed Dora Slots */}
                  {Array.from({ length: Math.max(0, 1 - doraIndicators.length) }).map((_, i) => (
                    <div
                      key={`hidden-dora-${i}`}
                      className="w-7 h-[38px] rounded-[4px] border border-emerald-700/60 bg-gradient-to-br from-[#1f7d54] via-[#155e3e] to-[#0d3f29] flex items-center justify-center shadow-inner"
                    >
                      <span className="text-[10px] text-emerald-200/50">🀫</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          ROUND END / GAME OVER EVALUATION MODAL (AgariModal)
          ========================================================================= */}
      {((gameStatus === 'round_end' || gameStatus === 'game_over') && (roundResult || finalResult)) ||
      previewResult ||
      isPreviewGameOver ? (
        <AgariModal
          roundResult={previewResult || roundResult}
          finalResult={finalResult}
          round={round}
          players={players}
          scores={scores}
          isGameOver={isPreviewGameOver || gameStatus === 'game_over'}
          onNextRound={() => {
            if (previewResult) {
              setPreviewResult(null);
            } else if (onlineSession) {
              onlineSession.nextRound();
            } else {
              localNextRound();
            }
          }}
          onRestartGame={() => {
            setPreviewResult(null);
            setIsPreviewGameOver(false);
            if (onlineSession) {
              onlineSession.leave();
              setOnlineSession(null);
            }
            startNewGame();
          }}
          lang={propLang}
        />
      ) : null}

      {/* Online Multiplayer Lobby Modal */}
      <OnlineLobbyModal
        isOpen={isOnlineLobbyOpen}
        onClose={() => setIsOnlineLobbyOpen(false)}
        onStartMultiplayer={(session) => {
          setOnlineSession(session);
          setIsOnlineLobbyOpen(false);
        }}
        lang={propLang}
      />

      {/* Beginner Step-by-Step Guide Modal */}
      <BeginnerGuideModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        lang={propLang === 'en' ? 'en' : 'ja'}
      />
    </MahjongLanguageContext.Provider>
  );
};

export default MahjongTable;
