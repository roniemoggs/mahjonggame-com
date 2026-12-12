import Majiang, {
  type RuleConfig,
  type Game,
  type Player,
} from '@kobalab/majiang-core';
import { CpuPlayer, createCpuPlayer, CPU_PROFILES } from './cpuPlayer';
import { soundManager } from './sound';
import {
  SEAT_NAMES,
  STANDARD_RULE_CONFIG,
  createStandardRules,
  toStandardTile,
  toMajiangTile,
  parseTile,
  sortTiles,
  parseMeld,
  extractHandTiles,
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
  type ParsedTile,
} from './majiangHelpers';
import type {
  AvailableActions,
  DiscardTile,
  HandInfo,
  MahjongEvent,
  MahjongGameOptions,
  MahjongGameState,
  PlayerInfo,
  RoundInfo,
  RoundResult,
  SeatName,
  FinalGameResult,
} from './types';

export * from './types';
export {
  STANDARD_RULE_CONFIG,
  createStandardRules,
  toStandardTile,
  toMajiangTile,
  parseTile,
  sortTiles,
  parseMeld,
  extractHandTiles,
  type ParsedTile,
};

// ============================================================================
// 3. HUMAN PLAYER WRAPPER
// ============================================================================

export class HumanPlayer extends Majiang.Player {
  private _engine: MahjongGameEngine;
  private _pendingCallback?: (reply?: any) => void;

  constructor(engine: MahjongGameEngine) {
    super();
    this._engine = engine;
  }

  get pendingCallback() {
    return this._pendingCallback;
  }

  action(msg: any, callback?: (reply?: any) => void) {
    if (callback) {
      this._pendingCallback = callback;
    }
    try {
      super.action(msg, callback);
    } catch (err) {
      console.error('[HumanPlayer] super.action error:', err);
      this.reply({});
    }
  }

  action_kaiju(kaiju: any) {
    try {
      this._engine.handleKaiju(kaiju);
    } catch (err) {
      console.error('[HumanPlayer] action_kaiju error:', err);
    } finally {
      this.reply({});
    }
  }

  action_qipai(qipai: any) {
    try {
      this._engine.handleQipai(qipai);
    } catch (err) {
      console.error('[HumanPlayer] action_qipai error:', err);
    } finally {
      this.reply({});
    }
  }

  action_zimo(zimo: any, gangzimo?: boolean) {
    try {
      this._engine.handleZimo(zimo, gangzimo);
      if (zimo.l === this._menfeng) {
        // It is the human player's turn to act!
        this._engine.computeTurnActions();
      } else {
        this.reply({});
      }
    } catch (err) {
      console.error('[HumanPlayer] action_zimo error:', err);
      this.reply({});
    }
  }

  action_dapai(dapai: any) {
    try {
      this._engine.handleDapai(dapai);
      if (dapai.l !== this._menfeng) {
        // Opponent discarded: check if human player can Ron, Chi, Pon, or Kan
        this._engine.computeCallActions(dapai);
      } else {
        this.reply({});
      }
    } catch (err) {
      console.error('[HumanPlayer] action_dapai error:', err);
      this.reply({});
    }
  }

  action_fulou(fulou: any) {
    try {
      this._engine.handleFulou(fulou);
      if (fulou.l === this._menfeng && !fulou.m.match(/^[mpsz]\d{4}/)) {
        // Human called Chi/Pon: now need to discard
        this._engine.computeDiscardOnlyActions();
      } else {
        this.reply({});
      }
    } catch (err) {
      console.error('[HumanPlayer] action_fulou error:', err);
      this.reply({});
    }
  }

  action_gang(gang: any) {
    try {
      this._engine.handleGang(gang);
      // Check Chankan (Robbing a Kan) when an opponent declares Kakan (not Ankan)
      if (gang.l !== this._menfeng && !gang.m.match(/^[mpsz]\d{4}$/)) {
        this._engine.computeChankanActions(gang);
      } else {
        this.reply({});
      }
    } catch (err) {
      console.error('[HumanPlayer] action_gang error:', err);
      this.reply({});
    }
  }

  kaigang(kaigang: any) {
    super.kaigang(kaigang);
    try {
      this._engine.handleKaigang(kaigang);
    } catch (err) {
      console.error('[HumanPlayer] kaigang error:', err);
    }
  }

