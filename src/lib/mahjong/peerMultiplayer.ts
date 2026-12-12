/**
 * PeerJS-based Star-Topology WebRTC Riichi Mahjong Multiplayer Engine
 *
 * Architecture:
 * - Star-Topology: The designated Host acts as the Table Authority.
 * - The Host runs the `@kobalab/majiang-core` game engine.
 * - Anti-Cheat Security: The Host sends each guest only their own drawn tile,
 *   public discards, and public melds, preventing wall-peeking cheats.
 * - Guest seats filled by AI bots or disconnected players run CpuPlayer locally on Host.
 */

import Majiang, { type RuleConfig, type Shoupai, type Game, type Player } from '@kobalab/majiang-core';
import type { DataConnection } from 'peerjs';
import { createCpuPlayer, CPU_PROFILES, type CpuPlayer } from './cpuPlayer';
import { soundManager } from './sound';
import {
  SEAT_NAMES,
  createStandardRules,
  extractHandTiles,
  toStandardTile,
  parseMeld,
  getEmptyActions,
  resolveDapaiToken,
  markCalledDiscard,
  computePlayerTurnActions,
  computePlayerCallActions,
  computePlayerChankanActions,
  computePlayerDiscardOnlyActions,
  computeHandInfo,
  buildHuleRoundResult,
  buildFinalRankingsFromEntries,
} from './majiangHelpers';
import type {
  AvailableActions,
  DiscardTile,
  FinalGameResult,
  MahjongEvent,
  MahjongGameState,
  MultiplayerPlayer,
  MultiplayerRole,
  PlayerInfo,
  RoundInfo,
  RoundResult,
  SeatNodeConfig,
} from './types';

function getStaticIceServers(): Array<{ urls: string | string[]; username?: string; credential?: string }> {
  const servers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ];
  const turnUrl = typeof import.meta !== 'undefined' ? (import.meta as any).env?.PUBLIC_TURN_URL : undefined;
  if (turnUrl) {
    const turnUser = (import.meta as any).env?.PUBLIC_TURN_USERNAME;
    const turnCred = (import.meta as any).env?.PUBLIC_TURN_CREDENTIAL;
    servers.push({
      urls: turnUrl,
      ...(turnUser ? { username: turnUser } : {}),
      ...(turnCred ? { credential: turnCred } : {}),
    });
  }
  return servers;
}

async function resolveIceServers(): Promise<Array<{ urls: string | string[]; username?: string; credential?: string }>> {
  const fallback = getStaticIceServers();
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return fallback;
  }
  // If explicit static TURN URL was baked into the client, keep it alongside dynamic TURN
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), 2000) : null;
  try {
    const res = await fetch('/api/turn-credentials', {
      method: 'POST',
      signal: controller?.signal,
    });
    if (res.ok) {
      const data = (await res.json()) as { iceServers?: any[] };
      if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
        return [...data.iceServers, ...fallback.filter((s) => typeof s.urls === 'string' && s.urls.startsWith('turn'))];
      }
    }
  } catch {
    // Graceful fallback to static STUN/TURN
  } finally {
    if (timeout) clearTimeout(timeout);
  }
  return fallback;
}

/**
 * Builds seat-ordered PlayerInfo[] for a given player_id[] mapping.
 */
function buildSeatPlayersInfo(
  playerIds: number[],
  mpPlayers: MultiplayerPlayer[],
  scoresBySeat: number[],
  disconnectedPids?: Set<number>,
  myPid: number = 0,
  isQuickMatch: boolean = false
): PlayerInfo[] {
  return [0, 1, 2, 3].map((seatIdx) => {
    const pid = playerIds[seatIdx] ?? seatIdx;
    const mp = mpPlayers.find((p) => p.seatIndex === pid);
    const isDisconnected = disconnectedPids?.has(pid) ?? false;
    const isHuman = isQuickMatch ? true : !isDisconnected && (mp?.isHuman ?? pid === 0);
    const cpuProfile = !isQuickMatch && !isHuman ? CPU_PROFILES[pid] : undefined;
    const image =
      mp?.image ||
      (mp?.avatarId ? `/characters/${mp.avatarId}/idle.webp` : undefined) ||
      cpuProfile?.image;
    return {
      id: pid,
      name: mp?.playerName || cpuProfile?.name || `Seat ${SEAT_NAMES[seatIdx]}`,
      shortName: mp?.playerName || cpuProfile?.shortName || `Seat ${SEAT_NAMES[seatIdx]}`,
      image,
      seat: SEAT_NAMES[seatIdx],
      seatIndex: seatIdx,
      score: scoresBySeat[seatIdx] ?? 25000,
      isHuman,
      isLocal: pid === myPid,
      isDealer: seatIdx === 0,
      isRiichi: false,
      menzen: true,
      melds: [],
      discards: [],
      handCount: 13,
      difficulty: isQuickMatch ? undefined : mp?.difficulty || mp?.cpuProfile?.difficulty || cpuProfile?.difficulty,
      levelLabel: isQuickMatch ? undefined : mp?.levelLabel || mp?.cpuProfile?.levelLabel || cpuProfile?.levelLabel,
      title: isQuickMatch ? undefined : mp?.title || mp?.cpuProfile?.title || cpuProfile?.title,
      avatar: mp?.avatar ||
        cpuProfile?.avatar || {
          emoji: '👤',
          bgGradient: 'from-emerald-600 via-teal-700 to-slate-900',
          ringColor: 'ring-emerald-400',
          badgeBg: 'bg-emerald-500/20 text-emerald-300',
          textColor: 'text-emerald-300',
        },
    };
  });
}

function buildFinalGameResult(
  defenByPid: number[],
  playerIds: number[],
  mpPlayers: MultiplayerPlayer[],
  gameType: 'tonpuu' | 'hanchan',
  disconnectedPids?: Set<number>,
  myPid: number = 0,
  isQuickMatch: boolean = false
): FinalGameResult {
  const entries = [0, 1, 2, 3].map((pid) => {
    const seatIdx = playerIds.indexOf(pid);
    const seat = seatIdx >= 0 ? seatIdx : pid;
    const mp = mpPlayers.find((p) => p.seatIndex === pid);
    const isHuman = isQuickMatch ? true : !(disconnectedPids?.has(pid) ?? false) && (mp?.isHuman ?? pid === 0);
    const cpuProfile = !isQuickMatch && !isHuman ? CPU_PROFILES[pid] : undefined;
    return {
      pid,
      seat,
      score: defenByPid[pid] ?? 25000,
      name: mp?.playerName || cpuProfile?.name || `Seat ${SEAT_NAMES[seat]}`,
      isHuman,
      isLocal: pid === myPid,
      avatar: mp?.avatar || cpuProfile?.avatar,
    };
  });

  return buildFinalRankingsFromEntries(entries, gameType);
}

// buildHuleRoundResult is imported from ./majiangHelpers

// Client-safe PeerJS dynamic import
async function getPeerClass() {
  if (typeof window === 'undefined') {
    throw new Error('PeerJS can only be initialized in browser environment');
  }
  const module = await import('peerjs');
  return module.default || module.Peer;
}

export type MultiplayerSessionStatus =
  | 'connecting'
  | 'waiting_for_players'
  | 'ready'
  | 'playing'
  | 'disconnected'
  | 'error';

export interface PeerNetworkMessage {
  type:
    | 'join'
    | 'join_ack'
    | 'game_init'
    | 'table_sync'
    | 'event'
    | 'turn_action_request'
    | 'call_action_request'
    | 'player_action_reply'
    | 'player_disconnected'
    | 'ping'
    | 'pong';
  seatIndex?: number;
  playerName?: string;
  data?: any;
  timestamp?: number;
}

/**
 * Common session interface shared by Host and Guest
 */
export interface PeerMultiplayerSession {
  readonly isHost: boolean;
  readonly isQuickMatch: boolean;
  readonly mySeatIndex: number;
  readonly myMenfeng: number;
  readonly myRole: MultiplayerRole;
  readonly roomCode: string;
  readonly players: MultiplayerPlayer[];
  readonly status: MultiplayerSessionStatus;

  getState(): MahjongGameState;
  onStateChange(listener: (state: MahjongGameState) => void): () => void;
  onEvent(listener: (event: MahjongEvent) => void): () => void;
  onStatusChange(listener: (status: MultiplayerSessionStatus) => void): () => void;

  discard(tile: string, isTsumogiri?: boolean): void;
  declareRiichi(tile: string, isTsumogiri?: boolean): void;
  declareTsumo(): void;
  declareRon(): void;
  callChi(meld: string): void;
  callPeng(meld: string): void;
  callGang(meld: string): void;
  passAction(): void;
  declareKyuushuu(): void;
  nextRound(): void;
  leave(): void;
}

// ============================================================================
// 1. HOST AUTHORITY IMPLEMENTATION
// ============================================================================

/**
 * Proxy representing a remote guest connected via PeerJS DataConnection to the Host.
 * Implements Majiang.Player interface and sanitizes all secret information.
 */
