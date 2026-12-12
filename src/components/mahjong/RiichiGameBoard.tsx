import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useMahjongGame } from '../../hooks/useMahjongGame';
import { AtlasTile } from './AtlasTile';
import { MeldHorizontal, MeldVertical } from './TableMeld';
import { AgariModal } from './AgariModal';
import { OnlineLobbyModal } from './OnlineLobbyModal';
import { soundManager } from '../../lib/mahjong/sound';
import {
  CHARACTERS,
  getCharacter,
  getRandomOpponents,
  type MahjongCharacter,
} from '../../lib/mahjong/characters';
import type { DiscardTile, SeatName, MahjongGameState } from '../../lib/mahjong/types';
import type { PeerMultiplayerSession, MultiplayerSessionStatus } from '../../lib/mahjong/peerMultiplayer';
import { formatSeatName, formatSeatShort } from '../../lib/mahjong/i18n';
import {
  Volume2,
  VolumeX,
  Zap,
  RotateCw,
  Settings,
  X,
  ArrowLeft,
  Play,
  Pause,
  Users,
  Swords,
  Share2,
  Bot,
  AlertTriangle,
} from 'lucide-react';

const SEAT_WINDS: SeatName[] = ['東', '南', '西', '北'];

const TILE_W = 62;
const TILE_H = 81;
const SW_TILE_W = 87;
const SW_TILE_H = 68;
const ROW_PITCH = 62;

interface RowLayoutItem {
  off: number;
  sideways: boolean;
  row: number;
  w: number;
}

function calculateRowLayout(tiles: DiscardTile[], riichiIndex: number, maxWidth: number): RowLayoutItem[] {
  const items: RowLayoutItem[] = [];
  let currentOff = 0;
  let currentRow = -1;

  tiles.forEach((_, idx) => {
    const row = Math.min(2, Math.floor(idx / 6));
    if (row !== currentRow) {
      currentRow = row;
      currentOff = 0;
    }
    const isSideways = idx === riichiIndex;
    items.push({
      off: currentOff,
      sideways: isSideways,
      row,
      w: isSideways ? SW_TILE_W : TILE_W,
    });
    currentOff += isSideways ? 89 : 64;
  });

  const row2 = items.filter((e) => e.row === 2);
  if (row2.length > 1) {
    const last = row2[row2.length - 1];
    if (last.off + last.w > maxWidth) {
      const ratio = (maxWidth - last.w) / last.off;
      row2.forEach((e) => {
        e.off *= ratio;
      });
    }
  }

  return items;
}

interface ColLayoutItem {
  off: number;
  riichi: boolean;
  col: number;
  h: number;
}