  action_kaigang(kaigang: any) {
    try {
      this._engine.handleKaigang(kaigang);
    } catch (err) {
      console.error('[HumanPlayer] action_kaigang error:', err);
    }
  }

  action_hule(hule: any) {
    try {
      this._engine.handleHule(hule);
      // Hold reply until user clicks Next Round in AgariModal
    } catch (err) {
      console.error('[HumanPlayer] action_hule error:', err);
      this.reply({});
    }
  }

  action_pingju(pingju: any) {
    try {
      this._engine.handlePingju(pingju);
      // Hold reply until user clicks Next Round in AgariModal
    } catch (err) {
      console.error('[HumanPlayer] action_pingju error:', err);
      this.reply({});
    }
  }

  action_jieju(paipu: any) {
    try {
      this._engine.handleJieju(paipu);
    } catch (err) {
      console.error('[HumanPlayer] action_jieju error:', err);
    } finally {
      this.reply({});
    }
  }

  reply(response: any = {}) {
    const cb = this._pendingCallback;
    this._pendingCallback = undefined;
    if (cb) {
      try {
        cb(response);
      } catch (err) {
        console.error('[HumanPlayer] reply callback error:', err);
      }
    }
  }
}

// ============================================================================
// 4. MAHJONG GAME ENGINE
// ============================================================================

export class MahjongGameEngine {
  private _game: Game | null = null;
  private _rule: RuleConfig;
  private _humanPlayer: HumanPlayer | null = null;
  private _cpuPlayers: CpuPlayer[] = [];
  private _players: Player[] = [];
  private _options: MahjongGameOptions;
  private _state: MahjongGameState;
  private _stateListeners: Set<(state: MahjongGameState) => void> = new Set();
  private _eventListeners: Set<(event: MahjongEvent) => void> = new Set();
  private _speedMode: 'normal' | 'fast' = 'normal';
  private _speedMs: number = 800;
  private _isPaused: boolean = false;
  private _watchdogInterval: ReturnType<typeof setInterval> | null = null;
  private _lastActivityTime: number = Date.now();

  constructor(options: MahjongGameOptions = {}) {
    this._options = options;
    this._rule = createStandardRules(options);
    this._speedMode = options.speedMode ?? 'normal';
    this._speedMs = options.turnDelayMs ?? (this._speedMode === 'fast' ? 250 : 800);
    this._state = this._getInitialState();
  }

