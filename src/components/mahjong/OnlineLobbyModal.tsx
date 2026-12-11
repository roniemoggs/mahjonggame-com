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
} from 'lucide-react';
import { soundManager } from '../../lib/mahjong/sound';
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

interface OnlineLobbyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartMultiplayer: (session: PeerMultiplayerSession) => void;
  lang?: MahjongLang;
  initialTab?: 'quick' | 'private';
  initialRoomCode?: string;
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

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  isOpen,
  onClose,
  onStartMultiplayer,
  lang: propLang,
  initialTab,
  initialRoomCode,
}) => {
  const mahjongContext = useMahjongLanguage();
  const lang: MahjongLang = propLang || mahjongContext.lang || 'ja';
  const isEn = lang === 'en';

  const [tab, setTab] = useState<'quick' | 'private'>(initialTab || 'quick');
  const [playerName, setPlayerName] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return (
        localStorage.getItem('mahjong_username') ||
        (isEn ? 'Player' : 'プレイヤー')
      );
    }
    return isEn ? 'Player' : 'プレイヤー';
  });
  const [gameMode, setGameMode] = useState<'tonpuu' | 'hanchan'>('tonpuu');
  const [privateRoomCode, setPrivateRoomCode] = useState<string>(() => {
    if (initialRoomCode) return initialRoomCode.trim().toUpperCase();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      if (roomParam) return roomParam.trim().toUpperCase();
    }
    return generateRandomRoomCode();
  });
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
  const peerIdRef = useRef<string>(`peer_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`);

  // React to prop changes
  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (initialRoomCode) {
      setPrivateRoomCode(initialRoomCode.trim().toUpperCase());
      setTab('private');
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
        setPrivateRoomCode(roomParam.trim().toUpperCase());
        setTab('private');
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

  // 1. START MATCHMAKING (QUICK OR PRIVATE)
  const handleStartMatchmaking = async (customRoomCode?: string) => {
    soundManager.playTileClick();
    setErrorMessage(null);
    setMatchingState('queuing');
    setQueuedSeconds(0);
    setPlayerCount(1);

    const effectiveRoomCode = customRoomCode !== undefined ? customRoomCode : (tab === 'private' ? privateRoomCode.trim().toUpperCase() : undefined);

    try {
      const res = await fetch('/api/mahjong-matchmake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          playerId: peerIdRef.current,
          playerName: playerName.trim() || 'プレイヤー',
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
        setPlayerCount(data.playerCount || 1);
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

    // 1.5-second polling interval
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
            setPlayerCount(data.playerCount);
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
    }, 1500);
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
  const handleAddBot = async () => {
    if (!ticketId) return;
    soundManager.playTileClick();
    try {
      const res = await fetch('/api/mahjong-matchmake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_bot',
          ticketId,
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

  const handleRemoveBot = async () => {
    if (!ticketId) return;
    soundManager.playTileClick();
    try {
      const res = await fetch('/api/mahjong-matchmake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'remove_bot',
          ticketId,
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
        if (data.role === 'host') {
          session = await createHostMultiplayerSession({
            roomCode: data.roomCode || 'ROOM',
            players: data.players || [],
            gameMode: data.gameMode || 'tonpuu',
            hostPeerId: data.hostPeerId || peerIdRef.current,
          });
        } else {
          session = await createGuestMultiplayerSession({
            roomCode: data.roomCode || 'ROOM',
            seatIndex: data.seatIndex ?? 1,
            hostPeerId: data.hostPeerId || '',
            ticketId: data.ticketId || '',
            players: data.players || [],
            gameMode: data.gameMode || 'tonpuu',
          });
        }

        // Ready! Launch table and pass session
        onStartMultiplayer(session);
        onClose();
      } catch (err: any) {
        console.error('Peer connection setup error:', err);
        setMatchingState('error');
        setErrorMessage('WebRTC P2P接続の初期化に失敗しました。再試行してください。');
      }
    }, 2200);
  };

  const copyRoomCode = () => {
    if (tab === 'private' && privateRoomCode) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-xl rounded-3xl bg-slate-950 border border-slate-800 shadow-2xl shadow-emerald-950/30 overflow-hidden font-sans text-slate-100 flex flex-col">
        {/* Glow Header Accent */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600" />

        {/* Modal Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-600 to-emerald-800 flex items-center justify-center text-white shadow-lg shadow-emerald-950/50">
              <Swords className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-lg text-white tracking-wide">
                  {isEn ? 'Online Multiplayer (4-Player)' : 'オンライン対戦（4人麻雀）'}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-[10px] font-bold text-emerald-300">
                  P2P WebRTC
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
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
            className="w-8 h-8 rounded-full bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6">
          {/* =================================================================
              VIEW 1: QUEUING VIEW (PRIVATE ROOM LOBBY vs QUICK MATCH RADAR)
              ================================================================= */}
          {matchingState === 'queuing' ? (
            tab === 'private' ? (
              /* =============================================================
                 PRIVATE ROOM LOBBY (HOST CONTROLS, 4 SEAT SLOTS, BOT OPTIONS)
                 ============================================================= */
              <div className="py-2 flex flex-col space-y-5">
                {/* Room Info Header */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg shadow-black/40">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        {isEn ? 'Private Room' : 'ルーム対局'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                        {gameMode === 'tonpuu' ? (isEn ? 'East Round' : '東風戦') : (isEn ? 'Full Match' : '半荘戦')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">{isEn ? 'Room Code:' : '部屋コード:'}</span>
                      <span className="text-xl font-black text-white font-mono tracking-widest px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-emerald-400">
                        {privateRoomCode}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={copyInviteLink}
                      className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 hover:text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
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
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-slate-200">
                      {isEn ? 'Player Seats' : '参加メンバー・座席'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[11px] font-mono font-bold">
                      {roomSlots.filter((s) => s.type !== 'empty').length || playerCount}/4
                    </span>
                  </div>

                  {isHost && (
                    <span className="text-[11px] text-emerald-400 font-medium">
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
                              ? 'bg-emerald-950/40 border-emerald-500/50 shadow-md ring-1 ring-emerald-400/30'
                              : 'bg-slate-900/80 border-slate-700/80'
                            : slot.type === 'bot'
                            ? 'bg-purple-950/30 border-purple-500/40'
                            : 'bg-slate-950/40 border-dashed border-slate-800 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Seat Wind Badge */}
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 shadow-inner ${
                              slot.type === 'human'
                                ? 'bg-emerald-900/50 border border-emerald-500/40 text-emerald-300'
                                : slot.type === 'bot'
                                ? 'bg-purple-900/50 border border-purple-500/40 text-purple-300'
                                : 'bg-slate-900 border border-slate-800 text-slate-600'
                            }`}
                          >
                            {formatSeatName(slot.seatName, lang)}
                          </div>

                          {/* Slot Details */}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-white truncate max-w-[130px]">
                                {slot.type === 'empty'
                                  ? isEn
                                    ? 'Open Seat'
                                    : '空席'
                                  : slot.playerName}
                              </span>
                              {slot.isHost && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[9px] font-bold text-amber-300">
                                  {isEn ? 'Host' : 'ホスト'}
                                </span>
                              )}
                              {isCurrentMe && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[9px] font-bold text-emerald-300">
                                  {isEn ? 'You' : 'あなた'}
                                </span>
                              )}
                            </div>

                            <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                              {slot.type === 'human' ? (
                                <span className="flex items-center gap-1 text-emerald-400 font-medium">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  {isEn ? 'Ready' : '待機中'}
                                </span>
                              ) : slot.type === 'bot' ? (
                                <span className="flex items-center gap-1 text-purple-300 font-medium">
                                  <Bot className="w-3 h-3 text-purple-400" />
                                  {isEn ? 'AI Bot' : 'AIボット'}
                                </span>
                              ) : (
                                <span className="text-slate-500">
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
                              onClick={handleAddBot}
                              className="px-2.5 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-300 hover:text-white text-xs font-bold transition-all flex items-center gap-1 cursor-pointer active:scale-95"
                              title={isEn ? 'Add AI Bot to this seat' : 'この席にAIボットを追加'}
                            >
                              <Bot className="w-3.5 h-3.5" />
                              <span>{isEn ? '+ Add Bot' : '+ AI追加'}</span>
                            </button>
                          )}
                          {slot.type === 'bot' && isHost && (
                            <button
                              type="button"
                              onClick={handleRemoveBot}
                              className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-red-950/60 border border-slate-700 hover:border-red-500/50 text-slate-400 hover:text-red-300 flex items-center justify-center transition-all cursor-pointer active:scale-95"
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
                          className="w-full sm:flex-1 py-3 px-5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm shadow-lg shadow-emerald-950/60 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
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
                            onClick={handleAddBot}
                            className="w-full sm:w-auto py-3 px-4 rounded-2xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-200 hover:text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                          >
                            <Bot className="w-4 h-4" />
                            <span>{isEn ? '+ Add Bot' : '+ AIボットを追加'}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] text-slate-400">
                          {isEn
                            ? 'Host controls: Start the game whenever ready.'
                            : 'ホスト権限: 友達が揃うか、残りをAIで埋めていつでも開始できます。'}
                        </span>
                        <button
                          type="button"
                          onClick={handleCancelMatchmaking}
                          className="text-[11px] text-slate-400 hover:text-red-300 hover:underline cursor-pointer transition-colors"
                        >
                          {isEn ? 'Cancel Room' : 'ルームを解散する'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
                          <RotateCw className="w-4 h-4 animate-spin text-emerald-400" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white">
                            {isEn ? 'Waiting for Host...' : 'ホストの対局開始を待っています...'}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {isEn
                              ? 'The room host will start the match once everyone is ready.'
                              : 'ホスト（卓主）が対局開始ボタンを押すとゲームが始まります。'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleCancelMatchmaking}
                        className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-bold transition-all cursor-pointer"
                      >
                        {isEn ? 'Leave Room' : 'ルームを退出'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* =============================================================
                 QUICK MATCH RADAR VIEW (AUTOMATIC QUEUE WITH 15S BOT FALLBACK)
                 ============================================================= */
              <div className="py-8 flex flex-col items-center justify-center text-center space-y-6">
                {/* Animated Radar Pulse Visual */}
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-emerald-500/20 animate-ping" />
                  <div className="absolute inset-2 rounded-full border border-teal-500/40 animate-pulse" />
                  <div className="absolute inset-6 rounded-full bg-gradient-to-tr from-emerald-900/60 to-teal-900/40 border border-emerald-400/40 flex items-center justify-center shadow-lg shadow-emerald-900/40">
                    <Radio className="w-8 h-8 text-emerald-300 animate-spin" />
                  </div>
                </div>

                {/* Status Text & Player Count */}
                <div className="space-y-2">
                  <div className="text-sm font-black text-emerald-400 uppercase tracking-widest flex items-center justify-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    {isEn ? 'Matchmaking' : 'マッチング中'}
                  </div>

                  <div className="text-2xl font-black text-white">
                    {isEn ? 'Searching for players... ' : '対戦相手を探しています... '}
                    <span className="text-emerald-300 font-mono">
                      {playerCount}/4 {isEn ? 'Players' : '人'}
                    </span>
                  </div>

                  {/* 15-second countdown & progress */}
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs font-mono text-slate-300">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    {isEn ? 'Wait Time:' : '待機時間:'}{' '}
                    <strong className="text-white">{queuedSeconds}s</strong> / 15s
                  </div>
                </div>

                {/* Auto-Bot Notice Banner */}
                <div className="max-w-md p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-left text-xs text-emerald-200/90 leading-relaxed flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white">
                      {isEn ? 'Auto AI Bot Fill:' : '自動AIボット参戦機能:'}
                    </span>{' '}
                    {isEn
                      ? 'If 4 players are not found within 15 seconds, intelligent AI bots (Novice, Mid, Expert) will automatically join open seats so the game starts immediately.'
                      : '15秒経過しても4人に満たない場合は、不足席に電脳麻将AI（初級・中級・上級）が自動参戦し、待たずにすぐ対局が始まります。'}
                  </div>
                </div>

                {/* Cancel Button */}
                <button
                  onClick={handleCancelMatchmaking}
                  className="px-6 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-xs font-bold transition-all cursor-pointer"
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
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white shadow-xl shadow-emerald-500/30 animate-bounce">
                <Sparkles className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <h4 className="text-2xl font-black text-white tracking-wide">
                  {isEn ? 'Match Found!' : '対局が成立しました！'}
                </h4>
                <p className="text-xs text-emerald-300">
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
                {(matchData?.players || []).map((p, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 transition-all ${
                      p.role === 'host'
                        ? 'bg-emerald-950/50 border-emerald-500/50 ring-1 ring-emerald-400/40'
                        : 'bg-slate-900/80 border-slate-800'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-black text-amber-300">
                      {formatSeatName(SEAT_ORDER[idx], lang)}
                    </div>
                    <span className="font-bold text-xs text-white truncate max-w-[100px]">
                      {p.playerName}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                        p.isHuman
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                          : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      }`}
                    >
                      {p.isHuman
                        ? p.role === 'host'
                          ? isEn
                            ? 'Host'
                            : 'ホスト (卓主)'
                          : isEn
                          ? 'Human'
                          : '人間'
                        : isEn
                        ? 'AI Bot'
                        : 'AIボット'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                <RotateCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                {isEn ? 'Connecting to game table...' : '対局卓へ移動中...'}
              </div>
            </div>
          ) : (
            /* =================================================================
               VIEW 3: LOBBY CONFIGURATION (QUICK / PRIVATE TABS)
               ================================================================= */
            <div className="space-y-6">
              {/* Tab Selector */}
              <div className="flex items-center p-1 rounded-2xl bg-slate-900 border border-slate-800 text-xs font-bold">
                <button
                  onClick={() => setTab('quick')}
                  className={`flex-1 py-2 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    tab === 'quick'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5" />
                  {isEn ? 'Quick Match' : 'クイック対戦'}
                </button>
                <button
                  onClick={() => setTab('private')}
                  className={`flex-1 py-2 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    tab === 'private'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  {isEn ? 'Private Room' : '友達と対戦（ルーム）'}
                </button>
              </div>

              {/* Invited Room Banner */}
              {tab === 'private' && isInvited && (
                <div className="p-3 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between">
                  <span className="flex items-center gap-2 font-medium">
                    <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{isEn ? 'Invited to Room:' : '招待されたルーム:'}</span>
                    <strong className="text-white font-mono text-sm tracking-wider font-bold">{privateRoomCode}</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                    {isEn ? 'Invite Link Active' : '招待適用中'}
                  </span>
                </div>
              )}

              {/* Player Name Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-emerald-400" />
                  {isEn ? 'Player Name' : 'プレイヤー名'}
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={playerName}
                  onChange={handleNameChange}
                  placeholder={isEn ? 'Player' : 'プレイヤー'}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 focus:border-emerald-500 focus:outline-none text-white text-sm font-medium transition-colors"
                />
              </div>

              {/* Game Mode Selector (東風戦 vs 半荘戦) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  {isEn ? 'Game Mode' : '対局方式（ゲームモード）'}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setGameMode('tonpuu')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      gameMode === 'tonpuu'
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200 shadow-md ring-1 ring-emerald-500/50'
                        : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-bold text-sm text-white">
                      {isEn ? 'East Round (Tonpuu)' : '東風戦（トンプウ）'}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {isEn ? '~10 min · Fast & casual' : '約10分・手軽に対戦'}
                    </div>
                  </button>

                  <button
                    onClick={() => setGameMode('hanchan')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      gameMode === 'hanchan'
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200 shadow-md ring-1 ring-emerald-500/50'
                        : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-bold text-sm text-white">
                      {isEn ? 'Full Match (Hanchan)' : '半荘戦（ハンチャン）'}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {isEn ? '~20 min · Full Japanese rules' : '約20分・本格日本ルール'}
                    </div>
                  </button>
                </div>
              </div>

              {/* Tab 2: Private Room Code Input */}
              {tab === 'private' && (
                <div className="space-y-3 p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-emerald-400" />
                      {isEn ? 'Room Code' : '部屋コード'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPrivateRoomCode(generateRandomRoomCode())
                      }
                      className="text-[11px] text-emerald-400 hover:text-emerald-300 hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <RotateCw className="w-3 h-3" />
                      {isEn ? 'New Code' : 'コード再生成'}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={10}
                      value={privateRoomCode}
                      onChange={(e) => setPrivateRoomCode(e.target.value.toUpperCase())}
                      placeholder={isEn ? 'e.g., ROYA, 1234' : '例: ROYA, 1234'}
                      className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-emerald-500 focus:outline-none text-white text-sm font-mono tracking-wider uppercase font-bold"
                    />
                    <button
                      type="button"
                      onClick={copyInviteLink}
                      className="px-3.5 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 hover:text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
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
                  <p className="text-[11px] text-slate-400 leading-normal">
                    {isEn
                      ? 'Share the room code or invite link with friends to play together in the same room. Empty seats can be filled with AI bots.'
                      : '招待リンクまたは部屋コードを友達に送って一緒に遊べます。4人未満の場合はAIボットで埋めて対局開始できます。'}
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
                onClick={() => handleStartMatchmaking()}
                disabled={tab === 'private' && !privateRoomCode.trim()}
                className={`w-full py-3.5 px-6 rounded-2xl font-black text-sm tracking-wide shadow-lg transition-all flex items-center justify-center gap-2 ${
                  tab === 'private' && !privateRoomCode.trim()
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-950/60 cursor-pointer active:scale-98'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                {tab === 'quick'
                  ? isEn
                    ? 'Start Quick Match'
                    : 'クイック対戦を開始する'
                  : isEn
                  ? 'Join / Create Room'
                  : 'ルームを作成 / 参加する'}
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer Info */}
        <div className="px-6 py-3 bg-slate-900/60 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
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