class RemoteGuestPlayerProxy extends Majiang.Player {
  private _seatIndex: number; // Fixed player_id (1..3)
  private _conn: DataConnection;
  private _host: MahjongHostAuthority;
  private _fallbackCpu: CpuPlayer;
  private _pendingCallback?: (reply?: any) => void;
  private _lastMsg: any = null;
  private _actionTimeout?: ReturnType<typeof setTimeout>;

  constructor(seatIndex: number, conn: DataConnection, host: MahjongHostAuthority) {
    super();
    this._seatIndex = seatIndex;
    this._conn = conn;
    this._host = host;
    this._fallbackCpu = createCpuPlayer(seatIndex, { delayMs: 600 });

    this._conn.on('data', (raw: unknown) => {
      try {
        const msg = raw as PeerNetworkMessage;
        if (msg.type === 'player_action_reply') {
          this.handlePlayerActionReply(msg.data);
        } else if (msg.type === 'ping') {
          this.send({ type: 'pong', timestamp: Date.now() });
        }
      } catch (err) {
        console.error(`[RemoteGuest ${this._seatIndex}] Error handling incoming data:`, err);
      }
    });
  }

  public get conn() {
    return this._conn;
  }

  public get fallbackCpu() {
    return this._fallbackCpu;
  }

  public takeOverWithFallbackCpu(): boolean {
    this.clearSafetyTimer();
    const cb = this._pendingCallback;
    const msg = this._lastMsg;
    this._pendingCallback = undefined;
    if (cb && msg) {
      this._fallbackCpu.action(msg, cb);
      return true;
    }
    if (cb) {
      cb({});
      return true;
    }
    return false;
  }

  public setConnection(newConn: DataConnection) {
    this._conn = newConn;
  }

  action(msg: any, callback?: (reply?: any) => void) {
    if (callback) {
      this._pendingCallback = callback;
      this._lastMsg = msg;
    }
    // Keep shadow CPU synchronized without giving it a callback
    try {
      this._fallbackCpu.action(msg);
    } catch {}
    super.action(msg, callback);
  }

  action_kaiju(kaiju: any) {
    this.reply({});
  }

  action_qipai(qipai: any) {
    // ANTI-CHEAT SANITIZATION:
    // Only send the guest's OWN 13 concealed tiles using their current round wind (_menfeng)!
    const myMenfeng = (this as any)._menfeng ?? this._seatIndex;
    const playerIds: number[] = (this as any)._model?.player_id || [0, 1, 2, 3];
    const myHandStr = qipai.shoupai?.[myMenfeng] || '';

    const sanitizedMsg: PeerNetworkMessage = {
      type: 'table_sync',
      data: {
        type: 'qipai',
        zhuangfeng: qipai.zhuangfeng,
        jushu: qipai.jushu,
        changbang: qipai.changbang,
        lizhibang: qipai.lizhibang,
        defen: qipai.defen,
        baopai: qipai.baopai, // Public dora indicator
        shoupai: myHandStr,
        myMenfeng,
        playerIds,
        allShoupaiCounts: [13, 13, 13, 13],
      },
    };

    this.send(sanitizedMsg);
    this.reply({});
  }

  action_zimo(zimo: any, gangzimo?: boolean) {
    // ANTI-CHEAT SANITIZATION:
    // Only send the drawn tile (zimo.p) if THIS guest drew it!
    const myMenfeng = (this as any)._menfeng ?? this._seatIndex;
    const isSelf = zimo.l === myMenfeng;
    const remaining = (this as any)._model?.shan?.paishu;
    const sanitizedMsg: PeerNetworkMessage = {
      type: 'table_sync',
      data: {
        type: 'zimo',
        l: zimo.l,
        p: isSelf ? zimo.p : '', // Mask tile drawn by opponents
        gangzimo,
        remaining,
      },
    };
    this.send(sanitizedMsg);

    if (isSelf) {
      // It is this remote guest's turn to act!
      const availableActions = computePlayerTurnActions(this);
      this.send({
        type: 'turn_action_request',
        data: {
          drawnTile: zimo.p,
          availableActions,
        },
      });

      // 15-second safety auto-discard timer so table never freezes
      this.startSafetyTimer(() => {
        const legal = this.get_dapai(this.shoupai) || [];
        const fallback = zimo.p || legal[legal.length - 1] || 'm1';
        this.reply({ dapai: fallback });
      }, 15000);
    } else {
      this.reply({});
    }
  }

  action_dapai(dapai: any) {
    const myMenfeng = (this as any)._menfeng ?? this._seatIndex;
    // Public discard information
    this.send({
      type: 'table_sync',
      data: {
        type: 'dapai',
        l: dapai.l,
        p: dapai.p,
      },
    });

    if (dapai.l !== myMenfeng) {
      // Opponent discarded: check if this guest has call/ron opportunities
      const callActions = computePlayerCallActions(this, dapai);
      const hasAction =
        callActions.ron ||
        callActions.chi.length > 0 ||
        callActions.peng.length > 0 ||
        callActions.gang.length > 0;

      if (hasAction) {
        this.send({
          type: 'call_action_request',
          data: {
            dapai: dapai.p,
            discardSeat: dapai.l,
            availableActions: callActions,
          },
        });

        // 12-second safety pass timer
        this.startSafetyTimer(() => {
          this.reply({});
        }, 12000);
      } else {
        this.reply({});
      }
    } else {
      this.reply({});
    }
  }

  action_fulou(fulou: any) {
    const myMenfeng = (this as any)._menfeng ?? this._seatIndex;
    // Public meld call
    this.send({
      type: 'table_sync',
      data: {
        type: 'fulou',
        l: fulou.l,
        m: fulou.m,
      },
    });

    if (fulou.l === myMenfeng && !fulou.m.match(/^[mpsz]\d{4}/)) {
      // Guest called Chi or Pon: prompt for discard
      const discardActions = computePlayerDiscardOnlyActions(this);
      this.send({
        type: 'turn_action_request',
        data: {
          availableActions: discardActions,
        },
      });

      this.startSafetyTimer(() => {
        const legal = this.get_dapai(this.shoupai) || [];
        const defaultTile = legal[0] || 'm1';
        this.reply({ dapai: defaultTile });
      }, 15000);
    } else {
      this.reply({});
    }
  }

  action_gang(gang: any) {
    const myMenfeng = (this as any)._menfeng ?? this._seatIndex;
    this.send({
      type: 'table_sync',
      data: {
        type: 'gang',
        l: gang.l,
        m: gang.m,
      },
    });

    if (gang.l !== myMenfeng && !gang.m.match(/^[mpsz]\d{4}$/)) {
      const chankanActions = computePlayerChankanActions(this, gang);
      if (chankanActions.ron) {
        this.send({
          type: 'call_action_request',
          data: {
            availableActions: chankanActions,
          },
        });
        this.startSafetyTimer(() => {
          this.reply({});
        }, 12000);
        return;
      }
    }
    this.reply({});
  }

  kaigang(kaigang: any) {
    super.kaigang(kaigang);
    try {
      this._fallbackCpu.kaigang(kaigang);
    } catch {}
    this.action_kaigang(kaigang);
  }

  action_kaigang(kaigang: any) {
    this.send({
      type: 'table_sync',
      data: {
        type: 'kaigang',
        baopai: kaigang.baopai,
      },
    });
  }

  action_hule(hule: any) {
    // Win is public at round end
    this.send({
      type: 'table_sync',
      data: {
        type: 'hule',
        ...hule,
        revealedHands: this._host.getRevealedHands(false),
      },
    });
    this.reply({});
  }

  action_pingju(pingju: any) {
    this.send({
      type: 'table_sync',
      data: {
        type: 'pingju',
        ...pingju,
        revealedHands: this._host.getRevealedHands(true),
      },
    });
    this.reply({});
  }

  action_jieju(paipu: any) {
    this.send({
      type: 'table_sync',
      data: {
        type: 'jieju',
        paipu,
        playerIds: this._host.getCurrentPlayerIds(),
      },
    });
    this.reply({});
  }

  private send(msg: PeerNetworkMessage) {
    if (this._conn && this._conn.open) {
      try {
        this._conn.send(msg);
      } catch (err) {
        console.warn(`[RemoteGuest ${this._seatIndex}] Failed to send message:`, err);
      }
    }
  }

  private startSafetyTimer(onTimeout: () => void, ms = 15000) {
    this.clearSafetyTimer();
    this._actionTimeout = setTimeout(() => {
      this._actionTimeout = undefined;
      onTimeout();
    }, ms);
  }

  private clearSafetyTimer() {
    if (this._actionTimeout) {
      clearTimeout(this._actionTimeout);
      this._actionTimeout = undefined;
    }
  }

  private handlePlayerActionReply(reply: any) {
    this.clearSafetyTimer();
    this.reply(reply || {});
  }

