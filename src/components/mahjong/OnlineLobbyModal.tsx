import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  Swords,
  Hash,
  Clock,
  Sparkles,
  Bot,
  User,
  Copy,
  Check,
  AlertCircle,
  X,
  Play,
  RotateCw,
  Share2,
  ShieldCheck,
  Radio,
  PlusCircle,
  LogIn,
} from 'lucide-react';
import { soundManager } from '../../lib/mahjong/sound';
import { CHARACTERS } from '../../lib/mahjong/characters';
import {
  createHostMultiplayerSession,
  createGuestMultiplayerSession,
  type PeerMultiplayerSession,
} from '../../lib/mahjong/peerMultiplayer';
import type {
  MatchmakeResponse,
  MultiplayerPlayer,
  MultiplayerRole,
  SeatName,
  RoomSlot,
} from '../../lib/mahjong/types';
import {
  formatSeatName,
  useMahjongLanguage,
  type MahjongLang,
} from '../../lib/mahjong/i18n';

type LobbyTab = 'quick' | 'create' | 'join';

function normalizeLobbyTab(tab?: string): LobbyTab {
  if (tab === 'join') return 'join';
  if (tab === 'create' || tab === 'private') return 'create';
  return 'quick';
}

interface OnlineLobbyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartMultiplayer: (session: PeerMultiplayerSession) => void;
  lang?: MahjongLang;
  initialTab?: LobbyTab | 'private';
  initialRoomCode?: string;
  characterId?: string;
}

const SEAT_ORDER: SeatName[] = ['東', '南', '西', '北'];

function generateRandomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let res = '';
  for (let i = 0; i < 4; i++) {
    res += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return res;
}