function calculateColLayout(tiles: DiscardTile[], riichiIndex: number, capH: number): ColLayoutItem[] {
  const items: ColLayoutItem[] = [];
  let currentOff = 0;
  let currentCol = -1;

  tiles.forEach((_, idx) => {
    const col = Math.min(2, Math.floor(idx / 6));
    if (col !== currentCol) {
      currentCol = col;
      currentOff = 0;
    }
    const isRiichi = idx === riichiIndex;
    items.push({
      off: currentOff,
      riichi: isRiichi,
      col,
      h: isRiichi ? TILE_H : SW_TILE_H,
    });
    currentOff += isRiichi ? 70 : 50;
  });

  const col2 = items.filter((e) => e.col === 2);
  if (col2.length > 1) {
    const last = col2[col2.length - 1];
    if (last.off + last.h > capH) {
      const ratio = (capH - last.h) / last.off;
      col2.forEach((e) => {
        e.off *= ratio;
      });
    }
  }

  return items;
}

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
  characterId: propCharacterId = 'ren',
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

  // Online Multiplayer State
  const [onlineSession, setOnlineSession] = useState<PeerMultiplayerSession | null>(null);
  const [multiplayerState, setMultiplayerState] = useState<MahjongGameState | null>(null);
  const [multiplayerStatus, setMultiplayerStatus] = useState<MultiplayerSessionStatus>('connecting');
  const [isOnlineLobbyOpen, setIsOnlineLobbyOpen] = useState<boolean>(false);
  const [lobbyInitialTab, setLobbyInitialTab] = useState<'quick' | 'create' | 'join' | 'private'>('quick');
  const [lobbyInitialRoomCode, setLobbyInitialRoomCode] = useState<string>('');
  const [showChiPicker, setShowChiPicker] = useState<boolean>(false);
  const [showPengPicker, setShowPengPicker] = useState<boolean>(false);
  const [showGangPicker, setShowGangPicker] = useState<boolean>(false);

  useEffect(() => {
    if (!onlineSession) {
      setMultiplayerState(null);
      setMultiplayerStatus('connecting');
      return;
    }
    const unsubState = onlineSession.onStateChange((st) => {
      setMultiplayerState({ ...st });
    });
    const unsubStatus = onlineSession.onStatusChange((status) => {
      setMultiplayerStatus(status);
    });
    return () => {
      unsubState();
      unsubStatus();
    };
  }, [onlineSession]);

  const isMultiplayer = !!onlineSession && !!multiplayerState;

  // Detect URL search params on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const search = new URLSearchParams(window.location.search);
      const roomParam = search.get('room');
      const onlineParam = search.get('online');
      if (roomParam) {
        setLobbyInitialRoomCode(roomParam.trim().toUpperCase());
        setLobbyInitialTab('join');
        setIsOnlineLobbyOpen(true);
      } else if (onlineParam === 'join') {
        setLobbyInitialTab('join');
        setIsOnlineLobbyOpen(true);
      } else if (onlineParam === 'private' || onlineParam === 'create') {
        setLobbyInitialTab('create');
        setIsOnlineLobbyOpen(true);
      } else if (onlineParam === 'quick') {
        setLobbyInitialTab('quick');
        setIsOnlineLobbyOpen(true);
      }
    }
  }, []);

  const handleCloseOnlineLobby = () => {
    if (typeof window !== 'undefined') {
      const search = new URLSearchParams(window.location.search);
      if (search.has('online') || search.has('room')) {
        window.location.href = isEn ? '/en' : '/';
        return;
      }
    }
    setIsOnlineLobbyOpen(false);
  };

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
    round: localRound,
    scores: localScores,
    myHand: localMyHand,
    doraIndicators: localDora,
    discards: localDiscards,
    melds: localMelds,
    remainingTiles: localRemaining,
    activeTurn: localActiveTurn,
    availableActions: localAvailableActions,
    players: localPlayers,
    gameStatus: localGameStatus,
    isPaused: localIsPaused,
    speedMode: localSpeedMode,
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
    startNewGame: localStartNewGame,
    nextRound: localNextRound,
    stopGame: localStopGame,
    togglePause: localTogglePause,
    setSpeedMode,
  } = useMahjongGame({
    gameType: selectedLength,
    difficulty: selectedDifficulty,
    turnDelayMs,
    playerNames: allSeatChars.map((c, i) =>
      i === 0 ? (isEn ? 'You' : 'あなた') : c.name[lang] || c.name.ja
    ),
    playerStyles: allSeatChars.map((c) => c.playStyle),
    playerAvatars: allSeatChars.map((c) => c.avatar),
  });

  const round = isMultiplayer ? multiplayerState.round : localRound;
  const scores = isMultiplayer ? multiplayerState.scores : localScores;
  const myHand = isMultiplayer ? multiplayerState.myHand : localMyHand;
  const doraIndicators = isMultiplayer ? multiplayerState.doraIndicators : localDora;
  const discards = isMultiplayer ? multiplayerState.discards : localDiscards;
  const melds = isMultiplayer ? multiplayerState.melds : localMelds;
  const remainingTiles = isMultiplayer ? multiplayerState.remainingTiles : localRemaining;
  const activeTurn = isMultiplayer ? multiplayerState.activeTurn : localActiveTurn;
  const availableActions = isMultiplayer ? multiplayerState.availableActions : localAvailableActions;
  const players = isMultiplayer ? multiplayerState.players : localPlayers;
  const gameStatus = isMultiplayer ? multiplayerState.gameStatus : localGameStatus;
  const speedMode = localSpeedMode;
  const roundResult = isMultiplayer ? multiplayerState.roundResult : localRoundResult;
  const finalResult = isMultiplayer ? multiplayerState.finalResult : localFinalResult;
  const lastDiscard = isMultiplayer ? multiplayerState.lastDiscard : localLastDiscard;

  const discard = (tile: string, isTsumogiri = false) => {
    if (isMultiplayer && onlineSession) onlineSession.discard(tile, isTsumogiri);
    else localDiscard(tile, isTsumogiri);
  };
  const declareRiichi = (tile: string, isTsumogiri = false) => {
    if (isMultiplayer && onlineSession) onlineSession.declareRiichi(tile, isTsumogiri);
    else localDeclareRiichi(tile, isTsumogiri);
  };
  const declareTsumo = () => {
    if (isMultiplayer && onlineSession) onlineSession.declareTsumo();
    else localDeclareTsumo();
  };
  const declareRon = () => {
    if (isMultiplayer && onlineSession) onlineSession.declareRon();
    else localDeclareRon();
  };
  const callChi = (m: string) => {
    if (isMultiplayer && onlineSession) onlineSession.callChi(m);
    else localCallChi(m);
  };
  const callPeng = (m: string) => {
    if (isMultiplayer && onlineSession) onlineSession.callPeng(m);
    else localCallPeng(m);
  };
  const callGang = (m: string) => {
    if (isMultiplayer && onlineSession) onlineSession.callGang(m);
    else localCallGang(m);
  };
  const passAction = () => {
    setShowChiPicker(false);
    setShowPengPicker(false);
    setShowGangPicker(false);
    if (isMultiplayer && onlineSession) onlineSession.passAction();
    else localPassAction();
  };
  const declareKyuushuu = () => {
    if (isMultiplayer && onlineSession) onlineSession.declareKyuushuu();
    else localDeclareKyuushuu();
  };
  const nextRound = () => {
    if (isMultiplayer && onlineSession) onlineSession.nextRound();
    else localNextRound();
  };
  const startNewGame = localStartNewGame;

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

  // Track whether initial game has been auto-started
  const gameStartedRef = useRef<boolean>(false);

  // Auto-start game when in playing mode and game is idle
  useEffect(() => {
    if (!isMultiplayer && viewMode === 'playing' && (!gameStartedRef.current || gameStatus === 'idle')) {
      gameStartedRef.current = true;
      startNewGame({
        gameType: selectedLength,
        difficulty: selectedDifficulty,
        turnDelayMs,
        playerNames: allSeatChars.map((c, i) =>
          i === 0 ? (isEn ? 'You' : 'あなた') : c.name[lang] || c.name.ja
        ),
        playerStyles: allSeatChars.map((c) => c.playStyle),
        playerAvatars: allSeatChars.map((c) => c.avatar),
      });
    }
  }, [isMultiplayer, viewMode, gameStatus, selectedLength, selectedDifficulty, turnDelayMs, allSeatChars, lang, isEn, startNewGame]);

  // Play deal sound when round starts
  useEffect(() => {
    if (viewMode === 'playing' && gameStatus === 'playing') {
      soundManager.playTileDiscard();
    }
  }, [viewMode, gameStatus, round.wind, round.roundNumber, round.honba]);

  // Reset pickers, tile selection & Riichi mode when hand/turn changes
  useEffect(() => {
    setSelectedTileIndex(null);
  }, [myHand.tiles.length, myHand.tsumoTile, gameStatus, availableActions.canDiscard]);

  useEffect(() => {
    if (!availableActions.riichi?.allowed) {
      setIsRiichiMode(false);
    }
    if (!availableActions.chi || availableActions.chi.length <= 1) {
      setShowChiPicker(false);
    }
    if (!availableActions.peng || availableActions.peng.length <= 1) {
      setShowPengPicker(false);
    }
    if (!availableActions.gang || availableActions.gang.length <= 1) {
      setShowGangPicker(false);
    }
  }, [availableActions]);

  // Handle tile click in player's hand
  const handleTileClick = (index: number, tile: string) => {
    if (!availableActions.canDiscard || gameStatus !== 'playing' || (!isMultiplayer && localIsPaused)) {
      return;
    }

    const isTsumogiri = Boolean(drawnTile && index === standingTiles.length);

    if (isRiichiMode) {
      if (!availableActions.riichi.discardTiles.includes(tile)) {
        return;
      }
      soundManager.playTileClick();
      declareRiichi(tile, isTsumogiri);
      setIsRiichiMode(false);
      setSelectedTileIndex(null);
      return;
    }

    if (
      availableActions.discardableTiles.length > 0 &&
      !availableActions.discardableTiles.includes(tile)
    ) {
      return;
    }

    soundManager.playTileClick();

    if (selectedTileIndex === index) {
      // Discard tile on second click
      discard(tile, isTsumogiri);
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
    gameStartedRef.current = false;
    setViewMode('playing');
    startNewGame({
      gameType: selectedLength,
      difficulty: selectedDifficulty,
      turnDelayMs,
      playerNames: allSeatChars.map((c, i) =>
        i === 0 ? (isEn ? 'You' : 'あなた') : c.name[lang] || c.name.ja
      ),
      playerStyles: allSeatChars.map((c) => c.playStyle),
      playerAvatars: allSeatChars.map((c) => c.avatar),
    });
  };

  const handleBack = () => {
    soundManager.playTileClick();
    if (onlineSession) {
      onlineSession.leave();
      setOnlineSession(null);
    }
    localStopGame();
    if (viewMode === 'playing') {
      gameStartedRef.current = false;
      setViewMode('setup');
    } else if (onBackToLobby) {
      onBackToLobby();
    } else {
      window.location.href = isEn ? '/en' : '/';
    }
  };

  // Convert round wind and hand count e.g. "East 1" or "東1局"
  const roundWindName =
    round.wind === '南'
      ? isEn
        ? 'South'
        : '南'
      : round.wind === '西'
      ? isEn
        ? 'West'
        : '西'
      : round.wind === '北'
      ? isEn
        ? 'North'
        : '北'
      : isEn
      ? 'East'
      : '東';
  const roundDisplay = isEn
    ? `${roundWindName} ${round.roundNumber}`
    : `${roundWindName}${round.roundNumber}局`;

  const activeTurnWind = formatSeatName(SEAT_WINDS[activeTurn] || '東', lang);

  // Perspective rotation: local player is ALWAYS at Bottom, even as winds rotate across rounds
  const bottomSeat = useMemo(() => {
    if (isMultiplayer && onlineSession) {
      return onlineSession.myMenfeng;
    }
    const idx = players.findIndex((p) => p.isLocal ?? p.isHuman);
    return idx >= 0 ? idx : 0;
  }, [isMultiplayer, onlineSession, players]);
  const rightSeat = (bottomSeat + 1) % 4;
  const topSeat = (bottomSeat + 2) % 4;
  const leftSeat = (bottomSeat + 3) % 4;

  const getSeatName = (seatIdx: number) => {
    const pInfo = players[seatIdx];
    const pid = pInfo?.id ?? seatIdx;
    if (isMultiplayer && onlineSession) {
      const p = onlineSession.players.find((x) => x.seatIndex === pid);
      if (p) return p.playerName;
      return pInfo?.name || `Seat ${SEAT_WINDS[seatIdx]}`;
    }
    if (pInfo?.isHuman || pid === 0) return isEn ? 'You' : 'あなた';
    return (
      allSeatChars[pid]?.name[lang] ||
      allSeatChars[pid]?.name.ja ||
      pInfo?.name ||
      `Seat ${seatIdx + 1}`
    );
  };

  const getSeatAvatar = (seatIdx: number) => {
    const pInfo = players[seatIdx];
    if (pInfo?.image) return pInfo.image;
    const pid = pInfo?.id ?? seatIdx;
    if (isMultiplayer && onlineSession) {
      const mp = onlineSession.players.find((x) => x.seatIndex === pid);
      if (mp?.image) return mp.image;
      if (mp?.avatarId) return `/characters/${mp.avatarId}/idle.webp`;
    }
    return allSeatChars[pid]?.avatar || playerChar.avatar;
  };

  // Top player (across from local player) concealed hand calculation
  const seat2MeldCount = melds[topSeat]?.length || 0;
  const seat2HandCount = Math.max(1, 13 - seat2MeldCount * 3);
  const seat2HasDrawn = activeTurn === topSeat;
  const seat2StartX = 612.5 + (13 - seat2HandCount) * 37;

  // Separate standing hand tiles from the 14th drawn tile
  const standingTiles = myHand.tsumoTile ? myHand.concealedTiles : myHand.tiles;
  const drawnTile = myHand.tsumoTile;

  // Render Setup Lobby Screen if in setup mode
  if (viewMode === 'setup') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#143529]/80 via-[#0e2b20]/90 to-[#0a2119] text-[#ecefe9] flex flex-col items-center justify-center p-4 sm:p-8 font-['Zen_Maru_Gothic',-apple-system,sans-serif]">
        {!isOnlineLobbyOpen && (
          <div className="w-full max-w-[640px] bg-[#0d1412]/95 border border-[#d4af6a]/30 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md">
          {/* Mode Switch Tabs: Play vs AI or Play Online / with Friends */}
          <div className="flex items-center gap-2 mb-6 p-1 rounded-2xl bg-black/40 border border-white/10">
            <button
              type="button"
              className="flex-1 py-2 px-3 rounded-xl font-bold text-xs sm:text-sm bg-[#d4af6a] text-[#1c1a16] shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              <span>{isEn ? 'Play vs AI' : 'AI対戦'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playTileClick();
                setLobbyInitialTab('private');
                setIsOnlineLobbyOpen(true);
              }}
              className="flex-1 py-2 px-3 rounded-xl font-bold text-xs sm:text-sm text-[#a8b3a8] hover:text-[#f4eee0] hover:bg-white/5 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'Play with Friends' : '友達と対戦（ルーム）'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playTileClick();
                setLobbyInitialTab('quick');
                setIsOnlineLobbyOpen(true);
              }}
              className="flex-1 py-2 px-3 rounded-xl font-bold text-xs sm:text-sm text-[#a8b3a8] hover:text-[#f4eee0] hover:bg-white/5 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Swords className="w-4 h-4 text-cyan-400" />
              <span>{isEn ? 'Quick Match' : 'クイック対戦'}</span>
            </button>
          </div>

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
        )}

        {/* Online Multiplayer Lobby Modal */}
        <OnlineLobbyModal
          isOpen={isOnlineLobbyOpen}
          initialTab={lobbyInitialTab}
          initialRoomCode={lobbyInitialRoomCode}
          characterId={selectedCharId}
          onClose={handleCloseOnlineLobby}
          onStartMultiplayer={(session) => {
            setOnlineSession(session);
            setIsOnlineLobbyOpen(false);
            setViewMode('playing');
          }}
          lang={lang}
        />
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

        {/* Top Player (Seat 2 Toimen) Concealed Hand */}
        {Array.from({ length: seat2HandCount }, (_, idx) => (
          <img
            key={idx}
            alt=""
            width="35"
            height="60"
            src="/table-v2/backs/jade/tile-back-top.png"
            className="absolute max-w-none pointer-events-none drop-shadow-[0_4px_4px_rgba(2,6,4,0.4)]"
            style={{
              left: `${seat2StartX + idx * 37}px`,
              top: '84px',
              width: '35px',
              height: '60px',
            }}
          />
        ))}
        {seat2HasDrawn && (
          <img
            alt=""
            width="35"
            height="60"
            src="/table-v2/backs/jade/tile-back-top.png"
            className="absolute max-w-none pointer-events-none drop-shadow-[0_4px_4px_rgba(2,6,4,0.4)]"
            style={{
              left: `${seat2StartX - 37 - 10}px`,
              top: '84px',
              width: '35px',
              height: '60px',
            }}
          />
        )}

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
          {/* Top Wind Chip (Across / topSeat) */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '86.5px', top: '8px' }}
          >
            {formatSeatShort(SEAT_WINDS[topSeat], lang)}
            {activeTurn === topSeat && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] animate-pulse" />
            )}
          </div>

          {/* Left Wind Chip (Kamicha / leftSeat) */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '10px', top: '72px' }}
          >
            {formatSeatShort(SEAT_WINDS[leftSeat], lang)}
            {activeTurn === leftSeat && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] animate-pulse" />
            )}
          </div>

          {/* Right Wind Chip (Shimocha / rightSeat) */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '163px', top: '72px' }}
          >
            {formatSeatShort(SEAT_WINDS[rightSeat], lang)}
            {activeTurn === rightSeat && (
              <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] animate-pulse" />
            )}
          </div>

          {/* Bottom Wind Chip (You / bottomSeat) */}
          <div
            className="absolute w-[30px] h-[30px] rounded-md bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] text-[#1c1a16] font-serif font-bold text-[18px] flex items-center justify-center shadow-md"
            style={{ left: '86.5px', top: '138px' }}
          >
            {formatSeatShort(SEAT_WINDS[bottomSeat], lang)}
            {activeTurn === bottomSeat && (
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

        {/* Action Buttons (Riichi, Chi, Pon, Kan, Kyuushuu, Ron, Tsumo, Pass) above Turn Indicator */}
        {gameStatus === 'playing' && (
          <div
            className="absolute flex flex-col items-center gap-2 pointer-events-auto"
            style={{ left: '835.5px', top: '695px', transform: 'translateX(-50%)', minWidth: '472px', zIndex: 2000 }}
          >
            {/* Multi-option Chi / Pon / Kan picker */}
            {showChiPicker && availableActions.chi.length > 1 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[#0e1211]/95 border border-emerald-500/40 shadow-2xl">
                {availableActions.chi.map((opt) => (
                  <button
                    key={opt.meld}
                    type="button"
                    onClick={() => {
                      callChi(opt.meld);
                      setShowChiPicker(false);
                      soundManager.playCall();
                    }}
                    className="px-3 py-1 rounded-xl bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold font-mono cursor-pointer transition-all"
                  >
                    {opt.tiles.join(' ')}
                  </button>
                ))}
              </div>
            )}
            {showPengPicker && availableActions.peng.length > 1 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[#0e1211]/95 border border-cyan-500/40 shadow-2xl">
                {availableActions.peng.map((opt) => (
                  <button
                    key={opt.meld}
                    type="button"
                    onClick={() => {
                      callPeng(opt.meld);
                      setShowPengPicker(false);
                      soundManager.playCall();
                    }}
                    className="px-3 py-1 rounded-xl bg-cyan-600/80 hover:bg-cyan-500 text-white text-xs font-bold font-mono cursor-pointer transition-all"
                  >
                    {opt.tiles.join(' ')}
                  </button>
                ))}
              </div>
            )}
            {showGangPicker && availableActions.gang.length > 1 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[#0e1211]/95 border border-purple-500/40 shadow-2xl">
                {availableActions.gang.map((opt) => (
                  <button
                    key={opt.meld}
                    type="button"
                    onClick={() => {
                      callGang(opt.meld);
                      setShowGangPicker(false);
                      soundManager.playCall();
                    }}
                    className="px-3 py-1 rounded-xl bg-purple-600/80 hover:bg-purple-500 text-white text-xs font-bold font-mono cursor-pointer transition-all"
                  >
                    {opt.tiles[0]} ×4
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-center gap-3">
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
                    if (availableActions.chi.length === 1) {
                      callChi(availableActions.chi[0].meld);
                      soundManager.playCall();
                    } else {
                      setShowChiPicker((prev) => !prev);
                      setShowPengPicker(false);
                      setShowGangPicker(false);
                    }
                  }}
                  className="px-6 py-2 rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-black font-serif text-[17px] tracking-wider shadow-lg hover:brightness-110 transition-all cursor-pointer"
                >
                  {isEn ? 'Chi' : 'チー'}
                  {availableActions.chi.length > 1 ? ` (${availableActions.chi.length})` : ''}
                </button>
              )}

              {/* Pon Action */}
              {availableActions.peng && availableActions.peng.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (availableActions.peng.length === 1) {
                      callPeng(availableActions.peng[0].meld);
                      soundManager.playCall();
                    } else {
                      setShowPengPicker((prev) => !prev);
                      setShowChiPicker(false);
                      setShowGangPicker(false);
                    }
                  }}
                  className="px-6 py-2 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-black font-serif text-[17px] tracking-wider shadow-lg hover:brightness-110 transition-all cursor-pointer"
                >
                  {isEn ? 'Pon' : 'ポン'}
                  {availableActions.peng.length > 1 ? ` (${availableActions.peng.length})` : ''}
                </button>
              )}

              {/* Kan Action */}
              {availableActions.gang && availableActions.gang.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (availableActions.gang.length === 1) {
                      callGang(availableActions.gang[0].meld);
                      soundManager.playCall();
                    } else {
                      setShowGangPicker((prev) => !prev);
                      setShowChiPicker(false);
                      setShowPengPicker(false);
                    }
                  }}
                  className="px-6 py-2 rounded-full bg-gradient-to-r from-indigo-600 to-purple-500 text-white font-black font-serif text-[17px] tracking-wider shadow-lg hover:brightness-110 transition-all cursor-pointer"
                >
                  {isEn ? 'Kan' : 'カン'}
                  {availableActions.gang.length > 1 ? ` (${availableActions.gang.length})` : ''}
                </button>
              )}

              {/* Kyuushuu Kyuuhai (Nine Terminals) */}
              {availableActions.kyuushuu && (
                <button
                  type="button"
                  onClick={() => {
                    declareKyuushuu();
                    soundManager.playCall();
                  }}
                  className="px-5 py-2 rounded-full bg-gradient-to-r from-amber-600 to-orange-500 text-white font-black font-serif text-[15px] tracking-wider shadow-lg hover:brightness-110 transition-all cursor-pointer"
                >
                  {isEn ? 'Nine Terminals' : '九種九牌'}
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
                availableActions.pass ||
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
          </div>
        )}

        {/* Turn Pill (above player hand, only when discards <= 12 and not in Riichi selection) */}
        {gameStatus === 'playing' && !isRiichiMode && (discards[bottomSeat]?.length || 0) <= 12 && (
          <div
            className="absolute h-[35px] px-6 rounded-full bg-gradient-to-b from-[#141517] to-[#0e1011] border border-[#d4af6a]/30 shadow-lg flex items-center justify-center gap-2 select-none pointer-events-none"
            style={{ left: '835.5px', top: '742px', transform: 'translateX(-50%)', minWidth: '201px', zIndex: 1500 }}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#e04030] shadow-[0_0_8px_#ff6050] animate-pulse" />
            <span className="font-serif text-[16px] text-[#d4af6a] font-bold tracking-widest whitespace-nowrap drop-shadow">
              {isEn ? `${activeTurnWind} to play` : `${activeTurnWind}の手番`}
            </span>
          </div>
        )}

        {/* 4 Discard Rivers (Kawa - 河) with authentic pinwheel layout from riichimahjong.com */}
        {/* Bottom River (local player: bottomSeat) */}
        {(() => {
          const seatDiscards = discards[bottomSeat] || [];
          const riichiIdx = seatDiscards.findIndex((d) => d.isRiichi);
          const layout = calculateRowLayout(seatDiscards, riichiIdx, 556);
          const calledRects: { x: number; y: number; w: number; h: number }[] = [];

          return (
            <div className="pointer-events-none">
              {seatDiscards.map((dt, idx) => {
                const { off, sideways, row, w } = layout[idx];
                const tileX = 734 + off;
                const tileY = 560 + row * ROW_PITCH + (sideways ? TILE_H - SW_TILE_H : 0);
                const tileH = sideways ? SW_TILE_H : TILE_H;
                const isLast =
                  lastDiscard?.seat === bottomSeat &&
                  lastDiscard.tile === dt.tile &&
                  idx === seatDiscards.length - 1 &&
                  !dt.isCalled;

                if (dt.isCalled) {
                  calledRects.push({ x: tileX, y: tileY, w, h: tileH });
                  return null;
                }

                return (
                  <AtlasTile
                    key={idx}
                    tile={dt.tile}
                    variant="discard"
                    orient={sideways ? 90 : 0}
                    isSideways={sideways}
                    isLast={isLast}
                    style={{
                      position: 'absolute',
                      left: `${tileX}px`,
                      top: `${tileY}px`,
                      zIndex: 500 + Math.round(tileY),
                    }}
                  />
                );
              })}
              {calledRects.map((r, rIdx) => (
                <div
                  key={`called-0-${rIdx}`}
                  style={{
                    position: 'absolute',
                    left: `${r.x}px`,
                    top: `${r.y}px`,
                    width: `${r.w}px`,
                    height: `${r.h}px`,
                    borderRadius: '5px',
                    background: 'rgba(0, 0, 0, 0.16)',
                    boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.35)',
                    pointerEvents: 'none',
                    zIndex: 490,
                  }}
                />
              ))}
            </div>
          );
        })()}

        {/* Top River (topSeat) */}
        {(() => {
          const seatDiscards = discards[topSeat] || [];
          const riichiIdx = seatDiscards.findIndex((d) => d.isRiichi);
          const layout = calculateRowLayout(seatDiscards, riichiIdx, 471);
          const calledRects: { x: number; y: number; w: number; h: number }[] = [];

          return (
            <div className="pointer-events-none">
              {seatDiscards.map((dt, idx) => {
                const { off, sideways, row, w } = layout[idx];
                const tileX = 937 - off - w;
                const tileY = 276 - row * ROW_PITCH;
                const tileH = sideways ? SW_TILE_H : TILE_H;
                const isLast =
                  lastDiscard?.seat === topSeat &&
                  lastDiscard.tile === dt.tile &&
                  idx === seatDiscards.length - 1 &&
                  !dt.isCalled;

                if (dt.isCalled) {
                  calledRects.push({ x: tileX, y: tileY, w, h: tileH });
                  return null;
                }

                return (
                  <AtlasTile
                    key={idx}
                    tile={dt.tile}
                    variant="discard"
                    orient={sideways ? 270 : 180}
                    isSideways={sideways}
                    isLast={isLast}
                    style={{
                      position: 'absolute',
                      left: `${tileX}px`,
                      top: `${tileY}px`,
                      zIndex: 500 + Math.round(tileY),
                    }}
                  />
                );
              })}
              {calledRects.map((r, rIdx) => (
                <div
                  key={`called-2-${rIdx}`}
                  style={{
                    position: 'absolute',
                    left: `${r.x}px`,
                    top: `${r.y}px`,
                    width: `${r.w}px`,
                    height: `${r.h}px`,
                    borderRadius: '5px',
                    background: 'rgba(0, 0, 0, 0.16)',
                    boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.35)',
                    pointerEvents: 'none',
                    zIndex: 490,
                  }}
                />
              ))}
            </div>
          );
        })()}

        {/* Left River (leftSeat) */}
        {(() => {
          const seatDiscards = discards[leftSeat] || [];
          const riichiIdx = seatDiscards.findIndex((d) => d.isRiichi);
          const layout = calculateColLayout(seatDiscards, riichiIdx, 450);
          const calledRects: { x: number; y: number; w: number; h: number }[] = [];

          return (
            <div
              className="pointer-events-none"
              style={{
                position: 'absolute',
                left: '496.75px',
                top: '357px',
                transform: 'scale(0.85)',
                transformOrigin: 'top left',
                zIndex: 800,
              }}
            >
              {seatDiscards.map((dt, idx) => {
                const { off, riichi, col, h } = layout[idx];
                const tileX = 178 + col * -89 + (riichi ? (SW_TILE_W - TILE_W) / 2 : 0);
                const tileY = off;
                const tileW = riichi ? TILE_W : SW_TILE_W;
                const isLast =
                  lastDiscard?.seat === leftSeat &&
                  lastDiscard.tile === dt.tile &&
                  idx === seatDiscards.length - 1 &&
                  !dt.isCalled;

                if (dt.isCalled) {
                  calledRects.push({ x: tileX, y: tileY, w: tileW, h });
                  return null;
                }

                return (
                  <AtlasTile
                    key={idx}
                    tile={dt.tile}
                    variant="discard"
                    orient={riichi ? 0 : 90}
                    isSideways={!riichi}
                    isLast={isLast}
                    style={{
                      position: 'absolute',
                      left: `${tileX}px`,
                      top: `${tileY}px`,
                      zIndex: 500 + Math.round(tileY),
                    }}
                  />
                );
              })}
              {calledRects.map((r, rIdx) => (
                <div
                  key={`called-3-${rIdx}`}
                  style={{
                    position: 'absolute',
                    left: `${r.x}px`,
                    top: `${r.y}px`,
                    width: `${r.w}px`,
                    height: `${r.h}px`,
                    borderRadius: '5px',
                    background: 'rgba(0, 0, 0, 0.16)',
                    boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.35)',
                    pointerEvents: 'none',
                    zIndex: 490,
                  }}
                />
              ))}
            </div>
          );
        })()}

        {/* Right River (rightSeat) */}
        {(() => {
          const seatDiscards = discards[rightSeat] || [];
          const riichiIdx = seatDiscards.findIndex((d) => d.isRiichi);
          const layout = calculateColLayout(seatDiscards, riichiIdx, 455);
          const calledRects: { x: number; y: number; w: number; h: number }[] = [];

          return (
            <div
              className="pointer-events-none"
              style={{
                position: 'absolute',
                left: '949px',
                top: '292px',
                transform: 'scale(0.85)',
                transformOrigin: 'top left',
                zIndex: 800,
              }}
            >
              {seatDiscards.map((dt, idx) => {
                const { off, riichi, col, h } = layout[idx];
                const tileX = 0 + col * 89 + (riichi ? (SW_TILE_W - TILE_W) / 2 : 0);
                const tileY = 250 + SW_TILE_H - off - h;
                const tileW = riichi ? TILE_W : SW_TILE_W;
                const isLast =
                  lastDiscard?.seat === rightSeat &&
                  lastDiscard.tile === dt.tile &&
                  idx === seatDiscards.length - 1 &&
                  !dt.isCalled;

                if (dt.isCalled) {
                  calledRects.push({ x: tileX, y: tileY, w: tileW, h });
                  return null;
                }

                return (
                  <AtlasTile
                    key={idx}
                    tile={dt.tile}
                    variant="discard"
                    orient={riichi ? 0 : 270}
                    isSideways={!riichi}
                    isLast={isLast}
                    style={{
                      position: 'absolute',
                      left: `${tileX}px`,
                      top: `${tileY}px`,
                      zIndex: 500 + Math.round(tileY),
                    }}
                  />
                );
              })}
              {calledRects.map((r, rIdx) => (
                <div
                  key={`called-1-${rIdx}`}
                  style={{
                    position: 'absolute',
                    left: `${r.x}px`,
                    top: `${r.y}px`,
                    width: `${r.w}px`,
                    height: `${r.h}px`,
                    borderRadius: '5px',
                    background: 'rgba(0, 0, 0, 0.16)',
                    boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.35)',
                    pointerEvents: 'none',
                    zIndex: 490,
                  }}
                />
              ))}
            </div>
          );
        })()}

        {/* 4 Player Seat Chips (rotated relative to bottomSeat) */}
        {/* Bottom-Right: You (bottomSeat) */}
        <div
          className={`absolute flex flex-col items-center gap-1.5 p-3 rounded-2xl w-[152px] bg-gradient-to-b from-[#111415]/95 to-[#0a0c0d]/95 border transition-all duration-200 ${
            activeTurn === bottomSeat
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a]'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '1475px', top: '619px', zIndex: 50 }}
        >
          {/* Seat wind badge on corner */}
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {formatSeatShort(SEAT_WINDS[bottomSeat], lang)}
              {round.dealerIndex === bottomSeat && (
                <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#c8281c] shadow" />
              )}
            </div>
          </div>

          <div className="w-[84px] h-[84px] rounded-xl overflow-hidden bg-slate-900 border border-white/10 mt-1">
            <img
              src={getSeatAvatar(bottomSeat)}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-[14px] font-bold text-[#ecefe9] truncate max-w-full">
            {getSeatName(bottomSeat)}
          </span>
          <span className="text-[19px] font-black font-serif text-[#d4af6a] tabular-nums leading-none">
            {(scores[bottomSeat] ?? 25000).toLocaleString()}
          </span>
          {players[bottomSeat]?.isRiichi && (
            <span className="px-2 py-0.5 rounded-full bg-rose-600/90 border border-rose-300/60 text-[10px] font-black text-white tracking-wider shadow">
              {isEn ? 'RIICHI' : 'リーチ'}
            </span>
          )}
        </div>

        {/* Top-Right: Shimocha (rightSeat) */}
        <div
          className={`absolute flex flex-col items-center gap-1.5 p-3 rounded-2xl w-[152px] bg-gradient-to-b from-[#111415]/95 to-[#0a0c0d]/95 border transition-all duration-200 ${
            activeTurn === rightSeat
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a]'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '1475px', top: '214px', zIndex: 50 }}
        >
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {formatSeatShort(SEAT_WINDS[rightSeat], lang)}
              {round.dealerIndex === rightSeat && (
                <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#c8281c] shadow" />
              )}
            </div>
          </div>

          <div className="w-[84px] h-[84px] rounded-xl overflow-hidden bg-slate-900 border border-white/10 mt-1">
            <img
              src={getSeatAvatar(rightSeat)}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-[14px] font-bold text-[#ecefe9] truncate max-w-full">
            {getSeatName(rightSeat)}
          </span>
          <span className="text-[19px] font-black font-serif text-[#d4af6a] tabular-nums leading-none">
            {(scores[rightSeat] ?? 25000).toLocaleString()}
          </span>
          {players[rightSeat]?.isRiichi && (
            <span className="px-2 py-0.5 rounded-full bg-rose-600/90 border border-rose-300/60 text-[10px] font-black text-white tracking-wider shadow">
              {isEn ? 'RIICHI' : 'リーチ'}
            </span>
          )}
        </div>

        {/* Top-Left: Toimen (topSeat) */}
        <div
          className={`absolute flex flex-col items-center gap-1.5 p-3 rounded-2xl w-[152px] bg-gradient-to-b from-[#111415]/95 to-[#0a0c0d]/95 border transition-all duration-200 ${
            activeTurn === topSeat
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a]'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '43px', top: '134px', zIndex: 50 }}
        >
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {formatSeatShort(SEAT_WINDS[topSeat], lang)}
              {round.dealerIndex === topSeat && (
                <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#c8281c] shadow" />
              )}
            </div>
          </div>

          <div className="w-[84px] h-[84px] rounded-xl overflow-hidden bg-slate-900 border border-white/10 mt-1">
            <img
              src={getSeatAvatar(topSeat)}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-[14px] font-bold text-[#ecefe9] truncate max-w-full">
            {getSeatName(topSeat)}
          </span>
          <span className="text-[19px] font-black font-serif text-[#d4af6a] tabular-nums leading-none">
            {(scores[topSeat] ?? 25000).toLocaleString()}
          </span>
          {players[topSeat]?.isRiichi && (
            <span className="px-2 py-0.5 rounded-full bg-rose-600/90 border border-rose-300/60 text-[10px] font-black text-white tracking-wider shadow">
              {isEn ? 'RIICHI' : 'リーチ'}
            </span>
          )}
        </div>

        {/* Bottom-Left: Kamicha (leftSeat) */}
        <div
          className={`absolute flex flex-col items-center gap-1.5 p-3 rounded-2xl w-[152px] bg-gradient-to-b from-[#111415]/95 to-[#0a0c0d]/95 border transition-all duration-200 ${
            activeTurn === leftSeat
              ? 'border-[#d4af6a] shadow-[0_0_26px_rgba(212,175,106,0.35)] ring-1 ring-[#d4af6a]'
              : 'border-white/10 shadow-xl'
          }`}
          style={{ left: '43px', top: '364px', zIndex: 50 }}
        >
          <div className="absolute left-2 top-2">
            <div className="relative w-[30px] h-[30px] rounded-lg bg-gradient-to-b from-[#faf4e4] via-[#efe6d0] to-[#e2d5b8] shadow-md flex items-center justify-center font-serif text-[18px] font-bold text-[#1c1a16]">
              {formatSeatShort(SEAT_WINDS[leftSeat], lang)}
              {round.dealerIndex === leftSeat && (
                <span className="absolute -right-1 -top-1 w-2.5 h-2.5 rounded-full bg-[#c8281c] shadow" />
              )}
            </div>
          </div>

          <div className="w-[84px] h-[84px] rounded-xl overflow-hidden bg-slate-900 border border-white/10 mt-1">
            <img
              src={getSeatAvatar(leftSeat)}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
          <span className="text-[14px] font-bold text-[#ecefe9] truncate max-w-full">
            {getSeatName(leftSeat)}
          </span>
          <span className="text-[19px] font-black font-serif text-[#d4af6a] tabular-nums leading-none">
            {(scores[leftSeat] ?? 25000).toLocaleString()}
          </span>
          {players[leftSeat]?.isRiichi && (
            <span className="px-2 py-0.5 rounded-full bg-rose-600/90 border border-rose-300/60 text-[10px] font-black text-white tracking-wider shadow">
              {isEn ? 'RIICHI' : 'リーチ'}
            </span>
          )}
        </div>

        {/* Tenpai Waits Helper Badge (above Round Wind panel) */}
        {gameStatus === 'playing' && myHand.isTenpai && myHand.waits.length > 0 && (
          <div
            className="absolute w-[180px] rounded-xl bg-gradient-to-b from-emerald-950/95 to-[#0e1412]/95 border border-emerald-400/50 px-2.5 py-2 shadow-xl"
            style={{ left: '28px', top: '656px', zIndex: 120 }}
          >
            <div className="text-[11px] font-black text-emerald-300 tracking-wider mb-1.5 flex items-center justify-between">
              <span>{isEn ? 'TENPAI WAITS' : '聴牌・待ち牌'}</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="flex flex-wrap gap-1">
              {myHand.waits.slice(0, 6).map((w) => (
                <AtlasTile
                  key={w}
                  tile={w}
                  variant="dora"
                  style={{ width: '22px', height: '30px' }}
                />
              ))}
              {myHand.waits.length > 6 && (
                <span className="text-[11px] font-mono text-emerald-200 self-center ml-0.5">
                  +{myHand.waits.length - 6}
                </span>
              )}
            </div>
          </div>
        )}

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
              {roundWindName}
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

        {/* Riichi Discard Selection Prompt */}
        {gameStatus === 'playing' && isRiichiMode && (
          <div
            className="absolute px-5 py-1.5 rounded-full bg-gradient-to-r from-amber-500/95 to-yellow-500/95 text-[#1c1a16] font-black text-xs tracking-wider shadow-[0_0_20px_rgba(245,158,11,0.6)] pointer-events-none"
            style={{ left: '835.5px', top: '740px', transform: 'translateX(-50%)', zIndex: 2050 }}
          >
            {isEn
              ? 'RIICHI MODE: Click a highlighted tile to declare Riichi (or Pass to cancel)'
              : 'リーチ宣言：ハイライトされた牌を選択して打牌（パスで取消）'}
          </div>
        )}

        {/* Player's Hand Tiles */}
        <div
          className="absolute flex items-end select-none pointer-events-auto"
          style={{ left: '250px', top: '781px', zIndex: 100 }}
        >
          {/* Standing hand tiles (up to 13 tiles) */}
          {standingTiles.map((tile, idx) => {
            const isSelected = selectedTileIndex === idx;
            const isDisabledForAction =
              availableActions.canDiscard &&
              (isRiichiMode
                ? !availableActions.riichi.discardTiles.includes(tile)
                : availableActions.discardableTiles.length > 0 &&
                  !availableActions.discardableTiles.includes(tile));
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${idx * 73.2}px`,
                  top: '0px',
                  opacity: isDisabledForAction ? 0.42 : 1,
                  pointerEvents: isDisabledForAction ? 'none' : 'auto',
                  transition: 'opacity 120ms ease-out',
                }}
              >
                <AtlasTile
                  tile={tile}
                  variant="hand"
                  selected={isSelected || (isRiichiMode && !isDisabledForAction)}
                  tileIndex={idx}
                  onClick={() => handleTileClick(idx, tile)}
                />
              </div>
            );
          })}

          {/* Drawn 14th tile (separated by distinct gap) */}
          {drawnTile && (() => {
            const isDisabledForAction =
              availableActions.canDiscard &&
              (isRiichiMode
                ? !availableActions.riichi.discardTiles.includes(drawnTile)
                : availableActions.discardableTiles.length > 0 &&
                  !availableActions.discardableTiles.includes(drawnTile));
            return (
              <div
                style={{
                  position: 'absolute',
                  left: `${standingTiles.length * 73.2 + 18}px`,
                  top: '0px',
                  opacity: isDisabledForAction ? 0.42 : 1,
                  pointerEvents: isDisabledForAction ? 'none' : 'auto',
                  transition: 'opacity 120ms ease-out',
                }}
              >
                <AtlasTile
                  tile={drawnTile}
                  variant="hand"
                  selected={
                    selectedTileIndex === standingTiles.length ||
                    (isRiichiMode && !isDisabledForAction)
                  }
                  tileIndex={standingTiles.length}
                  onClick={() => handleTileClick(standingTiles.length, drawnTile)}
                />
              </div>
            );
          })()}
        </div>

        {/* Open Melds for all 4 rotated seats */}
        {melds[bottomSeat] && melds[bottomSeat].length > 0 && (
          <MeldHorizontal
            melds={melds[bottomSeat]}
            owner={bottomSeat}
            anchorX={1285}
            y={810}
            align="right"
            scale={0.78}
            orient={0}
          />
        )}

        {melds[topSeat] && melds[topSeat].length > 0 && (
          <MeldHorizontal
            melds={melds[topSeat]}
            owner={topSeat}
            anchorX={seat2StartX - 61}
            y={96}
            align="right"
            scale={0.78}
            orient={180}
          />
        )}

        {melds[rightSeat] && melds[rightSeat].length > 0 && (
          <MeldVertical
            melds={melds[rightSeat]}
            owner={rightSeat}
            x={1288}
            anchorY={168}
            grow="down"
            orient={270}
            scale={0.75}
            tiltDeg={-6}
          />
        )}

        {melds[leftSeat] && melds[leftSeat].length > 0 && (
          <MeldVertical
            melds={melds[leftSeat]}
            owner={leftSeat}
            x={317}
            anchorY={692}
            grow="up"
            orient={90}
            scale={0.75}
            tiltDeg={6}
          />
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

        {/* Room / Online Match Info Pill for Multiplayer */}
        {isMultiplayer && (
          <div
            className="absolute h-[40px] px-4 rounded-full bg-emerald-950/90 border border-emerald-500/50 shadow-[0_4px_16px_rgba(16,185,129,0.25)] text-emerald-300 flex items-center gap-2 text-[14px] font-bold"
            style={{ left: '190px', top: '22px' }}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            {onlineSession?.isQuickMatch ? (
              <span>{isEn ? 'Online Match' : 'オンライン対戦'}</span>
            ) : (
              <>
                <span>
                  {isEn ? 'Room:' : '部屋:'} <strong className="text-white font-mono">{onlineSession?.roomCode}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined' && onlineSession?.roomCode) {
                      const url = `${window.location.origin}${isEn ? '/en/play' : '/play'}?room=${encodeURIComponent(onlineSession.roomCode)}`;
                      navigator.clipboard?.writeText(url);
                    }
                  }}
                  className="ml-1 p-1 hover:text-white transition-colors cursor-pointer"
                  title={isEn ? 'Copy invite link' : '招待リンクをコピー'}
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        )}

        {/* Top-Right: Pause (single-player) & Settings Buttons */}
        {!isMultiplayer && gameStatus === 'playing' && (
          <button
            type="button"
            onClick={localTogglePause}
            aria-label={localIsPaused ? 'Resume' : 'Pause'}
            title={localIsPaused ? (isEn ? 'Resume' : '再開') : isEn ? 'Pause' : '一時停止'}
            className="absolute w-[40px] h-[40px] rounded-full bg-gradient-to-b from-[#1a1c1e] to-[#121415] border border-white/10 shadow-[0_6px_16px_rgba(0,0,0,0.5)] text-[#ddd6c6] hover:text-white hover:border-[#d4af6a]/50 flex items-center justify-center transition-all cursor-pointer"
            style={{ left: '1560px', top: '22px' }}
          >
            {localIsPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowSettingsModal(true)}
          aria-label="Settings"
          className="absolute w-[40px] h-[40px] rounded-full bg-gradient-to-b from-[#1a1c1e] to-[#121415] border border-white/10 shadow-[0_6px_16px_rgba(0,0,0,0.5)] text-[#ddd6c6] hover:text-white hover:border-[#d4af6a]/50 flex items-center justify-center transition-all cursor-pointer"
          style={{ left: '1610px', top: '22px' }}
        >
          <Settings className="w-5 h-5" />
        </button>

        {/* Paused Overlay (Single Player) */}
        {!isMultiplayer && localIsPaused && gameStatus === 'playing' && (
          <div className="absolute inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center z-[2500]">
            <div className="px-8 py-6 rounded-3xl bg-[#0f1715]/95 border border-[#d4af6a]/50 text-center space-y-4 shadow-2xl">
              <div className="text-2xl font-black font-serif text-[#f4eee0]">
                {isEn ? 'Game Paused' : '対局を一時停止中'}
              </div>
              <button
                type="button"
                onClick={localTogglePause}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af6a] to-[#e9cf92] text-[#1c1a16] font-bold flex items-center gap-2 mx-auto cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isEn ? 'Resume Match' : '対局を再開'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Multiplayer Disconnect / Error Banner */}
        {isMultiplayer && (multiplayerStatus === 'disconnected' || multiplayerStatus === 'error') && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[2600]">
            <div className="max-w-md w-full mx-4 px-7 py-6 rounded-3xl bg-[#131518] border border-rose-500/50 text-center space-y-4 shadow-2xl">
              <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
              <h3 className="text-xl font-black text-white">
                {isEn ? 'Connection Lost' : '通信が切断されました'}
              </h3>
              <p className="text-sm text-slate-300">
                {isEn
                  ? 'The WebRTC peer connection to the room was closed or encountered an error.'
                  : '対戦ルームとの通信接続が切断されました。ロビーに戻って再接続してください。'}
              </p>
              <button
                type="button"
                onClick={handleBack}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#d4af6a] to-[#e9cf92] text-[#1c1a16] font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isEn ? 'Return to Lobby' : 'ロビーへ戻る'}</span>
              </button>
            </div>
          </div>
        )}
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

              {/* Game Speed Toggle (Single Player) */}
              {!isMultiplayer && (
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
              )}

              {/* Restart Game */}
              <button
                type="button"
                onClick={() => {
                  if (onlineSession) {
                    onlineSession.leave();
                    setOnlineSession(null);
                  }
                  startNewGame({
                    gameType: selectedLength,
                    difficulty: selectedDifficulty,
                    turnDelayMs,
                    playerNames: allSeatChars.map((c, i) =>
                      i === 0 ? (isEn ? 'You' : 'あなた') : c.name[lang] || c.name.ja
                    ),
                    playerStyles: allSeatChars.map((c) => c.playStyle),
                    playerAvatars: allSeatChars.map((c) => c.avatar),
                  });
                  setShowSettingsModal(false);
                }}
                className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                <span>
                  {isMultiplayer
                    ? isEn
                      ? 'Leave & Start Solo Match'
                      : '退室してAI戦をやり直す'
                    : isEn
                    ? 'Restart Match'
                    : '対局を最初からやり直す'}
                </span>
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
          isMultiplayerGuest={isMultiplayer && !onlineSession?.isHost}
          onNextRound={nextRound}
          onRestartGame={() => {
            if (onlineSession) {
              onlineSession.leave();
              setOnlineSession(null);
            }
            startNewGame({
              gameType: selectedLength,
              difficulty: selectedDifficulty,
              turnDelayMs,
              playerNames: allSeatChars.map((c, i) =>
                i === 0 ? (isEn ? 'You' : 'あなた') : c.name[lang] || c.name.ja
              ),
              playerStyles: allSeatChars.map((c) => c.playStyle),
              playerAvatars: allSeatChars.map((c) => c.avatar),
            });
          }}
          lang={lang}
        />
      )}

      {/* Online Multiplayer Lobby Modal */}
      <OnlineLobbyModal
        isOpen={isOnlineLobbyOpen}
        initialTab={lobbyInitialTab}
        initialRoomCode={lobbyInitialRoomCode}
        characterId={selectedCharId}
        onClose={handleCloseOnlineLobby}
        onStartMultiplayer={(session) => {
          setOnlineSession(session);
          setIsOnlineLobbyOpen(false);
          setViewMode('playing');
        }}
        lang={lang}
      />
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