  reply(response: any = {}) {
    const cb = this._pendingCallback;
    this._pendingCallback = undefined;
    this._lastMsg = null;
    if (cb) {
      cb(response);
    }
  }
}

/**
 * Host Table Authority:
 * Runs the majiang-core engine and coordinates all players.
 */
export class MahjongHostAuthority implements PeerMultiplayerSession {
  public readonly isHost = true;
  public readonly isQuickMatch: boolean;
  public readonly mySeatIndex: number;
  public readonly myRole: MultiplayerRole = 'host';
  public readonly roomCode: string;
  public readonly players: MultiplayerPlayer[];

  private _seatNodes: SeatNodeConfig[];
  private _peer: any = null;
  private _status: MultiplayerSessionStatus = 'connecting';
  private _game: Game | null = null;
  private _rule: RuleConfig;
  private _humanHostPlayer: any = null;
  private _myMenfeng: number;
  private _playerIds: number[] = [0, 1, 2, 3];
  private _guestProxies: Map<number, RemoteGuestPlayerProxy> = new Map();
  private _cpuPlayers: Map<number, CpuPlayer> = new Map();
  private _disconnectedPids: Set<number> = new Set();
  private _state: MahjongGameState;
  private _stateListeners: Set<(state: MahjongGameState) => void> = new Set();
  private _eventListeners: Set<(event: MahjongEvent) => void> = new Set();
  private _statusListeners: Set<(status: MultiplayerSessionStatus) => void> = new Set();

  constructor(options: {
    roomCode: string;
    players: MultiplayerPlayer[];
    gameMode: 'tonpuu' | 'hanchan';
    hostPeerId: string;
    mySeatIndex?: number;
    isQuickMatch?: boolean;
    seatNodes?: SeatNodeConfig[];
  }) {
    this.roomCode = options.roomCode;
    this.isQuickMatch = Boolean(options.isQuickMatch);
    this.players = [...options.players].sort((a, b) => a.seatIndex - b.seatIndex);
    this._seatNodes = options.seatNodes || [];
    const hostAssignment = this.players.find((p) => p.role === 'host');
    this.mySeatIndex = options.mySeatIndex ?? hostAssignment?.seatIndex ?? 0;
    this._myMenfeng = this.mySeatIndex;
    this._rule = createStandardRules({ gameType: options.gameMode });
    this._state = this.getInitialState(options.gameMode);
  }

  public get myMenfeng() {
    return this._myMenfeng;
  }

  public getCurrentPlayerIds(): number[] {
    return this._game?.model?.player_id ? [...this._game.model.player_id] : [...this._playerIds];
  }

  public getRevealedHands(includeTenpai: boolean): RoundResult['revealedHands'] {
    const model = this._game?.model;
    if (!model?.shoupai) return undefined;
    return [0, 1, 2, 3].map((seatIdx) => {
      const shoupai = model.shoupai[seatIdx];
      const extracted = extractHandTiles(shoupai);
      let isTenpai: boolean | undefined;
      let waits: string[] | undefined;
      if (includeTenpai) {
        isTenpai = Majiang.Util.xiangting(shoupai) === 0;
        waits = isTenpai
          ? (Majiang.Util.tingpai(shoupai) || []).map(toStandardTile)
          : [];
      }
      return {
        seat: seatIdx,
        playerName: this._state.players[seatIdx]?.name || model.player[model.player_id[seatIdx]],
        tiles: extracted.tiles,
        melds: extracted.melds,
        isTenpai,
        waits,
      };
    });
  }

  public get status() {
    return this._status;
  }

  public getState(): MahjongGameState {
    return this._state;
  }

  public onStateChange(listener: (state: MahjongGameState) => void): () => void {
    this._stateListeners.add(listener);
    listener(this._state);
    return () => this._stateListeners.delete(listener);
  }

  public onEvent(listener: (event: MahjongEvent) => void): () => void {
    this._eventListeners.add(listener);
    return () => this._eventListeners.delete(listener);
  }

  public onStatusChange(listener: (status: MultiplayerSessionStatus) => void): () => void {
    this._statusListeners.add(listener);
    listener(this._status);
    return () => this._statusListeners.delete(listener);
  }

  private setStatus(status: MultiplayerSessionStatus) {
    this._status = status;
    this._statusListeners.forEach((l) => l(status));
  }

  private updateState(partial: Partial<MahjongGameState>) {
    this._state = { ...this._state, ...partial };
    this._stateListeners.forEach((l) => l(this._state));
  }

  private dispatchEvent(event: MahjongEvent) {
    this._eventListeners.forEach((l) => l(event));
  }

  private broadcast(msg: PeerNetworkMessage) {
    this._guestProxies.forEach((proxy) => {
      if (proxy.conn && proxy.conn.open) {
        try {
          proxy.conn.send(msg);
        } catch {}
      }
    });
  }

  private isLocalAgentSeat(seatIndex: number): boolean {
    if (seatIndex === this.mySeatIndex) return false;
    const node = this._seatNodes.find((n) => n.seatIndex === seatIndex);
    if (node) return node.mode === 'local';
    const assignment = this.players.find((p) => p.seatIndex === seatIndex);
    return !(assignment?.isHuman ?? false);
  }