function extractRoomCode(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/[?&]room=([^&#\s]+)/i);
  const candidate = match ? decodeURIComponent(match[1]) : trimmed;
  return candidate.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 10);
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  isOpen,
  onClose,
  onStartMultiplayer,
  lang: propLang,
  initialTab,
  initialRoomCode,
  characterId = 'ren',
}) => {
  const mahjongContext = useMahjongLanguage();
  const lang: MahjongLang = propLang || mahjongContext.lang || 'ja';
  const isEn = lang === 'en';

  const [tab, setTab] = useState<LobbyTab>(() => normalizeLobbyTab(initialTab));
  const [playerName, setPlayerName] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return (
        localStorage.getItem('mahjong_username') ||
        (isEn ? 'Player' : 'プレイヤー')
      );
    }
    return isEn ? 'Player' : 'プレイヤー';
  });
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('mahjong_avatar') || characterId || 'ren';
    }
    return characterId || 'ren';
  });
  const [gameMode, setGameMode] = useState<'tonpuu' | 'hanchan'>('tonpuu');
  const [createRoomCode, setCreateRoomCode] = useState<string>(() => generateRandomRoomCode());
  const [joinRoomCode, setJoinRoomCode] = useState<string>(() => {
    if (initialRoomCode) return initialRoomCode.trim().toUpperCase();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      if (roomParam) return roomParam.trim().toUpperCase();
    }
    return '';
  });
  const privateRoomCode = tab === 'create' ? createRoomCode : joinRoomCode;
  const [isInvited, setIsInvited] = useState<boolean>(() => {
    if (initialRoomCode) return true;
    if (typeof window !== 'undefined') {
      return !!new URLSearchParams(window.location.search).get('room');
    }
    return false;
  });

  // Matchmaking status states
  const [matchingState, setMatchingState] = useState<
    'idle' | 'queuing' | 'matched' | 'connecting' | 'error'
  >('idle');
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [queuedSeconds, setQueuedSeconds] = useState<number>(0);
  const [playerCount, setPlayerCount] = useState<number>(1);
  const [matchData, setMatchData] = useState<MatchmakeResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [isHost, setIsHost] = useState<boolean>(true);
  const [roomSlots, setRoomSlots] = useState<RoomSlot[]>([]);

  // Poll timer and countdown ref
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const matchSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPlayerCountRef = useRef<number>(1);
  const peerIdRef = useRef<string>(`peer_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`);

  // React to prop changes
  useEffect(() => {
    if (initialTab) {
      setTab(normalizeLobbyTab(initialTab));
    }
  }, [initialTab]);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinRoomCode(initialRoomCode.trim().toUpperCase());
      setTab('join');
      setIsInvited(true);
    }
  }, [initialRoomCode]);

  // Detect ?room= query param from URL on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      const modeParam = params.get('mode');
      if (roomParam) {
        setJoinRoomCode(roomParam.trim().toUpperCase());
        setTab('join');
        setIsInvited(true);
      }
      if (modeParam === 'hanchan' || modeParam === 'tonpuu') {
        setGameMode(modeParam);
      }
    }
  }, []);

  // Cleanup on unmount or close
  useEffect(() => {
    if (!isOpen) {
      stopPolling();
    }
    return () => {
      stopPolling();
    };
  }, [isOpen]);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (matchSuccessTimerRef.current) {
      clearTimeout(matchSuccessTimerRef.current);
      matchSuccessTimerRef.current = null;
    }
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPlayerName(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mahjong_username', val);
    }
  };

  const handleAvatarSelect = (id: string) => {
    soundManager.playTileClick();
    setSelectedAvatarId(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mahjong_avatar', id);
    }
  };

  // 1. START MATCHMAKING (QUICK OR PRIVATE)
  const handleStartMatchmaking = async (customRoomCode?: string) => {
    soundManager.playTileClick();
    setErrorMessage(null);
    setMatchingState('queuing');
    setQueuedSeconds(0);
    setPlayerCount(1);
    lastPlayerCountRef.current = 1;
    peerIdRef.current = `peer_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const effectiveRoomCode =
      customRoomCode !== undefined
        ? customRoomCode
        : tab !== 'quick'
        ? privateRoomCode.trim().toUpperCase()
        : undefined;

    try {
      const res = await fetch('/api/mahjong-matchmake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          playerId: peerIdRef.current,
          playerName: playerName.trim() || 'プレイヤー',
          avatarId: selectedAvatarId,
          gameMode,
          roomCode: effectiveRoomCode,
          peerId: peerIdRef.current,
        }),
      });

      const data: MatchmakeResponse = await res.json();

      if (data.status === 'error') {
        setMatchingState('error');
        setErrorMessage(data.message || 'マッチングエラーが発生しました');
        return;
      }

      if (data.status === 'matched') {
        handleMatchSuccess(data);
        return;
      }

      if (data.status === 'queued' && data.ticketId) {
        setTicketId(data.ticketId);
        const initialCount = data.playerCount || 1;
        setPlayerCount(initialCount);
        lastPlayerCountRef.current = initialCount;
        if (data.gameMode === 'tonpuu' || data.gameMode === 'hanchan') {
          setGameMode(data.gameMode);
        }
        if (typeof data.isHost === 'boolean') {
          setIsHost(data.isHost);
        }
        if (data.roomSlots) {
          setRoomSlots(data.roomSlots);
        }
        startPolling(data.ticketId);
      }
    } catch (err: any) {
      setMatchingState('error');
      setErrorMessage(err?.message || '通信エラーが発生しました');
    }
  };

  // 2. START POLLING QUEUE STATUS
  const startPolling = (currentTicketId: string) => {
    stopPolling();

    // 1-second interval for local countdown display (Quick Match ONLY)
    if (tab === 'quick') {
      countdownTimerRef.current = setInterval(() => {
        setQueuedSeconds((prev) => prev + 1);
      }, 1000);
    }

    // 1.2-second polling interval for responsive player-join updates
    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/mahjong-matchmake?action=poll&ticketId=${encodeURIComponent(currentTicketId)}`
        );
        const data: MatchmakeResponse = await res.json();

        if (data.status === 'matched') {
          stopPolling();
          handleMatchSuccess(data);
        } else if (data.status === 'queued') {
          if (data.playerCount) {
            if (data.playerCount > lastPlayerCountRef.current) {
              soundManager.playTileClick();
            }
            lastPlayerCountRef.current = data.playerCount;
            setPlayerCount(data.playerCount);
          }
          if (data.gameMode === 'tonpuu' || data.gameMode === 'hanchan') {
            setGameMode(data.gameMode);
          }
          if (typeof data.queuedSeconds === 'number') {
            setQueuedSeconds(data.queuedSeconds);
          }
          if (typeof data.isHost === 'boolean') {
            setIsHost(data.isHost);
          }
          if (data.roomSlots) {
            setRoomSlots(data.roomSlots);
          }
        } else if (data.status === 'canceled') {
          stopPolling();
          setMatchingState('idle');
        }
      } catch (err) {
        console.warn('Matchmaking poll warning:', err);
      }
    }, 1200);
  };

  // 3. CANCEL MATCHMAKING
  const handleCancelMatchmaking = async () => {
    soundManager.playTileClick();
    stopPolling();
    if (ticketId) {
      try {
        await fetch('/api/mahjong-matchmake', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'cancel',
            ticketId,
          }),
        });
      } catch {}
    }
    setMatchingState('idle');
    setTicketId(null);
    setRoomSlots([]);
    setIsHost(true);
  };

  // 4. PRIVATE ROOM BOT & START CONTROLS (HOST ONLY)
  const handleAddBot = async (seatIndex?: number) => {
    if (!ticketId) return;
    soundManager.playTileClick();
    try {
      const res = await fetch('/api/mahjong-matchmake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_bot',
          ticketId,
          ...(typeof seatIndex === 'number' ? { seatIndex } : {}),
        }),
      });
      const data: MatchmakeResponse = await res.json();
      if (data.roomSlots) {
        setRoomSlots(data.roomSlots);
      }
      if (data.playerCount) {
        setPlayerCount(data.playerCount);
      }
      if (typeof data.isHost === 'boolean') {
        setIsHost(data.isHost);
      }
    } catch (err) {
      console.error('Failed to add bot:', err);
    }
  };

  const handleRemoveBot = async (seatIndex?: number) => {
    if (!ticketId) return;
    soundManager.playTileClick();
    try {
      const res = await fetch('/api/mahjong-matchmake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'remove_bot',
          ticketId,
          ...(typeof seatIndex === 'number' ? { seatIndex } : {}),
        }),
      });
      const data: MatchmakeResponse = await res.json();
      if (data.roomSlots) {
        setRoomSlots(data.roomSlots);
      }
      if (data.playerCount) {
        setPlayerCount(data.playerCount);
      }
      if (typeof data.isHost === 'boolean') {
        setIsHost(data.isHost);
      }
    } catch (err) {
      console.error('Failed to remove bot:', err);
    }
  };

  const handleStartPrivateGame = async () => {
    if (!ticketId) return;
    soundManager.playTileClick();
    try {
      const res = await fetch('/api/mahjong-matchmake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start_game',
          ticketId,
        }),
      });
      const data: MatchmakeResponse = await res.json();
      if (data.status === 'matched') {
        stopPolling();
        handleMatchSuccess(data);
      }
    } catch (err) {
      console.error('Failed to start game:', err);
    }
  };

  const handleForceStartBots = handleStartPrivateGame;

  // 5. MATCH FOUND & P2P WEBRTC CONNECTION SETUP
  const handleMatchSuccess = async (data: MatchmakeResponse) => {
    soundManager.playRiichi();
    setMatchData(data);
    setMatchingState('matched');

    // Show matched fanfare screen briefly, then connect WebRTC
    if (matchSuccessTimerRef.current) clearTimeout(matchSuccessTimerRef.current);
    matchSuccessTimerRef.current = setTimeout(async () => {
      matchSuccessTimerRef.current = null;
      setMatchingState('connecting');
      try {
        let session: PeerMultiplayerSession;
        const isQuick = Boolean(data.isQuickMatch || tab === 'quick');
        if (data.role === 'host') {
          session = await createHostMultiplayerSession({
            roomCode: data.roomCode || 'ROOM',
            players: data.players || [],
            gameMode: data.gameMode || 'tonpuu',
            hostPeerId: data.hostPeerId || peerIdRef.current,
            mySeatIndex: data.seatIndex,
            isQuickMatch: isQuick,
            seatNodes: data.seatNodes,
          });
        } else {
          session = await createGuestMultiplayerSession({
            roomCode: data.roomCode || 'ROOM',
            seatIndex: data.seatIndex ?? 1,
            hostPeerId: data.hostPeerId || '',
            ticketId: data.ticketId || '',
            players: data.players || [],
            gameMode: data.gameMode || 'tonpuu',
            isQuickMatch: isQuick,
          });
        }

        // Ready! Launch table and pass session
        onStartMultiplayer(session);
        onClose();
      } catch (err: any) {
        console.error('Peer connection setup error:', err);
        setMatchingState('error');
        const detail = err?.message ? ` (${err.message})` : '';
        setErrorMessage(
          isEn
            ? `Failed to initialize connection. Please try again.${detail}`
            : `接続の初期化に失敗しました。再試行してください。${detail}`
        );
      }
    }, 2200);
  };

  const copyRoomCode = () => {
    if (tab !== 'quick' && privateRoomCode) {
      soundManager.playTileClick();
      navigator.clipboard?.writeText(privateRoomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const copyInviteLink = async () => {
    if (typeof window !== 'undefined' && privateRoomCode) {
      soundManager.playTileClick();
      const code = privateRoomCode.trim().toUpperCase();
      const origin = window.location.origin;
      const langPrefix = isEn ? '/en' : '';
      const url = `${origin}${langPrefix}/play?room=${encodeURIComponent(code)}&mode=${gameMode}`;

      let copied = false;
      if (navigator?.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(url);
          copied = true;
        } catch {}
      }

      if (!copied) {
        try {
          const textArea = document.createElement('textarea');
          textArea.value = url;
          textArea.style.position = 'fixed';
          textArea.style.opacity = '0';
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          copied = document.execCommand('copy');
          document.body.removeChild(textArea);
        } catch (e) {
          console.error('Fallback copy failed:', e);
        }
      }

      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto bg-[#071913]/75 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] rounded-3xl bg-[#0c231b]/95 border border-[#dfbf7c]/30 shadow-2xl shadow-black/70 overflow-hidden font-sans text-[#e6efe9] flex flex-col">
        {/* Glow Header Accent */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#b8924a] via-[#ebd497] to-[#b8924a] z-10" />

        {/* Modal Header */}
        <div className="px-5 sm:px-6 pt-6 pb-4 border-b border-[#dfbf7c]/15 bg-[#091c15]/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#d4af6a] via-[#ebd497] to-[#b8924a] flex items-center justify-center text-[#17140b] shadow-lg shadow-black/40 border border-[#fff4d1]/40">
              <Swords className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-lg text-[#f4eee0] font-['Zen_Maru_Gothic',serif] tracking-wide">
                  {isEn ? 'Online Multiplayer (4-Player)' : 'オンライン対戦（4人麻雀）'}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-[#dfbf7c]/15 border border-[#dfbf7c]/40 text-[10px] font-bold text-[#ebd497]">
                  P2P WebRTC
                </span>
              </div>
              <p className="text-xs text-[#a8b3a8] mt-0.5">
                {isEn
                  ? 'No registration needed · Real-time 4-player cyber mahjong engine'
                  : '登録不要・電脳麻将エンジンによるリアルタイム4人ネット対局'}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              handleCancelMatchmaking();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/15 hover:bg-white/[0.12] hover:border-[#dfbf7c]/40 text-[#a8b3a8] hover:text-[#f4eee0] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1 min-h-0">
          {/* =================================================================
              VIEW 1: QUEUING VIEW (PRIVATE ROOM LOBBY vs QUICK MATCH RADAR)
              ================================================================= */}
          {matchingState === 'queuing' ? (
            tab !== 'quick' ? (
              /* =============================================================
                 PRIVATE ROOM LOBBY (HOST CONTROLS, 4 SEAT SLOTS, BOT OPTIONS)
                 ============================================================= */
              <div className="py-2 flex flex-col space-y-5">
                {/* Room Info Header */}
                <div className="p-4 rounded-2xl bg-[#091c15]/80 border border-[#dfbf7c]/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg shadow-black/40">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-[#a8b3a8] uppercase tracking-wider">
                        {isEn ? 'Private Room' : 'ルーム対局'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#dfbf7c]/15 text-[#ebd497] text-[10px] font-bold border border-[#dfbf7c]/35">
                        {gameMode === 'tonpuu' ? (isEn ? 'East Round' : '東風戦') : (isEn ? 'Full Match' : '半荘戦')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#a8b3a8]">{isEn ? 'Room Code:' : '部屋コード:'}</span>
                      <span className="text-xl font-black font-mono tracking-widest px-2.5 py-0.5 rounded-lg bg-[#071510] border border-[#dfbf7c]/30 text-[#ebd497]">
                        {privateRoomCode}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={copyInviteLink}
                      className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-[#dfbf7c]/15 hover:bg-[#dfbf7c]/25 border border-[#dfbf7c]/40 text-[#ebd497] hover:text-[#f4eee0] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{isEn ? 'Link Copied!' : '招待リンクコピー済'}</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Copy Invite Link' : '招待リンクをコピー'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Section Title & Seat Counter */}
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#dfbf7c]" />
                    <span className="text-xs font-bold text-[#f4eee0]">
                      {isEn ? 'Player Seats' : '参加メンバー・座席'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[#e6efe9] text-[11px] font-mono font-bold">
                      {roomSlots.filter((s) => s.type !== 'empty').length || playerCount}/4
                    </span>
                  </div>

                  {isHost && (
                    <span className="text-[11px] text-[#dfbf7c] font-medium">
                      {isEn ? 'You are Host' : 'あなたが卓主（ホスト）です'}
                    </span>
                  )}
                </div>

                {/* 4 Player Slots Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(roomSlots.length === 4
                    ? roomSlots
                    : SEAT_ORDER.map((seatName, i) => ({
                        seatIndex: i,
                        seatName,
                        type: i === 0 ? ('human' as const) : ('empty' as const),
                        playerName: i === 0 ? playerName : '',
                        isHost: i === 0,
                        isMe: i === 0,
                      }))
                  ).map((slot, idx) => {
                    const isCurrentMe = slot.isMe;

                    return (
                      <div
                        key={idx}
                        className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          slot.type === 'human'
                            ? isCurrentMe
                              ? 'bg-[#dfbf7c]/15 border-[#dfbf7c] shadow-[0_0_15px_rgba(223,191,124,0.2)] ring-1 ring-[#dfbf7c]/40'
                              : 'bg-white/[0.04] border-white/15'
                            : slot.type === 'bot'
                            ? 'bg-[#1a4938]/40 border-emerald-500/35'
                            : 'bg-[#081913]/50 border-dashed border-white/10 text-[#a8b3a8]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Seat Wind Badge */}
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 shadow-inner ${
                              slot.type === 'human'
                                ? 'bg-[#dfbf7c]/20 border border-[#dfbf7c]/45 text-[#ebd497]'
                                : slot.type === 'bot'
                                ? 'bg-emerald-900/50 border border-emerald-500/40 text-emerald-300'
                                : 'bg-white/[0.04] border border-white/10 text-[#a8b3a8]/60'
                            }`}
                          >
                            {formatSeatName(slot.seatName, lang)}
                          </div>

                          {/* Slot Details */}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-[#f4eee0] truncate max-w-[130px]">
                                {slot.type === 'empty'
                                  ? isEn
                                    ? 'Open Seat'
                                    : '空席'
                                  : slot.playerName}
                              </span>
                              {slot.isHost && (
                                <span className="px-1.5 py-0.5 rounded bg-[#dfbf7c]/20 border border-[#dfbf7c]/45 text-[9px] font-bold text-[#ebd497]">
                                  {isEn ? 'Host' : 'ホスト'}
                                </span>
                              )}
                              {isCurrentMe && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-bold text-emerald-300">
                                  {isEn ? 'You' : 'あなた'}
                                </span>
                              )}
                            </div>

                            <div className="text-[11px] text-[#a8b3a8] mt-0.5 flex items-center gap-1.5">
                              {slot.type === 'human' ? (
                                <span className="flex items-center gap-1 text-emerald-400 font-medium">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  {isEn ? 'Ready' : '待機中'}
                                </span>
                              ) : slot.type === 'bot' ? (
                                <span className="flex items-center gap-1 text-emerald-300 font-medium">
                                  <Bot className="w-3 h-3 text-emerald-400" />
                                  {isEn ? 'AI Bot' : 'AIボット'}
                                </span>
                              ) : (
                                <span className="text-[#a8b3a8]/70">
                                  {isEn ? 'Waiting for player...' : '参加者を待っています...'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Slot Actions */}
                        <div>
                          {slot.type === 'empty' && isHost && (
                            <button
                              type="button"
                              onClick={() => handleAddBot(slot.seatIndex)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#1a4938]/60 hover:bg-[#1a4938] border border-emerald-500/35 text-emerald-200 hover:text-white text-xs font-bold transition-all flex items-center gap-1 cursor-pointer active:scale-95"
                              title={isEn ? 'Add AI Bot to this seat' : 'この席にAIボットを追加'}
                            >
                              <Bot className="w-3.5 h-3.5" />
                              <span>{isEn ? '+ Add Bot' : '+ AI追加'}</span>
                            </button>
                          )}
                          {slot.type === 'bot' && isHost && (
                            <button
                              type="button"
                              onClick={() => handleRemoveBot(slot.seatIndex)}
                              className="w-7 h-7 rounded-lg bg-white/[0.04] hover:bg-red-950/60 border border-white/15 hover:border-red-500/50 text-[#a8b3a8] hover:text-red-300 flex items-center justify-center transition-all cursor-pointer active:scale-95"
                              title={isEn ? 'Remove AI Bot' : 'AIボットを解除'}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Host Controls or Guest Status */}
                <div className="pt-2 space-y-3">
                  {isHost ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row items-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleStartPrivateGame}
                          className="w-full sm:flex-1 py-3 px-5 rounded-2xl bg-gradient-to-r from-[#d4af6a] via-[#e9cf92] to-[#d4af6a] hover:from-[#e9cf92] hover:to-[#d4af6a] text-[#17140b] font-black text-sm shadow-[0_8px_25px_rgba(212,175,106,0.3)] hover:shadow-[0_12px_30px_rgba(212,175,106,0.45)] border border-[#fff4d1]/40 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>
                            {roomSlots.filter((s) => s.type !== 'empty').length === 4
                              ? isEn
                                ? 'Start Match (4 Players Ready)'
                                : '対局を開始する（4人準備完了）'
                              : isEn
                              ? 'Start Match (Fill Remaining with AI)'
                              : '対局を開始する（残りをAIで埋める）'}
                          </span>
                        </button>

                        {roomSlots.filter((s) => s.type !== 'empty').length < 4 && (
                          <button
                            type="button"
                            onClick={() => handleAddBot()}
                            className="w-full sm:w-auto py-3 px-4 rounded-2xl bg-[#1a4938]/60 hover:bg-[#1a4938] border border-emerald-500/35 text-emerald-200 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                          >
                            <Bot className="w-4 h-4" />
                            <span>{isEn ? '+ Add Bot' : '+ AIボットを追加'}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] text-[#a8b3a8]">
                          {isEn
                            ? 'Host controls: Start the game whenever ready.'
                            : 'ホスト権限: 友達が揃うか、残りをAIで埋めていつでも開始できます。'}
                        </span>
                        <button
                          type="button"
                          onClick={handleCancelMatchmaking}
                          className="text-[11px] text-[#a8b3a8] hover:text-red-300 hover:underline cursor-pointer transition-colors"
                        >
                          {isEn ? 'Cancel Room' : 'ルームを解散する'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-[#091c15]/70 border border-[#dfbf7c]/20 flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-[#dfbf7c]/15 border border-[#dfbf7c]/35 flex items-center justify-center text-[#ebd497]">
                          <RotateCw className="w-4 h-4 animate-spin text-[#dfbf7c]" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#f4eee0]">
                            {isEn ? 'Waiting for Host...' : 'ホストの対局開始を待っています...'}
                          </div>
                          <div className="text-[11px] text-[#a8b3a8]">
                            {isEn
                              ? 'The room host will start the match once everyone is ready.'
                              : 'ホスト（卓主）が対局開始ボタンを押すとゲームが始まります。'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleCancelMatchmaking}
                        className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[#e6efe9] hover:text-white text-xs font-bold transition-all cursor-pointer"
                      >
                        {isEn ? 'Leave Room' : 'ルームを退出'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* =============================================================
                 QUICK MATCH RADAR VIEW (ORGANIC LIVE MATCHMAKING)
                 ============================================================= */
              <div className="py-4 flex flex-col items-center justify-center text-center space-y-5">
                {/* Animated Radar Pulse Visual */}
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-[#dfbf7c]/25 animate-ping" />
                  <div className="absolute inset-2 rounded-full border border-[#dfbf7c]/40 animate-pulse" />
                  <div className="absolute inset-5 rounded-full bg-gradient-to-tr from-[#113327] to-[#1a4938] border border-[#dfbf7c]/50 flex items-center justify-center shadow-lg shadow-black/50">
                    <Radio className="w-7 h-7 text-[#ebd497] animate-spin" />
                  </div>
                </div>

                {/* Status Text & Player Count */}
                <div className="space-y-2 w-full">
                  <div className="text-xs font-black text-[#dfbf7c] uppercase tracking-widest flex items-center justify-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#dfbf7c] animate-ping" />
                    {isEn ? 'Matchmaking' : 'マッチング中'}
                  </div>

                  <div className="text-xl sm:text-2xl font-black text-[#f4eee0] font-['Zen_Maru_Gothic',serif]">
                    {isEn ? 'Finding players... ' : 'プレイヤーを探しています... '}
                    <span className="text-[#ebd497] font-mono">
                      {playerCount}/4
                    </span>
                  </div>

                  {/* Elapsed Wait Time */}
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#091c15] border border-[#dfbf7c]/25 text-xs font-mono text-[#e6efe9]">
                    <Clock className="w-3.5 h-3.5 text-[#dfbf7c]" />
                    {isEn ? 'Wait Time:' : '経過時間:'}{' '}
                    <strong className="text-[#f4eee0]">{queuedSeconds}s</strong>
                  </div>
                </div>

                {/* Live 4-Seat Table Lobby Cards */}
                <div className="grid grid-cols-2 gap-2.5 w-full text-left">
                  {(roomSlots.length === 4
                    ? roomSlots
                    : SEAT_ORDER.map((seatName, i) => ({
                        seatIndex: i,
                        seatName,
                        type: i === 0 ? ('human' as const) : ('empty' as const),
                        playerName: i === 0 ? playerName : '',
                        image: `/characters/${selectedAvatarId}/idle.webp`,
                        isMe: i === 0,
                      }))
                  ).map((slot, idx) => {
                    const isFilled = slot.type !== 'empty';
                    return (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-2xl border transition-all duration-300 flex items-center gap-2.5 ${
                          isFilled
                            ? slot.isMe
                              ? 'bg-[#dfbf7c]/15 border-[#dfbf7c] ring-1 ring-[#dfbf7c]/40 shadow-sm'
                              : 'bg-white/[0.05] border-white/15 shadow-sm animate-fadeIn'
                            : 'bg-[#081913]/50 border-dashed border-white/10'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-xl overflow-hidden bg-[#071510] border border-white/10 shrink-0 flex items-center justify-center">
                          {isFilled ? (
                            <img
                              src={slot.image || '/characters/ren/idle.webp'}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-[#a8b3a8]/50 animate-pulse" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#dfbf7c]/15 border border-[#dfbf7c]/30 text-[#ebd497] shrink-0">
                              {formatSeatName(slot.seatName, lang)}
                            </span>
                            <span className="font-bold text-xs text-[#f4eee0] truncate">
                              {isFilled
                                ? slot.playerName
                                : isEn
                                ? 'Searching...'
                                : '待機中...'}
                            </span>
                          </div>
                          <div className="text-[10px] mt-0.5 flex items-center gap-1">
                            {isFilled ? (
                              <span className="text-emerald-400 font-medium flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                {slot.isMe
                                  ? isEn
                                    ? 'You · Ready'
                                    : 'あなた・準備完了'
                                  : isEn
                                  ? 'Joined'
                                  : '参加済'}
                              </span>
                            ) : (
                              <span className="text-[#a8b3a8]/70">
                                {isEn ? 'Open seat' : '空席'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Subtle Matchmaking Info */}
                <div className="max-w-md px-4 py-2 rounded-2xl bg-[#091c15]/70 border border-[#dfbf7c]/15 text-center text-xs text-[#a8b3a8] leading-relaxed">
                  {isEn
                    ? 'The table will start automatically as soon as all 4 seats are filled.'
                    : '4人のプレイヤーが揃い次第、自動的に対局が開始されます。'}
                </div>

                {/* Cancel Button */}
                <button
                  onClick={handleCancelMatchmaking}
                  className="px-6 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[#e6efe9] hover:text-white text-xs font-bold transition-all cursor-pointer"
                >
                  {isEn ? 'Cancel Matchmaking' : 'マッチングをキャンセル'}
                </button>
              </div>
            )
          ) : matchingState === 'matched' || matchingState === 'connecting' ? (
            /* =================================================================
               VIEW 2: MATCH FOUND & 4-SEAT ASSIGNMENT PRESENTATION
               ================================================================= */
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-6">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#d4af6a] via-[#ebd497] to-[#b8924a] flex items-center justify-center text-[#17140b] shadow-xl shadow-black/40 border border-[#fff4d1]/40 animate-bounce">
                <Sparkles className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <h4 className="text-2xl font-black text-[#f4eee0] font-['Zen_Maru_Gothic',serif] tracking-wide">
                  {isEn ? 'Match Found!' : '対局が成立しました！'}
                </h4>
                <p className="text-xs text-[#ebd497]">
                  {matchingState === 'connecting'
                    ? isEn
                      ? 'Establishing P2P WebRTC session...'
                      : '卓権限とWebRTC P2P接続を確立中...'
                    : isEn
                    ? 'Assigned seats (East, South, West, North)'
                    : '座席（東・南・西・北）を割り当てました'}
                </p>
              </div>

              {/* 4 Assigned Seats Presentation */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full">
                {(matchData?.players || []).map((p, idx) => {
                  const isQuick = Boolean(matchData?.isQuickMatch || tab === 'quick');
                  const isMe = p.seatIndex === matchData?.seatIndex;
                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 transition-all ${
                        isQuick
                          ? isMe
                            ? 'bg-[#dfbf7c]/15 border-[#dfbf7c] ring-1 ring-[#dfbf7c]/40'
                            : 'bg-white/[0.04] border-white/15'
                          : p.role === 'host'
                          ? 'bg-[#dfbf7c]/15 border-[#dfbf7c] ring-1 ring-[#dfbf7c]/40'
                          : 'bg-white/[0.04] border-white/15'
                      }`}
                    >
                      <div className="w-7 h-7 rounded-lg bg-[#dfbf7c]/15 border border-[#dfbf7c]/35 flex items-center justify-center text-xs font-black text-[#ebd497]">
                        {formatSeatName(p.seatName || SEAT_ORDER[idx], lang)}
                      </div>
                      {p.image && (
                        <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#071510] border border-white/10">
                          <img src={p.image} alt="" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <span className="font-bold text-xs text-[#f4eee0] truncate max-w-[100px]">
                        {p.playerName}
                      </span>
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                          isQuick
                            ? isMe
                              ? 'bg-[#dfbf7c]/20 text-[#ebd497] border border-[#dfbf7c]/40'
                              : 'bg-white/[0.06] text-[#e6efe9] border border-white/15'
                            : p.isHuman
                            ? 'bg-[#dfbf7c]/20 text-[#ebd497] border border-[#dfbf7c]/40'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                        }`}
                      >
                        {isQuick
                          ? isMe
                            ? isEn
                              ? 'You'
                              : 'あなた'
                            : isEn
                            ? 'Player'
                            : 'プレイヤー'
                          : p.role === 'host'
                          ? isEn
                            ? 'Host'
                            : 'ホスト (卓主)'
                          : p.isHuman
                          ? isEn
                            ? 'Player'
                            : 'プレイヤー'
                          : isEn
                          ? 'AI Bot'
                          : 'AIボット'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 text-xs text-[#a8b3a8] font-mono">
                <RotateCw className="w-3.5 h-3.5 animate-spin text-[#dfbf7c]" />
                {isEn ? 'Connecting to game table...' : '対局卓へ移動中...'}
              </div>
            </div>
          ) : (
            /* =================================================================
               VIEW 3: LOBBY CONFIGURATION (QUICK / CREATE / JOIN TABS)
               ================================================================= */
            <div className="space-y-6">
              {/* Tab Selector */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#081913] border border-[#dfbf7c]/20 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setTab('quick')}
                  className={`py-2 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'quick'
                      ? 'bg-gradient-to-r from-[#d4af6a] via-[#e9cf92] to-[#d4af6a] text-[#17140b] font-black shadow-md'
                      : 'text-[#a8b3a8] hover:text-[#f4eee0]'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isEn ? 'Quick Match' : 'クイック対戦'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('create')}
                  className={`py-2 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'create'
                      ? 'bg-gradient-to-r from-[#d4af6a] via-[#e9cf92] to-[#d4af6a] text-[#17140b] font-black shadow-md'
                      : 'text-[#a8b3a8] hover:text-[#f4eee0]'
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isEn ? 'Create Room' : 'ルーム作成'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('join')}
                  className={`py-2 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    tab === 'join'
                      ? 'bg-gradient-to-r from-[#d4af6a] via-[#e9cf92] to-[#d4af6a] text-[#17140b] font-black shadow-md'
                      : 'text-[#a8b3a8] hover:text-[#f4eee0]'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isEn ? 'Join Room' : 'ルーム参加'}</span>
                </button>
              </div>

              {/* Invited Room Banner */}
              {tab === 'join' && isInvited && joinRoomCode && (
                <div className="p-3 rounded-2xl bg-[#dfbf7c]/15 border border-[#dfbf7c]/40 text-[#f4eee0] text-xs flex items-center justify-between">
                  <span className="flex items-center gap-2 font-medium">
                    <Sparkles className="w-4 h-4 text-[#dfbf7c] shrink-0" />
                    <span>{isEn ? 'Invited to Room:' : '招待されたルーム:'}</span>
                    <strong className="text-[#ebd497] font-mono text-sm tracking-wider font-bold">{joinRoomCode}</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#dfbf7c]/20 text-[#ebd497] text-[10px] font-bold border border-[#dfbf7c]/35">
                    {isEn ? 'Invite Link Active' : '招待適用中'}
                  </span>
                </div>
              )}

              {/* Player Name Input */}
              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-widest font-bold text-[#d4af6a] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#dfbf7c]" />
                  {isEn ? 'Player Name' : 'プレイヤー名'}
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={playerName}
                  onChange={handleNameChange}
                  placeholder={isEn ? 'Player' : 'プレイヤー'}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#081913]/80 border border-white/15 focus:border-[#dfbf7c] focus:outline-none text-[#f4eee0] placeholder-[#a8b3a8]/50 text-sm font-medium transition-colors"
                />
              </div>

              {/* Avatar Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs uppercase tracking-widest font-bold text-[#d4af6a] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#dfbf7c]" />
                    {isEn ? 'Avatar' : 'アバター選択'}
                  </label>
                  <span className="text-xs text-[#e9cf92] font-semibold">
                    {(() => {
                      const c = CHARACTERS.find((ch) => ch.id === selectedAvatarId) || CHARACTERS[0];
                      return isEn ? c.name.en : c.name.ja;
                    })()}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {CHARACTERS.map((char) => {
                    const active = selectedAvatarId === char.id;
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => handleAvatarSelect(char.id)}
                        title={isEn ? char.name.en : char.name.ja}
                        className={`group flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#d4af6a]/20 border-[#d4af6a] ring-2 ring-[#d4af6a] shadow-[0_0_14px_rgba(212,175,106,0.35)] scale-[1.03]'
                            : 'bg-white/[0.03] border-white/10 hover:border-white/25 hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#071510] border border-white/10">
                          <img
                            src={char.avatar}
                            alt={isEn ? char.name.en : char.name.ja}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <span
                          className={`text-[10px] font-bold truncate max-w-full ${
                            active ? 'text-[#f4eee0]' : 'text-[#a8b3a8]'
                          }`}
                        >
                          {isEn ? char.name.en : char.name.ja}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Game Mode Selector (東風戦 vs 半荘戦) - Quick Match & Create Room */}
              {tab !== 'join' && (
                <div className="space-y-1.5">
                  <label className="text-xs uppercase tracking-widest font-bold text-[#d4af6a] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#dfbf7c]" />
                    {isEn ? 'Game Mode' : '対局方式（ゲームモード）'}
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setGameMode('tonpuu')}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        gameMode === 'tonpuu'
                          ? 'bg-[#d4af6a]/15 border-[#d4af6a] text-[#f4eee0] shadow-[0_0_15px_rgba(212,175,106,0.25)] ring-1 ring-[#d4af6a]'
                          : 'bg-white/[0.03] border-white/10 text-[#a8b3a8] hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="font-bold text-sm text-[#f4eee0]">
                        {isEn ? 'East Round (Tonpuu)' : '東風戦（トンプウ）'}
                      </div>
                      <div className="text-[11px] text-[#a8b3a8] mt-0.5">
                        {isEn ? '~10 min · Fast & casual' : '約10分・手軽に対戦'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setGameMode('hanchan')}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        gameMode === 'hanchan'
                          ? 'bg-[#d4af6a]/15 border-[#d4af6a] text-[#f4eee0] shadow-[0_0_15px_rgba(212,175,106,0.25)] ring-1 ring-[#d4af6a]'
                          : 'bg-white/[0.03] border-white/10 text-[#a8b3a8] hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="font-bold text-sm text-[#f4eee0]">
                        {isEn ? 'Full Match (Hanchan)' : '半荘戦（ハンチャン）'}
                      </div>
                      <div className="text-[11px] text-[#a8b3a8] mt-0.5">
                        {isEn ? '~20 min · Full Japanese rules' : '約20分・本格日本ルール'}
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 2: Create Room Code Input */}
              {tab === 'create' && (
                <div className="space-y-3 p-4 rounded-2xl bg-[#091c15]/80 border border-[#dfbf7c]/20">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#e6efe9] flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-[#dfbf7c]" />
                      {isEn ? 'Room Code' : '部屋コード'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCreateRoomCode(generateRandomRoomCode())
                      }
                      className="text-[11px] text-[#dfbf7c] hover:text-[#ebd497] hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <RotateCw className="w-3 h-3" />
                      {isEn ? 'New Code' : 'コード再生成'}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={10}
                      value={createRoomCode}
                      onChange={(e) => setCreateRoomCode(extractRoomCode(e.target.value))}
                      placeholder={isEn ? 'e.g., ROYA, 1234' : '例: ROYA, 1234'}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-[#071510] border border-white/15 focus:border-[#dfbf7c] focus:outline-none text-[#ebd497] text-sm font-mono tracking-wider uppercase font-bold"
                    />
                    <button
                      type="button"
                      onClick={copyInviteLink}
                      className="px-3.5 py-2.5 rounded-xl bg-[#dfbf7c]/15 hover:bg-[#dfbf7c]/25 border border-[#dfbf7c]/40 text-[#ebd497] hover:text-[#f4eee0] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                      title={isEn ? 'Copy invite link' : '友達招待リンクをコピー'}
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>{isEn ? 'Link Copied!' : 'コピー完了!'}</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4 shrink-0" />
                          <span>{isEn ? 'Invite Link' : '招待リンク'}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#a8b3a8] leading-normal">
                    {isEn
                      ? 'Share the room code or invite link with friends to play together in your room. Empty seats can be filled with AI bots.'
                      : '招待リンクまたは部屋コードを友達に送って一緒に遊べます。4人未満の場合はAIボットで埋めて対局開始できます。'}
                  </p>
                </div>
              )}

              {/* Tab 3: Join Room Code Input */}
              {tab === 'join' && (
                <div className="space-y-3 p-4 rounded-2xl bg-[#091c15]/80 border border-[#dfbf7c]/20">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#e6efe9] flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-[#dfbf7c]" />
                      {isEn ? 'Enter Room Code or Invite Link' : '部屋コードまたは招待リンク'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={joinRoomCode}
                      onChange={(e) => setJoinRoomCode(extractRoomCode(e.target.value))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinRoomCode.trim()) {
                          e.preventDefault();
                          handleStartMatchmaking();
                        }
                      }}
                      placeholder={isEn ? 'Paste code or invite link (e.g., VLJ5)' : 'コードまたは招待リンクを貼り付け'}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-[#071510] border border-white/15 focus:border-[#dfbf7c] focus:outline-none text-[#ebd497] text-sm font-mono tracking-wider uppercase font-bold"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const text = await navigator.clipboard.readText();
                          const code = extractRoomCode(text);
                          if (code) {
                            soundManager.playTileClick();
                            setJoinRoomCode(code);
                          }
                        } catch {}
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[#e6efe9] hover:text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Paste' : '貼り付け'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-[#a8b3a8] leading-normal">
                    {isEn
                      ? 'Enter the 4-character room code or paste the full invite link shared by the host.'
                      : 'ホストから共有された部屋コード、または招待リンクをそのまま貼り付けて参加できます。'}
                  </p>
                </div>
              )}

              {/* Error Message Display */}
              {errorMessage && (
                <div className="p-3 rounded-2xl bg-red-950/60 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Start Button */}
              <button
                type="button"
                onClick={() => handleStartMatchmaking()}
                disabled={tab !== 'quick' && !privateRoomCode.trim()}
                className={`w-full py-3.5 px-6 rounded-2xl font-black text-sm tracking-wide shadow-lg transition-all flex items-center justify-center gap-2 ${
                  tab !== 'quick' && !privateRoomCode.trim()
                    ? 'bg-white/[0.08] text-[#a8b3a8]/60 border border-white/10 cursor-not-allowed'
                    : 'bg-gradient-to-r from-[#d4af6a] via-[#e9cf92] to-[#d4af6a] hover:from-[#e9cf92] hover:to-[#d4af6a] text-[#17140b] shadow-[0_8px_25px_rgba(212,175,106,0.3)] hover:shadow-[0_12px_30px_rgba(212,175,106,0.45)] border border-[#fff4d1]/40 cursor-pointer active:scale-98'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                {tab === 'quick'
                  ? isEn
                    ? 'Start Quick Match'
                    : 'クイック対戦を開始する'
                  : tab === 'create'
                  ? isEn
                    ? 'Create Room'
                    : 'ルームを作成する'
                  : isEn
                  ? 'Join Room'
                  : 'ルームに参加する'}
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer Info */}
        <div className="px-5 sm:px-6 py-3 bg-[#081913]/80 border-t border-[#dfbf7c]/15 flex items-center justify-between text-[11px] text-[#a8b3a8] shrink-0">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#dfbf7c]" />
            {isEn
              ? 'Hand & Draw Encryption / Anti-Peeking Active'
              : '配牌・自摸牌暗号化 / 覗き見防止仕様'}
          </span>
          <span>{isEn ? 'Table Authority: Star Host' : '卓権限: スター型ホスト統括'}</span>
        </div>
      </div>
    </div>
  );
};