  private _getInitialState(): MahjongGameState {
    const initialPlayers: PlayerInfo[] = [0, 1, 2, 3].map((idx) => {
      const isHuman = idx === 0;
      const cpuProfile = !isHuman ? CPU_PROFILES[idx] : undefined;
      return {
        id: idx,
        name: isHuman ? 'あなた' : cpuProfile?.name || `CPU ${SEAT_NAMES[idx]}`,
        shortName: isHuman ? 'あなた' : cpuProfile?.shortName || `CPU ${SEAT_NAMES[idx]}`,
        image: isHuman
          ? this._options.playerAvatars?.[0] || '/avatars/you.png'
          : this._options.playerAvatars?.[idx] || cpuProfile?.image || '/avatars/you.png',
        seat: SEAT_NAMES[idx],
        seatIndex: idx,
        score: this._options.initialScore ?? 25000,
        isHuman,
        isLocal: isHuman,
        isDealer: idx === 0,
        isRiichi: false,
        menzen: true,
        melds: [],
        discards: [],
        handCount: 13,
        difficulty: cpuProfile?.difficulty,
        levelLabel: cpuProfile?.levelLabel,
        title: cpuProfile?.title,
        description: cpuProfile?.description,
        avatar: cpuProfile?.avatar || {
          emoji: '👤',
          bgGradient: 'from-emerald-600 via-teal-700 to-slate-900',
          ringColor: 'ring-emerald-400',
          badgeBg: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300',
          textColor: 'text-emerald-300',
        },
        isThinking: false,
      };
    });

    return {
      gameStatus: 'idle',
      isPaused: false,
      speedMode: this._speedMode,
      round: {
        gameType: this._options.gameType || 'hanchan',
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
      availableActions: this._getEmptyActions(),
      players: initialPlayers,
      roundResult: null,
      finalResult: null,
      lastDiscard: null,
    };
  }

  private _getEmptyActions(): AvailableActions {
    return getEmptyActions();
  }

  // ==========================================================================
  // Public Lifecycle & Controls
  // ==========================================================================

  public start(options?: MahjongGameOptions): void {
    if (options) {
      this._options = { ...this._options, ...options };
      this._rule = createStandardRules(this._options);
      if (options.speedMode) this._speedMode = options.speedMode;
      if (options.turnDelayMs) this._speedMs = options.turnDelayMs;
    }

    this.stop();

    const diffOverride =
      this._options.difficulty === 'tutorial'
        ? 'beginner'
        : this._options.difficulty === 'strong'
        ? 'advanced'
        : 'normal';

    this._humanPlayer = new HumanPlayer(this);
    this._cpuPlayers = [1, 2, 3].map((pid) =>
      createCpuPlayer(pid, {
        delayMs: this._speedMs,
        difficultyOverride: diffOverride,
        playStyleOverride: this._options.playerStyles?.[pid],
        onThinkingChange: (isThinking) => this._setPlayerThinking(pid, isThinking),
      })
    );

    this._players = [
      this._humanPlayer,
      this._cpuPlayers[0],
      this._cpuPlayers[1],
      this._cpuPlayers[2],
    ];

    this._game = new Majiang.Game(
      this._players,
      (paipu) => {
        this.handleJieju(paipu);
      },
      this._rule
    );

    const playerNames = this._options.playerNames || [
      'あなた',
      CPU_PROFILES[1].name,
      CPU_PROFILES[2].name,
      CPU_PROFILES[3].name,
    ];
    this._game.model.player = playerNames;

    this._game._speed = 1;
    this._game._dwell = this._speedMode === 'fast' ? 100 : 350;

    this._isPaused = false;
    this._updateState({
      gameStatus: 'playing',
      isPaused: false,
      scores: [0, 1, 2, 3].map(() => this._options.initialScore ?? 25000),
      discards: [[], [], [], []],
      melds: [[], [], [], []],
      doraIndicators: [],
      roundResult: null,
      finalResult: null,
      lastDiscard: null,
      availableActions: this._getEmptyActions(),
    });

    this._startWatchdog();

    // Start with East dealer
    this._game.kaiju(0);
  }

  public stop(): void {
    this._stopWatchdog();
    if (this._cpuPlayers && this._cpuPlayers.length > 0) {
      this._cpuPlayers.forEach((cpu) => cpu.stop());
      this._cpuPlayers = [];
    }
    this._isPaused = false;
    if (this._game) {
      this._game.stop();
      this._game = null;
    }
    this._updateState({ gameStatus: 'idle', isPaused: false });
  }

  public pause(): void {
    if (this._state.gameStatus !== 'playing') return;
    this._isPaused = true;
    this._cpuPlayers.forEach((cpu) => cpu.pause());
    this._updateState({ isPaused: true });
  }

  public resume(): void {
    if (this._state.gameStatus !== 'playing') return;
    this._isPaused = false;
    this._lastActivityTime = Date.now();
    this._cpuPlayers.forEach((cpu) => cpu.resume());
    this._updateState({ isPaused: false });
  }

  public togglePause(): void {
    if (this._isPaused) {
      this.resume();
    } else {
      this.pause();
    }
  }

  public isPaused(): boolean {
    return this._isPaused;
  }

  public nextRound(): void {
    if (this._state.gameStatus === 'round_end' && this._game) {
      this._updateState({
        gameStatus: 'playing',
        isPaused: false,
        roundResult: null,
        availableActions: this._getEmptyActions(),
      });
      this._lastActivityTime = Date.now();
      // Replying to the held action_hule/action_pingju lets Majiang.Game
      // cleanly process remaining Double Ron winners or advance via last().
      if (this._humanPlayer?.pendingCallback) {
        this._humanPlayer.reply({});
      } else {
        this._game.last();
      }
    }
  }

  public setSpeedMode(mode: 'normal' | 'fast'): void {
    this._speedMode = mode;
    this._speedMs = mode === 'fast' ? 250 : 800;
    this._cpuPlayers.forEach((cpu) => cpu.setDelay(this._speedMs));
    if (this._game) {
      this._game._dwell = mode === 'fast' ? 100 : 350;
    }
    this._updateState({ speedMode: mode });
  }

  public setSpeed(delayMs: number): void {
    this._speedMs = Math.max(100, delayMs);
    this._speedMode = delayMs <= 400 ? 'fast' : 'normal';
    this._cpuPlayers.forEach((cpu) => cpu.setDelay(this._speedMs));
    if (this._game) {
      this._game._dwell = Math.min(200, Math.round(this._speedMs / 2));
    }
    this._updateState({ speedMode: this._speedMode });
  }

  private _setPlayerThinking(playerId: number, isThinking: boolean): void {
    const players = this._state.players.map((p) =>
      p.id === playerId ? { ...p, isThinking } : p
    );
    this._updateState({ players });
  }

  // ==========================================================================
  // Production Watchdog & Stall Recovery
  // ==========================================================================

  private _startWatchdog(): void {
    this._stopWatchdog();
    this._lastActivityTime = Date.now();
    this._watchdogInterval = setInterval(() => {
      this._checkWatchdog();
    }, 1200);
  }

  private _stopWatchdog(): void {
    if (this._watchdogInterval) {
      clearInterval(this._watchdogInterval);
      this._watchdogInterval = null;
    }
  }

  private _checkWatchdog(): void {
    if (this._isPaused || this._state.gameStatus !== 'playing' || !this._game) return;

    // NEVER trigger watchdog if human player is waiting to take an action or discard
    if (this._humanPlayer?.pendingCallback) {
      return;
    }

    const acts = this._state.availableActions;
    if (
      acts.pass ||
      acts.canDiscard ||
      acts.ron ||
      acts.tsumo ||
      acts.chi.length > 0 ||
      acts.peng.length > 0 ||
      acts.gang.length > 0 ||
      acts.riichi.allowed ||
      acts.kyuushuu
    ) {
      return;
    }

    const humanSeat = this._humanPlayer ? (this._humanPlayer as any)._menfeng : 0;
    if (this._state.activeTurn === humanSeat) {
      return;
    }

    const idleMs = Date.now() - this._lastActivityTime;

    // Failsafe 1: If it's a CPU bot's turn and no action for > 10500ms
    if (idleMs > 10500) {
      console.warn(`[Watchdog] CPU stall detected on seat ${this._state.activeTurn} (idle ${idleMs}ms). Unsticking engine...`);

      // 1. Flush any pending CPU timeout
      for (const cpu of this._cpuPlayers) {
        cpu.forceFlushPendingAction();
      }

      // 2. Unstick Majiang.Game if it is waiting in call_players for CPU bots only (never touch human player)
      const game = this._game as any;
      if (game && Array.isArray(game._reply)) {
        let filledAny = false;
        // Check only CPU bot seats (id !== 0) - NEVER auto-fill human player (id 0)
        for (let l = 0; l < 4; l++) {
          const id = game._model?.player_id?.[l];
          if (id !== undefined && id !== 0 && !game._reply[id]) {
            console.warn(`[Watchdog] CPU Player ${id} (seat ${l}) missing reply in game._reply, auto-filling.`);
            game._reply[id] = {};
            filledAny = true;
          }
        }
        if (filledAny && !game._timeout_id) {
          try {
            game._timeout_id = setTimeout(() => game.next(), 0);
          } catch (err) {
            console.error('[Watchdog] Error triggering game.next():', err);
          }
        }
      }

      this._lastActivityTime = Date.now();
    }
  }

  // ==========================================================================
  // Human Player Action Triggers
  // ==========================================================================

  public discard(tile: string, isTsumogiri = false): void {
    if (!this._humanPlayer?.pendingCallback) return;
    const majiangTile = resolveDapaiToken(this._humanPlayer, tile, isTsumogiri, false);
    this._updateState({ availableActions: this._getEmptyActions() });
    this._humanPlayer.reply({ dapai: majiangTile });
  }

  public declareRiichi(tile: string, isTsumogiri = false): void {
    if (!this._humanPlayer?.pendingCallback) return;
    const majiangTile = resolveDapaiToken(this._humanPlayer, tile, isTsumogiri, true);
    this._updateState({ availableActions: this._getEmptyActions() });
    this._humanPlayer.reply({ dapai: majiangTile });
  }

  public declareTsumo(): void {
    if (!this._humanPlayer?.pendingCallback) return;
    this._updateState({ availableActions: this._getEmptyActions() });
    this._humanPlayer.reply({ hule: '-' });
  }

  public declareRon(): void {
    if (!this._humanPlayer?.pendingCallback) return;
    this._updateState({ availableActions: this._getEmptyActions() });
    this._humanPlayer.reply({ hule: '-' });
  }

  public callChi(meld: string): void {
    if (!this._humanPlayer?.pendingCallback) return;
    this._updateState({ availableActions: this._getEmptyActions() });
    this._humanPlayer.reply({ fulou: meld });
  }

  public callPeng(meld: string): void {
    if (!this._humanPlayer?.pendingCallback) return;
    this._updateState({ availableActions: this._getEmptyActions() });
    this._humanPlayer.reply({ fulou: meld });
  }

  public callGang(meld: string): void {
    if (!this._humanPlayer?.pendingCallback) return;
    this._updateState({ availableActions: this._getEmptyActions() });
    // If Daiminkan (on opponent discard), send fulou. If Ankan/Kakan (on turn), send gang.
    if (meld.match(/^[mpsz]\d{4}[\+\=\-]/)) {
      this._humanPlayer.reply({ fulou: meld });
    } else {
      this._humanPlayer.reply({ gang: meld });
    }
  }

  public declareKyuushuu(): void {
    if (!this._humanPlayer?.pendingCallback) return;
    this._updateState({ availableActions: this._getEmptyActions() });
    this._humanPlayer.reply({ daopai: '-' });
  }

  public passAction(): void {
    if (!this._humanPlayer?.pendingCallback) return;
    this._updateState({ availableActions: this._getEmptyActions() });
    this._humanPlayer.reply({});
  }

  // ==========================================================================
  // State Listeners & Subscriptions
  // ==========================================================================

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

  private _updateState(partial: Partial<MahjongGameState>): void {
    this._lastActivityTime = Date.now();
    this._state = { ...this._state, ...partial };
    this._stateListeners.forEach((listener) => listener(this._state));
  }

  private _dispatchEvent(event: MahjongEvent): void {
    this._eventListeners.forEach((listener) => listener(event));
  }

  // ==========================================================================
  // Internal Event Handlers & State Sync
  // ==========================================================================

  public handleKaiju(kaiju: any): void {
    const playerNames = kaiju.player || ['あなた', 'CPU 下家', 'CPU 対面', 'CPU 上家'];
    this._dispatchEvent({
      type: 'game_start',
      title: kaiju.title || '麻雀ゲーム',
      players: playerNames,
    });
  }

  public handleQipai(qipai: any): void {
    if (!this._humanPlayer) return;
    const model = this._humanPlayer.model;

    const roundWind = SEAT_NAMES[qipai.zhuangfeng % 4] || '東';
    const roundNumber = qipai.jushu + 1;
    const maxWindIdx = this._options.gameType === 'tonpuu' ? 0 : 1;
    const isAllLast =
      (qipai.zhuangfeng === maxWindIdx && roundNumber === 4) ||
      qipai.zhuangfeng > maxWindIdx;

    const displayName = isAllLast
      ? `${roundWind}${roundNumber}局 (オーラス)`
      : `${roundWind}${roundNumber}局`;

    const round: RoundInfo = {
      gameType: this._options.gameType || 'hanchan',
      wind: roundWind as SeatName,
      roundNumber,
      displayName,
      honba: qipai.changbang || 0,
      riichiSticks: qipai.lizhibang || 0,
      dealerIndex: 0, // Seat 0 (東) of this hand is dealer
      isAllLast,
    };

    const scores = [0, 1, 2, 3].map((l) => {
      const pid = model.player_id[l];
      return model.defen[pid] ?? 25000;
    });

    const doraIndicators = [toStandardTile(qipai.baopai)];
    const myHand = this._computeMyHandInfo();

    const players: PlayerInfo[] = [0, 1, 2, 3].map((seatIdx) => {
      const pid = model.player_id[seatIdx];
      const isHuman = pid === 0;
      const cpuProfile = !isHuman ? CPU_PROFILES[pid] : undefined;
      return {
        id: pid,
        name: isHuman ? (model.player[0] || 'あなた') : (model.player[pid] || cpuProfile?.name || `CPU ${SEAT_NAMES[seatIdx]}`),
        shortName: isHuman ? (model.player[0] || 'あなた') : (cpuProfile?.shortName || model.player[pid] || `CPU ${SEAT_NAMES[seatIdx]}`),
        image: isHuman
          ? this._options.playerAvatars?.[0] || '/avatars/you.png'
          : this._options.playerAvatars?.[pid] || cpuProfile?.image || '/avatars/you.png',
        seat: SEAT_NAMES[seatIdx],
        seatIndex: seatIdx,
        score: scores[seatIdx],
        isHuman,
        isLocal: isHuman,
        isDealer: seatIdx === 0,
        isRiichi: false,
        menzen: true,
        melds: [],
        discards: [],
        handCount: 13,
        difficulty: cpuProfile?.difficulty,
        levelLabel: cpuProfile?.levelLabel,
        title: cpuProfile?.title,
        description: cpuProfile?.description,
        avatar: cpuProfile?.avatar || {
          emoji: '👤',
          bgGradient: 'from-emerald-600 via-teal-700 to-slate-900',
          ringColor: 'ring-emerald-400',
          badgeBg: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300',
          textColor: 'text-emerald-300',
        },
        isThinking: false,
      };
    });

    this._updateState({
      round,
      scores,
      doraIndicators,
      discards: [[], [], [], []],
      melds: [[], [], [], []],
      remainingTiles: 70,
      activeTurn: 0,
      myHand,
      players,
      availableActions: this._getEmptyActions(),
      lastDiscard: null,
    });

    this._dispatchEvent({
      type: 'round_start',
      round,
      scores,
      doraIndicator: doraIndicators[0],
    });
  }

  public handleZimo(zimo: any, _gangzimo?: boolean): void {
    if (!this._humanPlayer) return;
    const model = this._humanPlayer.model;
    const remaining = model.shan?.paishu ?? 70;
    const turnSeat = zimo.l; // Seat 0..3

    // Update player hand counts accurately considering open melds
    const players = this._state.players.map((p, idx) => {
      const meldCount = this._state.melds[idx]?.length || 0;
      const baseCount = Math.max(1, 13 - meldCount * 3);
      return {
        ...p,
        handCount: idx === turnSeat ? baseCount + 1 : baseCount,
      };
    });

    const myHand = this._computeMyHandInfo();

    this._updateState({
      remainingTiles: remaining,
      activeTurn: turnSeat,
      myHand,
      players,
    });

    this._dispatchEvent({
      type: 'zimo',
      player: turnSeat,
      tile: zimo.p ? toStandardTile(zimo.p) : undefined,
      remainingTiles: remaining,
    });
  }

  public handleDapai(dapai: any): void {
    if (!this._humanPlayer) return;
    const seat = dapai.l;
    const rawTile = dapai.p;
    const isRiichi = rawTile.slice(-1) === '*';
    const isTsumogiri = rawTile.includes('_');
    const tile = toStandardTile(rawTile);

    const discardTile: DiscardTile = {
      tile,
      raw: rawTile,
      isRiichi,
      isTsumogiri,
      isCalled: false,
    };

    const newDiscards = this._state.discards.map((row, idx) =>
      idx === seat ? [...row, discardTile] : [...row]
    );

    const players = this._state.players.map((p, idx) => {
      if (idx === seat) {
        const meldCount = this._state.melds[idx]?.length || 0;
        return {
          ...p,
          isRiichi: p.isRiichi || isRiichi,
          handCount: Math.max(1, 13 - meldCount * 3),
        };
      }
      return p;
    });

    this._updateState({
      discards: newDiscards,
      players,
      lastDiscard: { seat, tile, isRiichi },
    });

    this._dispatchEvent({
      type: 'dapai',
      player: seat,
      tile,
      isRiichi,
      isTsumogiri,
    });

    soundManager.playTileDiscard();

    if (isRiichi) {
      soundManager.playRiichi();
      this._dispatchEvent({ type: 'riichi_declared', player: seat });
    }
  }

  public handleFulou(fulou: any): void {
    if (!this._humanPlayer) return;
    const seat = fulou.l;
    const meld = parseMeld(fulou.m);

    // Mark the actual discarder's last tile as called
    const newDiscards = markCalledDiscard(this._state.discards, seat, fulou.m);

    const newMelds = this._state.melds.map((row, idx) =>
      idx === seat ? [...row, meld] : [...row]
    );

    const players = this._state.players.map((p, idx) =>
      idx === seat
        ? {
            ...p,
            menzen: p.menzen && meld.type === 'ankan',
            melds: newMelds[idx],
          }
        : p
    );

    const myHand = this._computeMyHandInfo();

    this._updateState({
      discards: newDiscards,
      melds: newMelds,
      players,
      myHand,
      activeTurn: seat,
    });

    soundManager.playCall();

    this._dispatchEvent({ type: 'fulou', player: seat, meld });
  }

  public handleGang(gang: any): void {
    const seat = gang.l;
    const meld = parseMeld(gang.m);

    const newMelds = this._state.melds.map((row, idx) => {
      if (idx === seat) {
        if (meld.type === 'kakan') {
          // Upgrade existing Pon
          const basePrefix = meld.raw.slice(0, 5);
          return row.map((m) => (m.raw.startsWith(basePrefix) ? meld : m));
        }
        return [...row, meld];
      }
      return row;
    });

    const players = this._state.players.map((p, idx) =>
      idx === seat
        ? {
            ...p,
            melds: newMelds[idx],
          }
        : p
    );

    const myHand = this._computeMyHandInfo();

    this._updateState({
      melds: newMelds,
      players,
      myHand,
      activeTurn: seat,
    });

    this._dispatchEvent({ type: 'gang', player: seat, meld });
  }

  public handleKaigang(kaigang: any): void {
    const newDora = toStandardTile(kaigang.baopai);
    const doraIndicators = [...this._state.doraIndicators, newDora];
    this._updateState({ doraIndicators });
    this._dispatchEvent({ type: 'kaigang', doraIndicator: newDora });
  }

  public handleHule(hule: any): void {
    if (!this._humanPlayer) return;
    const model = this._humanPlayer.model;
    const winnerSeat = hule.l;

    soundManager.playWin();

    const deltaScores = hule.fenpei || [0, 0, 0, 0];
    const initialScores = [...this._state.scores];
    const newScores = initialScores.map((sc, i) => sc + (deltaScores[i] || 0));

    const revealedHands = [0, 1, 2, 3].map((seatIdx) => {
      const shoupai = model.shoupai[seatIdx];
      const extracted = extractHandTiles(shoupai);
      return {
        seat: seatIdx,
        playerName: model.player[model.player_id[seatIdx]],
        tiles: extracted.tiles,
        melds: extracted.melds,
      };
    });

    const isTobi = !!this._rule['トビ終了あり'] && newScores.some((s) => s < 0);

    const roundResult = buildHuleRoundResult(
      hule,
      initialScores,
      this._state.doraIndicators,
      this._state.players,
      this._state.lastDiscard?.tile,
      model.shoupai,
      revealedHands,
      isTobi
    );
    const winnerPid = model.player_id[winnerSeat];
    if (model.player[winnerPid]) {
      roundResult.winnerName = model.player[winnerPid];
      if (roundResult.winningHand) {
        roundResult.winningHand.playerName = model.player[winnerPid];
      }
    }

    this._updateState({
      scores: newScores,
      roundResult,
      gameStatus: 'round_end',
      availableActions: this._getEmptyActions(),
    });

    this._dispatchEvent({ type: 'round_end', result: roundResult });
  }

  public handlePingju(pingju: any): void {
    if (!this._humanPlayer) return;
    const model = this._humanPlayer.model;
    const deltaScores = pingju.fenpei || [0, 0, 0, 0];
    const initialScores = [...this._state.scores];
    const newScores = initialScores.map((sc, i) => sc + (deltaScores[i] || 0));

    soundManager.playRyukyoku();

    const revealedHands = [0, 1, 2, 3].map((seatIdx) => {
      const shoupai = model.shoupai[seatIdx];
      const extracted = extractHandTiles(shoupai);
      const isTenpai = Majiang.Util.xiangting(shoupai) === 0;
      let waits: string[] = [];
      if (isTenpai) {
        waits = (Majiang.Util.tingpai(shoupai) || []).map(toStandardTile);
      }
      return {
        seat: seatIdx,
        playerName: model.player[model.player_id[seatIdx]],
        tiles: extracted.tiles,
        melds: extracted.melds,
        isTenpai,
        waits,
      };
    });

    const isTobi = !!this._rule['トビ終了あり'] && newScores.some((s) => s < 0);

    const roundResult: RoundResult = {
      type: 'pingju',
      name: pingju.name || '荒牌平局',
      deltaScores,
      initialScores,
      doraIndicators: this._state.doraIndicators,
      revealedHands,
      isGameOver: isTobi,
    };

    this._updateState({
      scores: newScores,
      roundResult,
      gameStatus: 'round_end',
      availableActions: this._getEmptyActions(),
    });

    this._dispatchEvent({ type: 'round_end', result: roundResult });
  }

  public calculateFinalResult(scoresBySeat?: number[]): FinalGameResult {
    const rawScores = scoresBySeat || this._state.scores;
    const entries = rawScores.map((score, seat) => {
      const playerInfo = this._state.players[seat];
      const pid = playerInfo?.id ?? seat;
      const isHuman = playerInfo?.isHuman ?? pid === 0;
      const profile = !isHuman ? CPU_PROFILES[pid] : undefined;
      return {
        seat,
        pid,
        score,
        name:
          playerInfo?.name ||
          (isHuman ? 'あなた' : profile?.name || `CPU ${SEAT_NAMES[seat]}`),
        isHuman,
        isLocal: playerInfo?.isLocal ?? isHuman,
        avatar: playerInfo?.avatar || profile?.avatar,
      };
    });

    return buildFinalRankingsFromEntries(
      entries,
      this._options.gameType || 'hanchan',
      this._options.initialScore ?? 25000,
      this._options.returnScore ?? 30000
    );
  }

  public handleJieju(paipu: any): void {
    const model = this._humanPlayer?.model;
    // paipu.defen is indexed by player_id (0..3), whereas _state.scores is indexed by current seat (0..3)
    const defenByPid: number[] | undefined = paipu?.defen;
    const seatScores = defenByPid && model?.player_id
      ? [0, 1, 2, 3].map((seat) => defenByPid[model.player_id[seat]] ?? this._state.scores[seat])
      : [...this._state.scores];

    const finalResult = this.calculateFinalResult(seatScores);

    soundManager.playGameOver();

    const roundResult = this._state.roundResult
      ? { ...this._state.roundResult, isGameOver: true }
      : null;

    this._updateState({
      scores: seatScores,
      finalResult,
      roundResult,
      gameStatus: 'game_over',
      availableActions: this._getEmptyActions(),
    });

    this._dispatchEvent({
      type: 'game_over',
      finalScores: seatScores,
      ranks: finalResult.rankings.map((r) => r.rank),
    });
  }

  public triggerGameOver(): void {
    const finalResult = this.calculateFinalResult();
    soundManager.playGameOver();
    const roundResult = this._state.roundResult
      ? { ...this._state.roundResult, isGameOver: true }
      : null;

    this._updateState({
      gameStatus: 'game_over',
      finalResult,
      roundResult,
      availableActions: this._getEmptyActions(),
    });
  }

  // ==========================================================================
  // Action Computation for Human Player
  // ==========================================================================

  public computeTurnActions(): void {
    if (!this._humanPlayer) return;
    this._updateState({ availableActions: computePlayerTurnActions(this._humanPlayer) });
  }

  public computeChankanActions(gang: any): void {
    if (!this._humanPlayer) return;
    const availableActions = computePlayerChankanActions(this._humanPlayer, gang);
    if (availableActions.ron) {
      this._updateState({ availableActions });
    } else {
      this._humanPlayer.reply({});
    }
  }

  public computeCallActions(dapai: any): void {
    if (!this._humanPlayer) return;
    const availableActions = computePlayerCallActions(this._humanPlayer, dapai);
    if (availableActions.pass) {
      this._updateState({ availableActions });
    } else {
      this._humanPlayer.reply({});
    }
  }

  public computeDiscardOnlyActions(): void {
    if (!this._humanPlayer) return;
    this._updateState({ availableActions: computePlayerDiscardOnlyActions(this._humanPlayer) });
  }

  private _computeMyHandInfo(): HandInfo {
    return computeHandInfo(this._humanPlayer?.shoupai);
  }

  // ==========================================================================
  // Public Utility Analysis Methods
  // ==========================================================================

  public calculateShanten(tiles: string[]): number {
    try {
      const majiangTiles = tiles.map(toMajiangTile);
      const shoupai = new Majiang.Shoupai(majiangTiles);
      return Majiang.Util.xiangting(shoupai);
    } catch {
      return 8;
    }
  }

  public calculateWaits(tiles: string[]): string[] {
    try {
      const majiangTiles = tiles.map(toMajiangTile);
      const shoupai = new Majiang.Shoupai(majiangTiles);
      if (Majiang.Util.xiangting(shoupai) === 0) {
        return (Majiang.Util.tingpai(shoupai) || []).map(toStandardTile);
      }
      return [];
    } catch {
      return [];
    }
  }
}