  /**
   * Initializes PeerJS listener and launches the match once remote human guests are connected
   */
  public async init(peerInstance?: any): Promise<void> {
    const remoteGuests = this.players.filter(
      (p) => p.seatIndex !== this.mySeatIndex && !this.isLocalAgentSeat(p.seatIndex) && p.isHuman
    );

    // When all other seats are local agents (e.g. solo Quick Match or bot-filled private room),
    // skip external PeerJS signaling so the table starts instantaneously and reliably.
    if (remoteGuests.length === 0 && !peerInstance) {
      this.setStatus('waiting_for_players');
      this.checkStartGame();
      return;
    }

    const myAssignment =
      this.players.find((p) => p.seatIndex === this.mySeatIndex) ||
      this.players.find((p) => p.role === 'host');
    const hostPeerId = myAssignment?.peerId || `mahjong_host_${this.roomCode}_${Date.now()}`;

    if (peerInstance) {
      this._peer = peerInstance;
    } else {
      const [PeerClass, iceServers] = await Promise.all([getPeerClass(), resolveIceServers()]);
      this._peer = new PeerClass(hostPeerId, {
        debug: 1,
        config: {
          iceServers,
        },
      });
    }

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const openTimeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.setStatus('error');
          reject(new Error('Host PeerJS signaling open timeout'));
        }
      }, 15000);

      this._peer.on('open', () => {
        clearTimeout(openTimeout);
        this.setStatus('waiting_for_players');
        this.checkStartGame();
        if (!settled) {
          settled = true;
          resolve();
        }
      });

      this._peer.on('connection', (conn: DataConnection) => {
        conn.on('data', (raw: unknown) => {
          const msg = raw as PeerNetworkMessage;
          if (msg.type === 'join') {
            const seat = msg.seatIndex ?? 1;
            const existing = this._guestProxies.get(seat);
            if (existing && existing.conn === conn) return;

            const proxy = new RemoteGuestPlayerProxy(seat, conn, this);
            this._guestProxies.set(seat, proxy);

            conn.send({
              type: 'join_ack',
              seatIndex: seat,
              data: {
                roomCode: this.roomCode,
                players: this.players,
              },
            });

            this.checkStartGame();
          }
        });

        conn.on('close', () => {
          for (const [seat, proxy] of this._guestProxies.entries()) {
            if (proxy.conn === conn) {
              console.warn(`[Host] Guest at pid ${seat} disconnected. Hot-swapping to CPU bot!`);
              this.hotSwapGuestToCpu(seat);
              break;
            }
          }
        });
      });

      this._peer.on('error', (err: any) => {
        console.error('[Host] PeerJS error:', err);
        if (!settled) {
          clearTimeout(openTimeout);
          settled = true;
          this.setStatus('error');
          reject(err);
        }
      });
    });
  }

  private checkStartGame() {
    // Check if all remote human guests have connected
    const remoteGuests = this.players.filter(
      (p) => p.seatIndex !== this.mySeatIndex && !this.isLocalAgentSeat(p.seatIndex) && p.isHuman
    );
    const allConnected = remoteGuests.every((g) => this._guestProxies.has(g.seatIndex));

    if (allConnected && this._status !== 'playing') {
      this.setStatus('ready');
      setTimeout(() => this.startGame(), 400);
    }
  }

  private hotSwapGuestToCpu(pid: number) {
    this._disconnectedPids.add(pid);
    const proxy = this._guestProxies.get(pid);
    const cpu = proxy?.fallbackCpu || createCpuPlayer(pid, { delayMs: 650 });
    this._cpuPlayers.set(pid, cpu);
    this._guestProxies.delete(pid);

    // Replace player reference inside running Majiang.Game so future turns run on CPU
    if (this._game && Array.isArray((this._game as any)._players)) {
      (this._game as any)._players[pid] = cpu;
    }

    // Flush any pending callback on the disconnected proxy via the shadow CPU
    if (proxy) {
      proxy.takeOverWithFallbackCpu();
    }

    if (!this.isQuickMatch) {
      const updatedPlayers = this._state.players.map((p) =>
        p.id === pid ? { ...p, isHuman: false } : p
      );
      this.updateState({ players: updatedPlayers });

      const currentSeatIdx = this.getCurrentPlayerIds().indexOf(pid);
      const seatLabel = SEAT_NAMES[currentSeatIdx >= 0 ? currentSeatIdx : pid];

      // Notify other players in private rooms
      this.broadcast({
        type: 'player_disconnected',
        seatIndex: pid,
        data: {
          message: `座席 ${seatLabel} のプレイヤーが切断されたため、CPUボットが代打に入りました。`,
        },
      });
    }
  }

  private startGame() {
    this.setStatus('playing');

    // Create Local Human Player for Host (Seat 0)
    class HostHumanPlayer extends Majiang.Player {
      private _authority: MahjongHostAuthority;
      private _pendingCb?: (reply?: any) => void;

      constructor(authority: MahjongHostAuthority) {
        super();
        this._authority = authority;
      }

      get hasPendingCallback() {
        return !!this._pendingCb;
      }

      action(msg: any, callback?: (reply?: any) => void) {
        if (callback) {
          this._pendingCb = callback;
        }
        super.action(msg, callback);
      }

      action_kaiju(kaiju: any) {
        this._authority.handleHostKaiju(kaiju);
        this.reply({});
      }

      action_qipai(qipai: any) {
        this._authority.handleHostQipai(qipai);
        this.reply({});
      }

      action_zimo(zimo: any, gangzimo?: boolean) {
        this._authority.handleHostZimo(zimo, gangzimo);
        if (zimo.l === this._menfeng) {
          this._authority.computeHostTurnActions();
        } else {
          this.reply({});
        }
      }

      action_dapai(dapai: any) {
        this._authority.handleHostDapai(dapai);
        if (dapai.l !== this._menfeng) {
          this._authority.computeHostCallActions(dapai);
        } else {
          this.reply({});
        }
      }

      action_fulou(fulou: any) {
        this._authority.handleHostFulou(fulou);
        if (fulou.l === this._menfeng && !fulou.m.match(/^[mpsz]\d{4}/)) {
          this._authority.computeHostDiscardOnlyActions();
        } else {
          this.reply({});
        }
      }

      action_gang(gang: any) {
        this._authority.handleHostGang(gang);
        if (gang.l !== this._menfeng && !gang.m.match(/^[mpsz]\d{4}$/)) {
          const chankan = computePlayerChankanActions(this, gang);
          if (chankan.ron) {
            this._authority.setHostAvailableActions(chankan);
            return;
          }
        }
        this.reply({});
      }

      kaigang(kaigang: any) {
        super.kaigang(kaigang);
        this._authority.handleHostKaigang(kaigang);
      }

      action_kaigang(kaigang: any) {
        this._authority.handleHostKaigang(kaigang);
      }

      action_hule(hule: any) {
        this._authority.handleHostHule(hule);
        // Hold reply until Host clicks Next Round in AgariModal
      }

      action_pingju(pingju: any) {
        this._authority.handleHostPingju(pingju);
        // Hold reply until Host clicks Next Round in AgariModal
      }

      action_jieju(paipu: any) {
        this._authority.handleHostJieju(paipu);
        this.reply({});
      }

      reply(res: any = {}) {
        const cb = this._pendingCb;
        this._pendingCb = undefined;
        if (cb) cb(res);
      }
    }

    this._humanHostPlayer = new HostHumanPlayer(this);

    // Build the 4 players for Majiang.Game indexed by seatIndex (0..3)
    const majiangPlayers: Player[] = [];

    for (let i = 0; i < 4; i++) {
      if (i === this.mySeatIndex) {
        majiangPlayers.push(this._humanHostPlayer);
        continue;
      }
      const assignment = this.players.find((p) => p.seatIndex === i);
      if (!this.isLocalAgentSeat(i) && this._guestProxies.has(i)) {
        majiangPlayers.push(this._guestProxies.get(i)!);
      } else {
        const node = this._seatNodes.find((n) => n.seatIndex === i);
        const cp = assignment?.cpuProfile;
        const cpu = createCpuPlayer(i, {
          nameOverride: cp?.name || assignment?.playerName,
          delayMs: node?.pace ?? cp?.delayMs ?? 540 + Math.floor(Math.random() * 540),
          difficultyOverride: node?.tier ?? cp?.difficulty ?? assignment?.difficulty,
          playStyleOverride: node?.style ?? cp?.playStyle,
        });
        this._cpuPlayers.set(i, cpu);
        majiangPlayers.push(cpu);
      }
    }

    this._game = new Majiang.Game(
      majiangPlayers,
      (paipu) => this.handleHostJieju(paipu),
      this._rule
    );

    this._game.model.player = [0, 1, 2, 3].map(
      (i) => this.players.find((p) => p.seatIndex === i)?.playerName || `Player ${i + 1}`
    );
    this._game._speed = 1;
    this._game._dwell = 250;

    this.updateState({
      gameStatus: 'playing',
      scores: [25000, 25000, 25000, 25000],
    });

    this._game.kaiju(0);
  }

  // Host Action handlers
  private handleHostKaiju(kaiju: any) {
    this.broadcast({
      type: 'table_sync',
      data: { type: 'kaiju', ...kaiju },
    });
    this.dispatchEvent({
      type: 'game_start',
      title: kaiju.title || '麻雀ゲーム',
      players: kaiju.player || this.players.map((p) => p.playerName),
    });
  }

  private handleHostQipai(qipai: any) {
    const model = this._humanHostPlayer?.model || this._game?.model;
    const myMenfeng: number = this._humanHostPlayer?._menfeng ?? 0;
    this._myMenfeng = myMenfeng;
    const playerIds: number[] = model?.player_id ? [...model.player_id] : [0, 1, 2, 3];
    this._playerIds = playerIds;

    const roundWind = SEAT_NAMES[qipai.zhuangfeng % 4] || '東';
    const roundNumber = qipai.jushu + 1;
    const maxWindIdx = this._rule['場数'] === 1 ? 0 : 1;
    const isAllLast =
      (qipai.zhuangfeng === maxWindIdx && roundNumber === 4) ||
      qipai.zhuangfeng > maxWindIdx;

    const round: RoundInfo = {
      gameType: this._rule['場数'] === 1 ? 'tonpuu' : 'hanchan',
      wind: roundWind,
      roundNumber,
      displayName: isAllLast
        ? `${roundWind}${roundNumber}局 (オーラス)`
        : `${roundWind}${roundNumber}局`,
      honba: qipai.changbang || 0,
      riichiSticks: qipai.lizhibang || 0,
      dealerIndex: 0,
      isAllLast,
    };

    const scores = [...(qipai.defen || [25000, 25000, 25000, 25000])];
    const players = buildSeatPlayersInfo(
      playerIds,
      this.players,
      scores,
      this._disconnectedPids,
      this.mySeatIndex,
      this.isQuickMatch
    );

    const myShoupaiStr = qipai.shoupai?.[myMenfeng] || '';
    const myShoupai = myShoupaiStr ? Majiang.Shoupai.fromString(myShoupaiStr) : this._humanHostPlayer?.shoupai;
    const myHand = computeHandInfo(myShoupai);
    const doraIndicator = toStandardTile(qipai.baopai);

    this.updateState({
      round,
      scores,
      players,
      doraIndicators: [doraIndicator],
      discards: [[], [], [], []],
      melds: [[], [], [], []],
      remainingTiles: 70,
      activeTurn: 0,
      roundResult: null,
      myHand,
      availableActions: getEmptyActions(),
    });

    this.dispatchEvent({
      type: 'round_start',
      round,
      scores,
      doraIndicator,
    });
  }

  private handleHostZimo(zimo: any, _gangzimo?: boolean) {
    const remaining = this._game?.model.shan?.paishu ?? Math.max(0, this._state.remainingTiles - 1);
    const players = this._state.players.map((p, idx) => {
      const meldCount = this._state.melds[idx]?.length || 0;
      const base = Math.max(1, 13 - meldCount * 3);
      return { ...p, handCount: idx === zimo.l ? base + 1 : base };
    });

    const patch: Partial<MahjongGameState> = {
      remainingTiles: remaining,
      activeTurn: zimo.l,
      players,
    };

    if (zimo.l === this._myMenfeng && this._humanHostPlayer?.shoupai) {
      patch.myHand = computeHandInfo(this._humanHostPlayer.shoupai);
    }

    this.updateState(patch);
    this.dispatchEvent({
      type: 'zimo',
      player: zimo.l,
      tile: zimo.p ? toStandardTile(zimo.p) : undefined,
      remainingTiles: remaining,
    });
  }

  private handleHostDapai(dapai: any) {
    const stdTile = toStandardTile(dapai.p);
    const isRiichi = dapai.p.includes('*');
    const isTsumogiri = dapai.p.includes('_');

    const discardItem: DiscardTile = {
      tile: stdTile,
      raw: dapai.p,
      isRiichi,
      isTsumogiri,
      isCalled: false,
    };

    const newDiscards = this._state.discards.map((pond, idx) =>
      idx === dapai.l ? [...pond, discardItem] : pond
    );

    const players = this._state.players.map((p, idx) => {
      if (idx === dapai.l) {
        const meldCount = this._state.melds[idx]?.length || 0;
        return {
          ...p,
          isRiichi: p.isRiichi || isRiichi,
          handCount: Math.max(1, 13 - meldCount * 3),
        };
      }
      return p;
    });

    const patch: Partial<MahjongGameState> = {
      discards: newDiscards,
      players,
      lastDiscard: { seat: dapai.l, tile: stdTile, isRiichi },
      availableActions: getEmptyActions(),
    };

    if (dapai.l === this._myMenfeng && this._humanHostPlayer?.shoupai) {
      patch.myHand = computeHandInfo(this._humanHostPlayer.shoupai);
    }

    this.updateState(patch);
    soundManager.playTileDiscard();
    this.dispatchEvent({
      type: 'dapai',
      player: dapai.l,
      tile: stdTile,
      isRiichi,
      isTsumogiri,
    });
    if (isRiichi) {
      soundManager.playRiichi();
      this.dispatchEvent({ type: 'riichi_declared', player: dapai.l });
    }
  }

  private handleHostFulou(fulou: any) {
    const seat = fulou.l;
    const meldObj = parseMeld(fulou.m);

    const newDiscards = markCalledDiscard(this._state.discards, seat, fulou.m);

    const newMelds = this._state.melds.map((mList, idx) =>
      idx === seat ? [...mList, meldObj] : mList
    );

    const players = this._state.players.map((p, idx) =>
      idx === seat
        ? { ...p, menzen: p.menzen && meldObj.type === 'ankan', melds: newMelds[idx] }
        : p
    );

    const patch: Partial<MahjongGameState> = {
      discards: newDiscards,
      melds: newMelds,
      players,
      activeTurn: seat,
    };

    if (seat === this._myMenfeng && this._humanHostPlayer?.shoupai) {
      patch.myHand = computeHandInfo(this._humanHostPlayer.shoupai);
    }

    this.updateState(patch);
    soundManager.playCall();
    this.dispatchEvent({ type: 'fulou', player: seat, meld: meldObj });
  }

  private handleHostGang(gang: any) {
    const seat = gang.l;
    const meldObj = parseMeld(gang.m);

    const newMelds = this._state.melds.map((row, idx) => {
      if (idx === seat) {
        if (meldObj.type === 'kakan') {
          const basePrefix = meldObj.raw.slice(0, 5);
          return row.map((m) => (m.raw.startsWith(basePrefix) ? meldObj : m));
        }
        return [...row, meldObj];
      }
      return row;
    });

    const players = this._state.players.map((p, idx) =>
      idx === seat ? { ...p, melds: newMelds[idx] } : p
    );

    const patch: Partial<MahjongGameState> = {
      melds: newMelds,
      players,
      activeTurn: seat,
    };

    if (seat === this._myMenfeng && this._humanHostPlayer?.shoupai) {
      patch.myHand = computeHandInfo(this._humanHostPlayer.shoupai);
    }

    this.updateState(patch);
    soundManager.playCall();
    this.dispatchEvent({ type: 'gang', player: seat, meld: meldObj });
  }

  private handleHostKaigang(kaigang: any) {
    const dora = toStandardTile(kaigang.baopai);
    this.updateState({
      doraIndicators: [...this._state.doraIndicators, dora],
    });
    this.dispatchEvent({ type: 'kaigang', doraIndicator: dora });
  }

  private handleHostHule(hule: any) {
    const deltaScores = hule.fenpei || [0, 0, 0, 0];
    const newScores = this._state.scores.map((s, idx) => s + (deltaScores[idx] || 0));
    const isTobi = !!this._rule['トビ終了あり'] && newScores.some((s) => s < 0);

    const roundResult = buildHuleRoundResult(
      hule,
      this._state.scores,
      this._state.doraIndicators,
      this._state.players,
      this._state.lastDiscard?.tile,
      this._game?.model?.shoupai,
      this.getRevealedHands(false),
      isTobi
    );

    soundManager.playWin();
    this.updateState({
      gameStatus: 'round_end',
      scores: newScores,
      roundResult,
      availableActions: getEmptyActions(),
    });
    this.dispatchEvent({ type: 'round_end', result: roundResult });
  }

  private handleHostPingju(pingju: any) {
    const deltaScores = pingju.fenpei || [0, 0, 0, 0];
    const newScores = this._state.scores.map((s, idx) => s + (deltaScores[idx] || 0));
    const isTobi = !!this._rule['トビ終了あり'] && newScores.some((s) => s < 0);

    const roundResult: RoundResult = {
      type: 'pingju',
      name: pingju.name || '荒牌平局 (流局)',
      deltaScores,
      initialScores: [...this._state.scores],
      doraIndicators: [...this._state.doraIndicators],
      revealedHands: this.getRevealedHands(true),
      isGameOver: isTobi,
    };

    soundManager.playRyukyoku();
    this.updateState({
      gameStatus: 'round_end',
      scores: newScores,
      roundResult,
      availableActions: getEmptyActions(),
    });
    this.dispatchEvent({ type: 'round_end', result: roundResult });
  }

  private handleHostJieju(paipu: any) {
    const playerIds = this.getCurrentPlayerIds();
    const defenByPid: number[] = paipu?.defen || [0, 1, 2, 3].map((pid) => {
      const seat = playerIds.indexOf(pid);
      return seat >= 0 ? this._state.scores[seat] : 25000;
    });
    const seatScores = [0, 1, 2, 3].map((seat) => defenByPid[playerIds[seat]] ?? this._state.scores[seat]);
    const finalResult = buildFinalGameResult(
      defenByPid,
      playerIds,
      this.players,
      this._state.round.gameType,
      this._disconnectedPids,
      this.mySeatIndex,
      this.isQuickMatch
    );

    soundManager.playGameOver();
    this.updateState({
      scores: seatScores,
      finalResult,
      roundResult: this._state.roundResult ? { ...this._state.roundResult, isGameOver: true } : null,
      gameStatus: 'game_over',
      availableActions: getEmptyActions(),
    });
    this.dispatchEvent({
      type: 'game_over',
      finalScores: seatScores,
      ranks: finalResult.rankings.map((r) => r.rank),
    });
  }

  public setHostAvailableActions(actions: AvailableActions) {
    this.updateState({ availableActions: actions });
  }

  // Action calculation for Host (dynamic _menfeng seat)
  public computeHostTurnActions() {
    if (!this._humanHostPlayer) return;
    this.updateState({
      availableActions: computePlayerTurnActions(this._humanHostPlayer),
    });
  }

  public computeHostCallActions(dapai: any) {
    if (!this._humanHostPlayer) return;
    const callActions = computePlayerCallActions(this._humanHostPlayer, dapai);
    if (callActions.pass) {
      this.updateState({ availableActions: callActions });
    } else {
      this._humanHostPlayer.reply({});
    }
  }

  public computeHostDiscardOnlyActions() {
    if (!this._humanHostPlayer) return;
    this.updateState({
      availableActions: computePlayerDiscardOnlyActions(this._humanHostPlayer),
    });
  }

  // UI Commands (Host Actions)
  public discard(tile: string, isTsumogiri = false) {
    const mjTile = resolveDapaiToken(this._humanHostPlayer, tile, isTsumogiri, false);
    this.updateState({ availableActions: this.emptyActions() });
    this._humanHostPlayer?.reply({ dapai: mjTile });
  }

  public declareRiichi(tile: string, isTsumogiri = false) {
    const mjTile = resolveDapaiToken(this._humanHostPlayer, tile, isTsumogiri, true);
    this.updateState({ availableActions: this.emptyActions() });
    this._humanHostPlayer?.reply({ dapai: mjTile });
  }

  public declareTsumo() {
    this.updateState({ availableActions: this.emptyActions() });
    this._humanHostPlayer?.reply({ hule: '-' });
  }

  public declareRon() {
    this.updateState({ availableActions: this.emptyActions() });
    this._humanHostPlayer?.reply({ hule: '-' });
  }

  public callChi(meld: string) {
    this.updateState({ availableActions: this.emptyActions() });
    this._humanHostPlayer?.reply({ fulou: meld });
  }

  public callPeng(meld: string) {
    this.updateState({ availableActions: this.emptyActions() });
    this._humanHostPlayer?.reply({ fulou: meld });
  }

  public callGang(meld: string) {
    this.updateState({ availableActions: this.emptyActions() });
    if (meld.match(/^[mpsz]\d{4}[\+\=\-]/)) {
      this._humanHostPlayer?.reply({ fulou: meld });
    } else {
      this._humanHostPlayer?.reply({ gang: meld });
    }
  }

  public passAction() {
    this.updateState({ availableActions: this.emptyActions() });
    this._humanHostPlayer?.reply({});
  }

  public declareKyuushuu() {
    this.updateState({ availableActions: this.emptyActions() });
    this._humanHostPlayer?.reply({ daopai: '-' });
  }

  public nextRound() {
    if (this._game && this._state.gameStatus === 'round_end') {
      this.updateState({
        gameStatus: 'playing',
        roundResult: null,
        availableActions: this.emptyActions(),
      });
      if (this._humanHostPlayer?.hasPendingCallback) {
        this._humanHostPlayer.reply({});
      } else {
        this._game.last();
      }
    }
  }

  public leave() {
    if (this._game) {
      try {
        this._game.stop();
      } catch {}
    }
    if (this._peer) {
      try {
        this._peer.destroy();
      } catch {}
    }
    this.setStatus('disconnected');
  }

  private emptyActions(): AvailableActions {
    return {
      canDiscard: false,
      discardableTiles: [],
      riichi: { allowed: false, discardTiles: [] },
      tsumo: false,
      ron: false,
      chi: [],
      peng: [],
      gang: [],
      pass: false,
      kyuushuu: false,
    };
  }

  private getInitialState(gameMode: 'tonpuu' | 'hanchan'): MahjongGameState {
    const initialPlayers: PlayerInfo[] = [0, 1, 2, 3].map((idx) => {
      const p = this.players.find((pl) => pl.seatIndex === idx) || this.players[idx];
      const image =
        p?.image || (p?.avatarId ? `/characters/${p.avatarId}/idle.webp` : undefined);
      return {
        id: idx,
        name: p?.playerName || `Seat ${SEAT_NAMES[idx]}`,
        shortName: p?.playerName || `Seat ${SEAT_NAMES[idx]}`,
        image,
        seat: SEAT_NAMES[idx],
        seatIndex: idx,
        score: 25000,
        isHuman: this.isQuickMatch ? true : (p?.isHuman ?? false),
        isLocal: idx === this.mySeatIndex,
        isDealer: idx === 0,
        isRiichi: false,
        menzen: true,
        melds: [],
        discards: [],
        handCount: 13,
        difficulty: this.isQuickMatch ? undefined : p?.difficulty,
        levelLabel: this.isQuickMatch ? undefined : p?.levelLabel,
        title: this.isQuickMatch ? undefined : p?.title,
        avatar: p?.avatar || {
          emoji: '👤',
          bgGradient: 'from-emerald-600 via-teal-700 to-slate-900',
          ringColor: 'ring-emerald-400',
          badgeBg: 'bg-emerald-500/20 text-emerald-300',
          textColor: 'text-emerald-300',
        },
      };
    });

    return {
      gameStatus: 'idle',
      isPaused: false,
      speedMode: 'normal',
      round: {
        gameType: gameMode,
        wind: '東',
        roundNumber: 1,
        displayName: '東1局',
        honba: 0,
        riichiSticks: 0,
        dealerIndex: 0,
        isAllLast: false,
      },
      scores: [25000, 25000, 25000, 25000],
      myHand: {
        tiles: [],
        concealedTiles: [],
        tsumoTile: null,
        melds: [],
        isTenpai: false,
        shanten: 8,
        waits: [],
      },
      doraIndicators: [],
      discards: [[], [], [], []],
      melds: [[], [], [], []],
      remainingTiles: 70,
      activeTurn: 0,
      availableActions: this.emptyActions(),
      players: initialPlayers,
      roundResult: null,
      finalResult: null,
      lastDiscard: null,
    };
  }
}

// ============================================================================
// 2. GUEST CLIENT IMPLEMENTATION
// ============================================================================

/**
 * Guest Table Client:
 * Connects to Host's Table Authority over PeerJS, receives sanitized game state,
 * and transmits human actions back to the Host.
 */
export class MahjongGuestClient implements PeerMultiplayerSession {
  public readonly isHost = false;
  public readonly isQuickMatch: boolean;
  public readonly mySeatIndex: number;
  public readonly myRole: MultiplayerRole = 'guest';
  public readonly roomCode: string;
  public readonly players: MultiplayerPlayer[];

  private _hostPeerId: string;
  private _peer: any = null;
  private _conn: DataConnection | null = null;
  private _status: MultiplayerSessionStatus = 'connecting';
  private _state: MahjongGameState;
  private _stateListeners: Set<(state: MahjongGameState) => void> = new Set();
  private _eventListeners: Set<(event: MahjongEvent) => void> = new Set();
  private _statusListeners: Set<(status: MultiplayerSessionStatus) => void> = new Set();
  private _ticketId: string;
  private _myShoupai: Shoupai | null = null;
  private _myMenfeng: number;
  private _playerIds: number[] = [0, 1, 2, 3];
  private _rule: RuleConfig;
  private _disconnectedPids: Set<number> = new Set();
  private _heartbeatTimer?: ReturnType<typeof setInterval>;

  constructor(options: {
    roomCode: string;
    seatIndex: number;
    hostPeerId: string;
    ticketId: string;
    players: MultiplayerPlayer[];
    gameMode: 'tonpuu' | 'hanchan';
    isQuickMatch?: boolean;
  }) {
    this.roomCode = options.roomCode;
    this.isQuickMatch = Boolean(options.isQuickMatch);
    this.mySeatIndex = options.seatIndex;
    this._myMenfeng = options.seatIndex;
    this._hostPeerId = options.hostPeerId;
    this._ticketId = options.ticketId;
    this.players = [...options.players].sort((a, b) => a.seatIndex - b.seatIndex);
    this._rule = createStandardRules({ gameType: options.gameMode });
    this._state = this.getInitialState(options.gameMode);
  }

  public get myMenfeng() {
    return this._myMenfeng;
  }

  public get status() {
    return this._status;
  }

  public getState(): MahjongGameState {
    return this._state;
  }

  public onStateChange(listener: (state: MahjongGameState) => void): () => void {
    this._stateListeners.add(listener);
    listener(this._state);
    return () => this._stateListeners.delete(listener);
  }

  public onEvent(listener: (event: MahjongEvent) => void): () => void {
    this._eventListeners.add(listener);
    return () => this._eventListeners.delete(listener);
  }

  public onStatusChange(listener: (status: MultiplayerSessionStatus) => void): () => void {
    this._statusListeners.add(listener);
    listener(this._status);
    return () => this._statusListeners.delete(listener);
  }

  private setStatus(status: MultiplayerSessionStatus) {
    this._status = status;
    this._statusListeners.forEach((l) => l(status));
  }

  private updateState(partial: Partial<MahjongGameState>) {
    this._state = { ...this._state, ...partial };
    this._stateListeners.forEach((l) => l(this._state));
  }

  private dispatchEvent(event: MahjongEvent) {
    this._eventListeners.forEach((l) => l(event));
  }

  public async connect(): Promise<void> {
    const [PeerClass, iceServers] = await Promise.all([getPeerClass(), resolveIceServers()]);
    this.setStatus('connecting');

    const myAssignment = this.players.find((p) => p.seatIndex === this.mySeatIndex);
    const guestPeerId = myAssignment?.peerId || `guest_${this.mySeatIndex}_${Date.now()}`;

    this._peer = new PeerClass(guestPeerId, {
      debug: 1,
      config: {
        iceServers,
      },
    });

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      let attempts = 0;
      const maxAttempts = 5;
      let retryTimer: ReturnType<typeof setTimeout> | null = null;
      let connOpenTimer: ReturnType<typeof setTimeout> | null = null;

      const cleanupTimers = () => {
        if (retryTimer) {
          clearTimeout(retryTimer);
          retryTimer = null;
        }
        if (connOpenTimer) {
          clearTimeout(connOpenTimer);
          connOpenTimer = null;
        }
      };

      const attemptConnect = () => {
        if (settled || !this._peer || this._peer.destroyed) return;
        attempts++;

        try {
          if (this._conn) {
            try {
              this._conn.close();
            } catch {}
          }

          const conn = this._peer.connect(this._hostPeerId, { reliable: true });
          this._conn = conn;

          if (connOpenTimer) clearTimeout(connOpenTimer);
          connOpenTimer = setTimeout(() => {
            if (!settled && (!conn || !conn.open)) {
              scheduleRetry('Connection open timeout');
            }
          }, 3000);

          conn.on('open', () => {
            cleanupTimers();
            this.setStatus('ready');
            conn.send({
              type: 'join',
              seatIndex: this.mySeatIndex,
              data: {
                ticketId: this._ticketId,
              },
            });
            if (this._heartbeatTimer) clearInterval(this._heartbeatTimer);
            this._heartbeatTimer = setInterval(() => {
              if (this._conn && this._conn.open) {
                try {
                  this._conn.send({ type: 'ping', timestamp: Date.now() });
                } catch {}
              }
            }, 10000);

            if (!settled) {
              settled = true;
              resolve();
            }
          });

          conn.on('data', (raw: unknown) => {
            this.handleHostMessage(raw as PeerNetworkMessage);
          });

          conn.on('close', () => {
            if (!settled) return;
            if (this._heartbeatTimer) {
              clearInterval(this._heartbeatTimer);
              this._heartbeatTimer = undefined;
            }
            this.setStatus('disconnected');
          });

          conn.on('error', (err: any) => {
            console.error('[Guest] Connection error:', err);
            if (!settled) {
              scheduleRetry(err?.message || 'Connection error');
            }
          });
        } catch (err: any) {
          scheduleRetry(err?.message || 'Connect exception');
        }
      };

      const scheduleRetry = (reason: string) => {
        if (settled) return;
        if (attempts >= maxAttempts) {
          cleanupTimers();
          settled = true;
          this.setStatus('error');
          reject(new Error(`Unable to connect to host (${reason})`));
          return;
        }
        const delayMs = 600 * attempts;
        if (retryTimer) clearTimeout(retryTimer);
        retryTimer = setTimeout(attemptConnect, delayMs);
      };

      this._peer.on('open', () => {
        attemptConnect();
      });

      this._peer.on('error', (err: any) => {
        console.error('[Guest] Peer error:', err);
        if (!settled && err?.type === 'peer-unavailable') {
          scheduleRetry('Host peer not registered yet');
          return;
        }
        if (!settled) {
          cleanupTimers();
          settled = true;
          this.setStatus('error');
          reject(err);
        } else {
          this.setStatus('error');
        }
      });
    });
  }

  private handleHostMessage(msg: PeerNetworkMessage) {
    if (msg.type === 'table_sync') {
      this.handleTableSync(msg.data);
    } else if (msg.type === 'turn_action_request') {
      this.setStatus('playing');
      const data = msg.data || {};
      this.updateState({
        activeTurn: this._myMenfeng,
        availableActions: data.availableActions || this.emptyActions(),
      });
    } else if (msg.type === 'call_action_request') {
      const data = msg.data || {};
      this.updateState({
        availableActions: data.availableActions || this.emptyActions(),
      });
    } else if (msg.type === 'player_disconnected') {
      const discPid = msg.seatIndex;
      if (discPid !== undefined) {
        this._disconnectedPids.add(discPid);
        if (!this.isQuickMatch) {
          const players = this._state.players.map((p) =>
            p.id === discPid ? { ...p, isHuman: false } : p
          );
          this.updateState({ players });
        }
      }
    }
  }

  private handleTableSync(data: any) {
    if (!data) return;

    if (data.type === 'kaiju') {
      this.dispatchEvent({
        type: 'game_start',
        title: data.title || '麻雀ゲーム',
        players: data.player || this.players.map((p) => p.playerName),
      });
    } else if (data.type === 'qipai') {
      if (typeof data.myMenfeng === 'number') {
        this._myMenfeng = data.myMenfeng;
      }
      if (Array.isArray(data.playerIds)) {
        this._playerIds = data.playerIds;
      }

      const roundWind = SEAT_NAMES[data.zhuangfeng % 4] || '東';
      const roundNumber = data.jushu + 1;
      const maxWindIdx = this._state.round.gameType === 'tonpuu' ? 0 : 1;
      const isAllLast =
        (data.zhuangfeng === maxWindIdx && roundNumber === 4) ||
        data.zhuangfeng > maxWindIdx;

      const round: RoundInfo = {
        gameType: this._state.round.gameType,
        wind: roundWind,
        roundNumber,
        displayName: isAllLast
          ? `${roundWind}${roundNumber}局 (オーラス)`
          : `${roundWind}${roundNumber}局`,
        honba: data.changbang || 0,
        riichiSticks: data.lizhibang || 0,
        dealerIndex: 0,
        isAllLast,
      };

      const scores = [...(data.defen || [25000, 25000, 25000, 25000])];
      const players = buildSeatPlayersInfo(
        this._playerIds,
        this.players,
        scores,
        this._disconnectedPids,
        this.mySeatIndex,
        this.isQuickMatch
      );

      let myHand = this._state.myHand;
      if (data.shoupai) {
        this._myShoupai = Majiang.Shoupai.fromString(data.shoupai);
        myHand = computeHandInfo(this._myShoupai);
      }

      const doraIndicator = toStandardTile(data.baopai);

      this.updateState({
        gameStatus: 'playing',
        round,
        scores,
        players,
        myHand,
        doraIndicators: [doraIndicator],
        discards: [[], [], [], []],
        melds: [[], [], [], []],
        remainingTiles: 70,
        activeTurn: 0,
        roundResult: null,
        availableActions: this.emptyActions(),
      });
      this.dispatchEvent({
        type: 'round_start',
        round,
        scores,
        doraIndicator,
      });
    } else if (data.type === 'zimo') {
      const remaining =
        typeof data.remaining === 'number'
          ? data.remaining
          : Math.max(0, this._state.remainingTiles - 1);
      const isSelf = data.l === this._myMenfeng;

      const players = this._state.players.map((p, idx) => {
        const meldCount = this._state.melds[idx]?.length || 0;
        const base = Math.max(1, 13 - meldCount * 3);
        return { ...p, handCount: idx === data.l ? base + 1 : base };
      });

      const patch: Partial<MahjongGameState> = {
        remainingTiles: remaining,
        activeTurn: data.l,
        players,
      };

      if (isSelf && data.p && this._myShoupai) {
        this._myShoupai.zimo(data.p);
        patch.myHand = computeHandInfo(this._myShoupai);
      }

      this.updateState(patch);
      this.dispatchEvent({
        type: 'zimo',
        player: data.l,
        tile: data.p ? toStandardTile(data.p) : undefined,
        remainingTiles: remaining,
      });
    } else if (data.type === 'dapai') {
      const stdTile = toStandardTile(data.p);
      const isRiichi = data.p.includes('*');
      const isTsumogiri = data.p.includes('_');

      const discardItem: DiscardTile = {
        tile: stdTile,
        raw: data.p,
        isRiichi,
        isTsumogiri,
        isCalled: false,
      };

      const newDiscards = this._state.discards.map((pond, idx) =>
        idx === data.l ? [...pond, discardItem] : pond
      );

      const players = this._state.players.map((p, idx) => {
        if (idx === data.l) {
          const meldCount = this._state.melds[idx]?.length || 0;
          return {
            ...p,
            isRiichi: p.isRiichi || isRiichi,
            handCount: Math.max(1, 13 - meldCount * 3),
          };
        }
        return p;
      });

      const patch: Partial<MahjongGameState> = {
        discards: newDiscards,
        players,
        lastDiscard: { seat: data.l, tile: stdTile, isRiichi },
        availableActions: this.emptyActions(),
      };

      if (data.l === this._myMenfeng && this._myShoupai) {
        this._myShoupai.dapai(data.p);
        patch.myHand = computeHandInfo(this._myShoupai);
      }

      this.updateState(patch);
      soundManager.playTileDiscard();
      this.dispatchEvent({
        type: 'dapai',
        player: data.l,
        tile: stdTile,
        isRiichi,
        isTsumogiri,
      });
      if (isRiichi) {
        soundManager.playRiichi();
        this.dispatchEvent({ type: 'riichi_declared', player: data.l });
      }
    } else if (data.type === 'fulou') {
      const seat = data.l;
      const meldObj = parseMeld(data.m);

      const newDiscards = markCalledDiscard(this._state.discards, seat, data.m);

      const newMelds = this._state.melds.map((mList, idx) =>
        idx === seat ? [...mList, meldObj] : mList
      );

      const players = this._state.players.map((p, idx) =>
        idx === seat
          ? { ...p, menzen: p.menzen && meldObj.type === 'ankan', melds: newMelds[idx] }
          : p
      );

      const patch: Partial<MahjongGameState> = {
        discards: newDiscards,
        melds: newMelds,
        players,
        activeTurn: seat,
      };

      if (seat === this._myMenfeng && this._myShoupai) {
        this._myShoupai.fulou(data.m);
        patch.myHand = computeHandInfo(this._myShoupai);
      }

      this.updateState(patch);
      soundManager.playCall();
      this.dispatchEvent({ type: 'fulou', player: seat, meld: meldObj });
    } else if (data.type === 'gang') {
      const seat = data.l;
      const meldObj = parseMeld(data.m);

      const newMelds = this._state.melds.map((row, idx) => {
        if (idx === seat) {
          if (meldObj.type === 'kakan') {
            const basePrefix = meldObj.raw.slice(0, 5);
            return row.map((m) => (m.raw.startsWith(basePrefix) ? meldObj : m));
          }
          return [...row, meldObj];
        }
        return row;
      });

      const players = this._state.players.map((p, idx) =>
        idx === seat ? { ...p, melds: newMelds[idx] } : p
      );

      const patch: Partial<MahjongGameState> = {
        melds: newMelds,
        players,
        activeTurn: seat,
      };

      if (seat === this._myMenfeng && this._myShoupai) {
        this._myShoupai.gang(data.m);
        patch.myHand = computeHandInfo(this._myShoupai);
      }

      this.updateState(patch);
      soundManager.playCall();
      this.dispatchEvent({ type: 'gang', player: seat, meld: meldObj });
    } else if (data.type === 'kaigang') {
      const dora = toStandardTile(data.baopai);
      this.updateState({
        doraIndicators: [...this._state.doraIndicators, dora],
      });
      this.dispatchEvent({ type: 'kaigang', doraIndicator: dora });
    } else if (data.type === 'hule') {
      const deltaScores = data.fenpei || [0, 0, 0, 0];
      const newScores = this._state.scores.map((s, idx) => s + (deltaScores[idx] || 0));
      const isTobi = newScores.some((s) => s < 0);

      const roundResult = buildHuleRoundResult(
        data,
        this._state.scores,
        this._state.doraIndicators,
        this._state.players,
        this._state.lastDiscard?.tile,
        undefined,
        data.revealedHands,
        isTobi
      );

      soundManager.playWin();
      this.updateState({
        gameStatus: 'round_end',
        scores: newScores,
        roundResult,
        availableActions: this.emptyActions(),
      });
      this.dispatchEvent({ type: 'round_end', result: roundResult });
    } else if (data.type === 'pingju') {
      const deltaScores = data.fenpei || [0, 0, 0, 0];
      const newScores = this._state.scores.map((s, idx) => s + (deltaScores[idx] || 0));
      const isTobi = newScores.some((s) => s < 0);

      const roundResult: RoundResult = {
        type: 'pingju',
        name: data.name || '荒牌平局 (流局)',
        deltaScores,
        initialScores: [...this._state.scores],
        doraIndicators: [...this._state.doraIndicators],
        revealedHands: data.revealedHands,
        isGameOver: isTobi,
      };

      soundManager.playRyukyoku();
      this.updateState({
        gameStatus: 'round_end',
        scores: newScores,
        roundResult,
        availableActions: this.emptyActions(),
      });
      this.dispatchEvent({ type: 'round_end', result: roundResult });
    } else if (data.type === 'jieju') {
      const playerIds = Array.isArray(data.playerIds) ? data.playerIds : this._playerIds;
      const defenByPid: number[] = data.paipu?.defen || [0, 1, 2, 3].map((pid) => {
        const seat = playerIds.indexOf(pid);
        return seat >= 0 ? this._state.scores[seat] : 25000;
      });
      const seatScores = [0, 1, 2, 3].map((seat) => defenByPid[playerIds[seat]] ?? this._state.scores[seat]);
      const finalResult = buildFinalGameResult(
        defenByPid,
        playerIds,
        this.players,
        this._state.round.gameType,
        this._disconnectedPids,
        this.mySeatIndex,
        this.isQuickMatch
      );

      soundManager.playGameOver();
      this.updateState({
        scores: seatScores,
        finalResult,
        roundResult: this._state.roundResult ? { ...this._state.roundResult, isGameOver: true } : null,
        gameStatus: 'game_over',
        availableActions: this.emptyActions(),
      });
      this.dispatchEvent({
        type: 'game_over',
        finalScores: seatScores,
        ranks: finalResult.rankings.map((r) => r.rank),
      });
    }
  }

  private sendReply(reply: any) {
    if (this._conn && this._conn.open) {
      this._conn.send({
        type: 'player_action_reply',
        seatIndex: this.mySeatIndex,
        data: reply,
      });
    }
    this.updateState({ availableActions: this.emptyActions() });
  }

  // Guest UI commands
  private resolveGuestDapai(tile: string, isTsumogiri: boolean, isRiichi: boolean): string {
    const pseudoPlayer = {
      shoupai: this._myShoupai,
      get_dapai: (s: Shoupai) => Majiang.Game.get_dapai(this._rule, s),
    };
    return resolveDapaiToken(pseudoPlayer, tile, isTsumogiri, isRiichi);
  }

  public discard(tile: string, isTsumogiri = false) {
    const mjTile = this.resolveGuestDapai(tile, isTsumogiri, false);
    this.sendReply({ dapai: mjTile });
  }

  public declareRiichi(tile: string, isTsumogiri = false) {
    const mjTile = this.resolveGuestDapai(tile, isTsumogiri, true);
    this.sendReply({ dapai: mjTile });
  }

  public declareTsumo() {
    this.sendReply({ hule: '-' });
  }

  public declareRon() {
    this.sendReply({ hule: '-' });
  }

  public callChi(meld: string) {
    this.sendReply({ fulou: meld });
  }

  public callPeng(meld: string) {
    this.sendReply({ fulou: meld });
  }

  public callGang(meld: string) {
    if (meld.match(/^[mpsz]\d{4}[\+\=\-]/)) {
      this.sendReply({ fulou: meld });
    } else {
      this.sendReply({ gang: meld });
    }
  }

  public passAction() {
    this.sendReply({});
  }

  public declareKyuushuu() {
    this.sendReply({ daopai: '-' });
  }

  public nextRound() {
    // Guest waits for Host to advance
  }

  public leave() {
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = undefined;
    }
    if (this._conn) {
      try {
        this._conn.close();
      } catch {}
    }
    if (this._peer) {
      try {
        this._peer.destroy();
      } catch {}
    }
    this.setStatus('disconnected');
  }

  private emptyActions(): AvailableActions {
    return {
      canDiscard: false,
      discardableTiles: [],
      riichi: { allowed: false, discardTiles: [] },
      tsumo: false,
      ron: false,
      chi: [],
      peng: [],
      gang: [],
      pass: false,
      kyuushuu: false,
    };
  }

  private getInitialState(gameMode: 'tonpuu' | 'hanchan'): MahjongGameState {
    const initialPlayers: PlayerInfo[] = [0, 1, 2, 3].map((idx) => {
      const p = this.players.find((pl) => pl.seatIndex === idx) || this.players[idx];
      const image =
        p?.image || (p?.avatarId ? `/characters/${p.avatarId}/idle.webp` : undefined);
      return {
        id: idx,
        name: p?.playerName || `Seat ${SEAT_NAMES[idx]}`,
        shortName: p?.playerName || `Seat ${SEAT_NAMES[idx]}`,
        image,
        seat: SEAT_NAMES[idx],
        seatIndex: idx,
        score: 25000,
        isHuman: this.isQuickMatch ? true : (p?.isHuman ?? false),
        isLocal: idx === this.mySeatIndex,
        isDealer: idx === 0,
        isRiichi: false,
        menzen: true,
        melds: [],
        discards: [],
        handCount: 13,
        difficulty: this.isQuickMatch ? undefined : p?.difficulty,
        levelLabel: this.isQuickMatch ? undefined : p?.levelLabel,
        title: this.isQuickMatch ? undefined : p?.title,
        avatar: p?.avatar || {
          emoji: '👤',
          bgGradient: 'from-emerald-600 via-teal-700 to-slate-900',
          ringColor: 'ring-emerald-400',
          badgeBg: 'bg-emerald-500/20 text-emerald-300',
          textColor: 'text-emerald-300',
        },
      };
    });

    return {
      gameStatus: 'idle',
      isPaused: false,
      speedMode: 'normal',
      round: {
        gameType: gameMode,
        wind: '東',
        roundNumber: 1,
        displayName: '東1局',
        honba: 0,
        riichiSticks: 0,
        dealerIndex: 0,
        isAllLast: false,
      },
      scores: [25000, 25000, 25000, 25000],
      myHand: {
        tiles: [],
        concealedTiles: [],
        tsumoTile: null,
        melds: [],
        isTenpai: false,
        shanten: 8,
        waits: [],
      },
      doraIndicators: [],
      discards: [[], [], [], []],
      melds: [[], [], [], []],
      remainingTiles: 70,
      activeTurn: 0,
      availableActions: this.emptyActions(),
      players: initialPlayers,
      roundResult: null,
      finalResult: null,
      lastDiscard: null,
    };
  }
}

// ============================================================================
// 3. MULTIPLAYER SESSION FACTORY
// ============================================================================

export async function createHostMultiplayerSession(options: {
  roomCode: string;
  players: MultiplayerPlayer[];
  gameMode: 'tonpuu' | 'hanchan';
  hostPeerId: string;
  mySeatIndex?: number;
  isQuickMatch?: boolean;
  seatNodes?: SeatNodeConfig[];
}): Promise<MahjongHostAuthority> {
  const hostAuthority = new MahjongHostAuthority(options);
  await hostAuthority.init();
  return hostAuthority;
}

export async function createGuestMultiplayerSession(options: {
  roomCode: string;
  seatIndex: number;
  hostPeerId: string;
  ticketId: string;
  players: MultiplayerPlayer[];
  gameMode: 'tonpuu' | 'hanchan';
  isQuickMatch?: boolean;
}): Promise<MahjongGuestClient> {
  const guestClient = new MahjongGuestClient(options);
  await guestClient.connect();
  return guestClient;
}
