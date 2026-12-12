import Majiang from '@kobalab/majiang-core';
import MajiangAI from '@kobalab/majiang-ai';
import type { CpuDifficulty, CpuProfile } from './types';

// ============================================================================
// CPU PROFILES CONFIGURATION
// ============================================================================

export const CPU_PROFILES: Record<number, CpuProfile> = {
  1: {
    id: 1,
    seatIndex: 1,
    name: 'ちよ',
    shortName: 'ちよ',
    image: '/avatars/chiyo.png',
    difficulty: 'beginner',
    levelLabel: '初級',
    title: '牌効率重視・全押し型',
    description: '向聴数と有効牌の効率を最優先。相手のリーチにも怯まず攻め続ける攻撃的スタイル。',
    avatar: {
      emoji: '👧',
      bgGradient: 'from-emerald-500 via-teal-600 to-emerald-800',
      ringColor: 'ring-emerald-400',
      badgeBg: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300',
      textColor: 'text-emerald-300',
    },
    defenseTendency: 'pure_efficiency',
  },
  2: {
    id: 2,
    seatIndex: 2,
    name: 'さくら',
    shortName: 'さくら',
    image: '/avatars/sakura.png',
    difficulty: 'normal',
    levelLabel: '中級',
    title: '攻守バランス型',
    description: '手牌の打点と待ちの形を見極め、状況に応じて柔軟に押し引きを切り替える正統派。',
    avatar: {
      emoji: '🌸',
      bgGradient: 'from-cyan-500 via-blue-600 to-indigo-800',
      ringColor: 'ring-cyan-400',
      badgeBg: 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300',
      textColor: 'text-cyan-300',
    },
    defenseTendency: 'balanced',
  },
  3: {
    id: 3,
    seatIndex: 3,
    name: 'じん',
    shortName: 'じん',
    image: '/avatars/jin.png',
    difficulty: 'advanced',
    levelLabel: '上級',
    title: '鉄壁守備・的確な押し引き',
    description: '現物・筋牌・壁（カベ）を徹底計算。相手のリーチには鉄壁のベタオリ、好形高打点のみ押す玄人。',
    avatar: {
      emoji: '⚡',
      bgGradient: 'from-purple-600 via-violet-700 to-amber-900',
      ringColor: 'ring-purple-400',
      badgeBg: 'bg-purple-500/20 border-purple-500/40 text-purple-300',
      textColor: 'text-purple-300',
    },
    defenseTendency: 'strong_defense',
  },
};

// ============================================================================
// CPU PLAYER CLASS
// ============================================================================

export interface CpuPlayerOptions {
  delayMs?: number;
  nameOverride?: string;
  difficultyOverride?: CpuDifficulty;
  playStyleOverride?: 'balanced' | 'aggressive' | 'defensive' | 'speed';
  onThinkingChange?: (isThinking: boolean) => void;
  onAction?: (actionType: string, detail?: any) => void;
}

export class CpuPlayer extends MajiangAI {
  public readonly seat: number;
  public readonly profile: CpuProfile;
  private _delayMs: number = 800; // Configurable delay (default 800ms: within 600ms - 1000ms)
  private _activeTimeout: ReturnType<typeof setTimeout> | null = null;
  private _failsafeTimeout: ReturnType<typeof setTimeout> | null = null;
  private _isPaused: boolean = false;
  private _pendingCallback: ((reply?: any) => void) | null = null;
  private _pendingReply: any = null;
  private _onThinkingChange?: (isThinking: boolean) => void;
  private _onAction?: (actionType: string, detail?: any) => void;
  private _roundTurnCount: number = 0;

  constructor(seat: number, profile?: CpuProfile, options: CpuPlayerOptions = {}) {
    super();
    this.seat = seat;
    this.profile = profile || CPU_PROFILES[seat] || CPU_PROFILES[1];
    this._delayMs = options.delayMs ?? 800;
    this._onThinkingChange = options.onThinkingChange;
    this._onAction = options.onAction;
  }

  public qipai(qipai: any): void {
    this._roundTurnCount = 0;
    super.qipai(qipai);
  }

  public setDelay(delayMs: number): void {
    this._delayMs = Math.max(100, delayMs);
  }

  public pause(): void {
    this._isPaused = true;
    this._clearTimers();
  }

  public resume(): void {
    if (!this._isPaused) return;
    this._isPaused = false;
    if (this._pendingCallback && this._pendingReply !== null) {
      const cb = this._pendingCallback;
      const reply = this._pendingReply;
      this._pendingCallback = null;
      this._pendingReply = null;
      this._notifyThinking(false);
      try {
        cb(reply);
      } catch (err) {
        console.error(`[CpuPlayer ${this.seat}] Error on resume callback:`, err);
      }
    }
  }

  public stop(): void {
    this._isPaused = false;
    this._clearTimers();
    this._pendingCallback = null;
    this._pendingReply = null;
    this._notifyThinking(false);
  }

  private _clearTimers(): void {
    if (this._activeTimeout) {
      clearTimeout(this._activeTimeout);
      this._activeTimeout = null;
    }
    if (this._failsafeTimeout) {
      clearTimeout(this._failsafeTimeout);
      this._failsafeTimeout = null;
    }
  }

  private _notifyThinking(isThinking: boolean): void {
    if (this._onThinkingChange) {
      try {
        this._onThinkingChange(isThinking);
      } catch {}
    }
  }

  /**
   * Forces execution of any pending callback if the AI was delayed or stalled.
   * Returns true if a pending action was flushed.
   */
  public forceFlushPendingAction(): boolean {
    if (this._pendingCallback && this._pendingReply !== null) {
      const cb = this._pendingCallback;
      const reply = this._pendingReply;
      this._pendingCallback = null;
      this._pendingReply = null;
      this._clearTimers();
      this._notifyThinking(false);
      try {
        cb(reply);
      } catch (err) {
        console.error(`[CpuPlayer ${this.seat}] forceFlushPendingAction error:`, err);
      }
      return true;
    }

    if (this._activeTimeout || this._failsafeTimeout) {
      this._clearTimers();
      this._notifyThinking(false);
      this._pendingCallback = null;
      this._pendingReply = null;
      const cb = this._callback;
      this._callback = undefined;
      if (cb) {
        // Only select a discard if this CPU actually has a drawn tile / is discarding
        const needsDiscard = Boolean(this.shoupai?._zimo);
        const fallbackDapai = needsDiscard ? this.safeSelectDapai() : '';
        try {
          cb(fallbackDapai ? { dapai: fallbackDapai } : {});
        } catch (err) {
          console.error(`[CpuPlayer ${this.seat}] forceFlushPendingAction callback error:`, err);
        }
        return true;
      }
    }

    return false;
  }

  private _safeCallback(reply?: any): void {
    this._clearTimers();
    this._notifyThinking(false);
    const cb = this._callback;
    this._callback = undefined;
    if (cb) {
      try {
        cb(reply || {});
      } catch (err) {
        console.error(`[CpuPlayer ${this.seat}] _safeCallback error:`, err);
      }
    }
  }

  /**
   * Safe wrapper around select_dapai that never crashes or throws.
   */
  public safeSelectDapai(info?: any[]): string {
    try {
      const d = this.select_dapai(info);
      if (d) return d;
    } catch (err) {
      console.error(`[CpuPlayer ${this.seat}] select_dapai threw, falling back:`, err);
    }

    try {
      const legal = this.get_dapai(this.shoupai);
      if (legal && legal.length > 0) {
        return legal[0];
      }
    } catch {}

    return '';
  }

  // ==========================================================================
  // ACTION HANDLERS WITH HUMANIZED TIMING & BULLETPROOF FAILSAFES
  // ==========================================================================

  public action_zimo(zimo: any, gangzimo?: boolean): void {
    // If not this CPU's turn, respond immediately with empty action
    if (zimo.l !== this._menfeng) {
      this._safeCallback();
      return;
    }

    this._roundTurnCount++;
    const isSelfRiichi = Boolean(this.shoupai?.lizhi);

    // Determine the AI's decision safely
    let reply: any = {};
    try {
      let m: string | undefined;
      if (this.select_hule(null, gangzimo)) {
        reply = { hule: '-' };
      } else if (this.select_pingju()) {
        reply = { daopai: '-' };
      } else if ((m = this.select_gang())) {
        reply = { gang: m };
      } else {
        reply = { dapai: this.safeSelectDapai() };
      }
    } catch (err) {
      console.error(`[CpuPlayer ${this.seat}] action_zimo decision error:`, err);
      reply = { dapai: this.safeSelectDapai() };
    }

    this._notifyThinking(true);

    // Calculate genuinely inconsistent human-like timing:
    // - Respect Fast mode (delayMs <= 350) by keeping turns brisk
    // - Otherwise mix snappy pre-decisions, normal reads, tough-choice tanks, and rare distractions
    const isTsumogiri = typeof reply.dapai === 'string' && reply.dapai.endsWith('_');
    const isRiichiDecl = typeof reply.dapai === 'string' && reply.dapai.endsWith('*');
    const isSpecial = Boolean(reply.hule || reply.gang || reply.daopai || isRiichiDecl);
    const anyOpponentRiichi =
      !isSelfRiichi &&
      [0, 1, 2, 3].some((l) => l !== this._menfeng && this._model?.shoupai?.[l]?.lizhi);

    let shanten = 4;
    try {
      shanten = Majiang.Util.xiangting(this.shoupai);
    } catch {}

    let actualDelay: number;
    if (this._delayMs <= 350) {
      // Single-player Fast Mode
      const rawFast = isTsumogiri ? this._delayMs * 0.55 : this._delayMs * (0.75 + Math.random() * 0.5);
      actualDelay = Math.min(800, Math.max(140, Math.round(rawFast)));
    } else if (isSelfRiichi && isTsumogiri && !isSpecial) {
      // In Riichi: usually quick auto-tsumogiri, occasionally a brief human pause
      actualDelay =
        Math.random() < 0.12
          ? 850 + Math.floor(Math.random() * 900)
          : 260 + Math.floor(Math.random() * 340);
    } else {
      const firstTurnScan = this._roundTurnCount === 1 ? 450 + Math.random() * 850 : 0;
      const roll = Math.random();
      const tankChance = anyOpponentRiichi ? 0.30 : shanten <= 1 ? 0.22 : 0.15;

      let rawDelay: number;
      if (!isSpecial && isTsumogiri && roll < 0.32) {
        // Snappy pre-decided tsumogiri
        rawDelay = 340 + Math.random() * 440;
      } else if (!isSpecial && roll < 0.045) {
        // Rare human distraction / deep tank (4.5s - 7.2s)
        rawDelay = 4500 + Math.random() * 2700;
      } else if (isSpecial || roll < 0.045 + tankChance) {
        // Tough decision / Riichi / danger evaluation (2.0s - 4.8s)
        rawDelay = this._delayMs * (1.35 + Math.random() * 1.15) + 450 + Math.random() * 1150;
      } else {
        // Standard varied human pace
        const mult = isTsumogiri ? 0.45 + Math.random() * 0.65 : 0.68 + Math.random() * 0.92;
        rawDelay = this._delayMs * mult + firstTurnScan;
      }

      actualDelay = Math.min(7500, Math.max(260, Math.round(rawDelay)));
    }

    const executeReply = () => {
      this._pendingCallback = null;
      this._pendingReply = null;
      this._clearTimers();
      this._notifyThinking(false);
      if (this._onAction && reply.dapai) {
        try {
          this._onAction('dapai', { seat: this.seat, dapai: reply.dapai });
        } catch {}
      }
      this._safeCallback(reply);
    };

    this._pendingCallback = this._callback || null;
    this._pendingReply = reply;

    if (this._isPaused) {
      return;
    }

    this._clearTimers();
    this._activeTimeout = setTimeout(executeReply, actualDelay);

    // Hard failsafe: if browser throttling delays activeTimeout, force execute
    this._failsafeTimeout = setTimeout(() => {
      console.warn(`[CpuPlayer ${this.seat}] action_zimo failsafe timeout fired (force executing).`);
      executeReply();
    }, actualDelay + 2500);
  }

  public action_dapai(dapai: any): void {
    // Own discard: check if Riichi declaration completion
    if (dapai.l === this._menfeng) {
      try {
        if (this.select_daopai()) {
          this._safeCallback({ daopai: '-' });
        } else {
          this._safeCallback();
        }
      } catch {
        this._safeCallback();
      }
      return;
    }

    // Opponent discarded: evaluate Ron or Call (Chi / Pon / Kan)
    try {
      let m: string | undefined;

      const scheduleCallReply = (callReply: any) => {
        this._notifyThinking(true);
        const delay =
          this._delayMs <= 350
            ? Math.min(450, Math.max(140, Math.round(this._delayMs * 0.8)))
            : Math.min(2100, Math.max(420, Math.round(this._delayMs * (0.45 + Math.random() * 0.75) + Math.random() * 450)));
        const executeReply = () => {
          this._pendingCallback = null;
          this._pendingReply = null;
          this._safeCallback(callReply);
        };
        this._pendingCallback = this._callback || null;
        this._pendingReply = callReply;
        if (this._isPaused) {
          return;
        }
        this._clearTimers();
        this._activeTimeout = setTimeout(executeReply, delay);
        this._failsafeTimeout = setTimeout(executeReply, delay + 2000);
      };

      if (this.select_hule(dapai)) {
        // Ron call: brief natural reaction pause
        scheduleCallReply({ hule: '-' });
        return;
      } else if ((m = this.select_fulou(dapai))) {
        // Pon / Chi call: natural reaction pause
        scheduleCallReply({ fulou: m });
        return;
      } else if (this.select_daopai()) {
        this._safeCallback({ daopai: '-' });
        return;
      } else {
        // Simulate human reaction pause when the player actually had a legal Chi/Pon/Kan option and chose to pass
        const isSelfRiichi = Boolean(this.shoupai?.lizhi);
        let hasLegalCallOption = false;
        if (!isSelfRiichi && this._model) {
          try {
            const d = ['', '+', '=', '-'][(4 + this._model.lunban - this._menfeng) % 4];
            const p = (dapai.p || '').slice(0, 2) + d;
            const pengs = this.get_peng_mianzi(this.shoupai, p) || [];
            const chis = (dapai.l + 1) % 4 === this._menfeng ? (this.get_chi_mianzi(this.shoupai, p) || []) : [];
            const gangs = this.get_gang_mianzi(this.shoupai, p) || [];
            hasLegalCallOption = pengs.length > 0 || chis.length > 0 || gangs.length > 0;
          } catch {}
        }

        if (!isSelfRiichi && hasLegalCallOption && this._delayMs > 350 && Math.random() < 0.78) {
          const passThinkDelay = 620 + Math.floor(Math.random() * 1650);
          this._clearTimers();
          this._activeTimeout = setTimeout(() => {
            this._pendingCallback = null;
            this._pendingReply = null;
            this._safeCallback();
          }, passThinkDelay);
          this._failsafeTimeout = setTimeout(() => this._safeCallback(), passThinkDelay + 1800);
        } else if (!isSelfRiichi && this._delayMs > 350 && Math.random() < 0.06) {
          const glanceDelay = 260 + Math.floor(Math.random() * 420);
          this._clearTimers();
          this._activeTimeout = setTimeout(() => {
            this._pendingCallback = null;
            this._pendingReply = null;
            this._safeCallback();
          }, glanceDelay);
          this._failsafeTimeout = setTimeout(() => this._safeCallback(), glanceDelay + 1500);
        } else {
          this._safeCallback();
        }
      }
    } catch (err) {
      console.error(`[CpuPlayer ${this.seat}] action_dapai error, auto-passing:`, err);
      this._safeCallback();
    }
  }

  public action_fulou(fulou: any): void {
    if (fulou.l !== this._menfeng) {
      this._safeCallback();
      return;
    }
    // If Daiminkan, turn continues automatically
    if (fulou.m.match(/^[mpsz]\d{4}/)) {
      this._safeCallback();
      return;
    }

    // CPU called Chi or Pon: needs to discard a tile
    let dapai = '';
    try {
      dapai = this.safeSelectDapai();
    } catch {
      dapai = this.get_dapai(this.shoupai)?.[0] || '';
    }

    this._notifyThinking(true);

    const actualDelay =
      this._delayMs <= 350
        ? Math.min(600, Math.max(120, Math.round(this._delayMs * 0.8)))
        : Math.min(2600, Math.max(480, Math.round(this._delayMs * (0.65 + Math.random() * 0.85) + (Math.random() < 0.15 ? 450 : 0))));

    const executeReply = () => {
      this._pendingCallback = null;
      this._pendingReply = null;
      this._clearTimers();
      this._notifyThinking(false);
      this._safeCallback({ dapai });
    };

    this._pendingCallback = this._callback || null;
    this._pendingReply = { dapai };

    if (this._isPaused) {
      return;
    }

    this._clearTimers();
    this._activeTimeout = setTimeout(executeReply, actualDelay);

    // Hard failsafe for fulou discard
    this._failsafeTimeout = setTimeout(() => {
      console.warn(`[CpuPlayer ${this.seat}] action_fulou failsafe timeout fired (force executing).`);
      executeReply();
    }, actualDelay + 2000);
  }

  // ==========================================================================
  // CUSTOM AI DISCARD & CALL LOGIC BY PROFILE
  // ==========================================================================

  private _getScoreContext(): {
    myScore: number;
    isFirstPlace: boolean;
    isTrailing: boolean;
    isAllLast: boolean;
  } {
    const defen: number[] = this._model?.defen || [25000, 25000, 25000, 25000];
    const pid = this._model?.player_id?.[this._menfeng] ?? this.seat;
    const myScore = defen[pid] ?? 25000;
    const maxScore = Math.max(...defen);
    const isFirstPlace = myScore >= maxScore;
    const isTrailing = myScore < 20000 || maxScore - myScore >= 14000;
    const maxWind = this._rule?.['場数'] === 1 ? 0 : 1;
    const isAllLast =
      (this._model?.zhuangfeng === maxWind && this._model?.jushu === 3) ||
      (this._model?.zhuangfeng ?? 0) > maxWind;
    return { myScore, isFirstPlace, isTrailing, isAllLast };
  }

  private _shouldDeclareRiichi(dapaiClean: string): boolean {
    if (!this.select_lizhi(dapaiClean)) return false;

    const style = this.profile.playStyle || 'balanced';
    const diff = this.profile.difficulty;
    if (diff === 'beginner') {
      return Math.random() < 0.92;
    }

    let afterShoupai = this.shoupai;
    try {
      afterShoupai = this.shoupai.clone().dapai(dapaiClean);
    } catch {
      return true;
    }

    const waits =
      Majiang.Util.xiangting(afterShoupai) === 0
        ? Majiang.Util.tingpai(afterShoupai) || []
        : [];
    const { isFirstPlace, isTrailing, isAllLast, myScore } = this._getScoreContext();

    // Check if hand already has a Yaku without Riichi
    let nonRiichiDefen = 0;
    try {
      const sampleWait = waits[0];
      if (sampleWait) {
        const param = {
          rule: this._rule,
          zhuangfeng: this._model?.zhuangfeng ?? 0,
          menfeng: this._menfeng,
          hupai: { lizhi: false },
          baopai: this.shan?.baopai || [],
          jicun: { changbang: 0, lizhibang: 0 },
        };
        const res = Majiang.Util.hule(afterShoupai, sampleWait + '+', param);
        nonRiichiDefen = res?.defen || 0;
      }
    } catch {}

    // Leading comfortably in All-Last with a valid Yaku: often stay Damaten for fast win
    if (isAllLast && isFirstPlace && myScore >= 32000 && nonRiichiDefen >= 1000) {
      return Math.random() < 0.2;
    }

    // Already Mangan+ without Riichi: defensive/balanced players sometimes ambush with Damaten
    if (nonRiichiDefen >= 7700 && !isTrailing) {
      const damatenChance = style === 'defensive' ? 0.65 : style === 'balanced' ? 0.38 : 0.12;
      if (Math.random() < damatenChance) return false;
    }

    // Bad wait (1 tile type) when opponent already in Riichi and hand is cheap -> consider Damaten
    const anyOpponentRiichi = [0, 1, 2, 3].some(
      (l) => l !== this._menfeng && this._model?.shoupai?.[l]?.lizhi
    );
    if (anyOpponentRiichi && waits.length <= 1 && nonRiichiDefen >= 1000 && style === 'defensive') {
      return Math.random() < 0.35;
    }

    return true;
  }

  private _applyHumanDecisionPostProcess(dapai: string): string {
    if (!dapai) return dapai;
    const isRiichi = dapai.endsWith('*');
    const clean = dapai.replace(/\*$/, '');

    if (isRiichi && !this._shouldDeclareRiichi(clean)) {
      return clean;
    }
    if (!isRiichi && this.select_lizhi(clean)) {
      const style = this.profile.playStyle || 'balanced';
      if (style === 'aggressive' && this._shouldDeclareRiichi(clean)) {
        return `${clean}*`;
      }
    }
    return dapai;
  }

  public select_fulou(dapai: any, info?: any[]): string | undefined {
    const diff = this.profile.difficulty;
    const style = this.profile.playStyle || 'balanced';

    // Beginner bots call conservatively, occasionally missing marginal Chi calls
    if (diff === 'beginner') {
      const n_xiangting = Majiang.Util.xiangting(this.shoupai);
      if (n_xiangting > 1) return undefined;
      if (Math.random() < 0.22) return undefined;
    }

    // Defensive bots avoid risky calls when an opponent is already in Riichi and we aren't Tenpai
    if (style === 'defensive' && this._model?.shoupai) {
      const n_xiangting = Majiang.Util.xiangting(this.shoupai);
      const anyRiichi = [0, 1, 2, 3].some((l) => l !== this._menfeng && this._model.shoupai[l]?.lizhi);
      if (anyRiichi && n_xiangting > 0) {
        return undefined;
      }
    }

    const baseCall = super.select_fulou(dapai, info);
    if (baseCall) return baseCall;

    // Speed-oriented bots eagerly call Chi/Pon when it advances yaku-aware shanten to <= 1
    if (diff !== 'beginner' && style === 'speed' && this._model) {
      const n_xiangting = this.xiangting(this.shoupai);
      if (n_xiangting >= 1 && n_xiangting <= 2) {
        const d = ['', '+', '=', '-'][(4 + this._model.lunban - this._menfeng) % 4];
        const p = (dapai.p || '').slice(0, 2) + d;
        const candidates = [
          ...(this.get_peng_mianzi(this.shoupai, p) || []),
          ...(this.get_chi_mianzi(this.shoupai, p) || []),
        ];
        for (const m of candidates) {
          try {
            const after = this.shoupai.clone().fulou(m);
            if (this.xiangting(after) < n_xiangting) {
              return m;
            }
          } catch {}
        }
      }
    }

    return undefined;
  }

  public select_dapai(info?: any[]): string {
    const diff = this.profile.difficulty;
    const style = this.profile.playStyle || 'balanced';
    const { isFirstPlace, isTrailing, isAllLast } = this._getScoreContext();

    let chosen: string;
    if (diff === 'beginner') {
      chosen = this._selectDapaiBeginner(info);
    } else if (diff === 'advanced') {
      let pushThreshold = style === 'aggressive' ? 280 : style === 'defensive' ? 700 : 500;
      if (isTrailing && isAllLast) pushThreshold -= 160;
      if (isFirstPlace && isAllLast) pushThreshold += 200;
      chosen = this._selectDapaiAdvanced(info, pushThreshold);
    } else if (style === 'defensive') {
      const pushThreshold = isFirstPlace && isAllLast ? 700 : 550;
      chosen = this._selectDapaiAdvanced(info, pushThreshold);
    } else if (style === 'aggressive') {
      chosen = this._selectDapaiAggressive(info);
    } else if (style === 'speed') {
      chosen = this._selectDapaiSpeed(info);
    } else {
      chosen = this._selectDapaiBalancedWithJitter(info);
    }

    return this._applyHumanDecisionPostProcess(chosen);
  }

  private _selectDapaiBalancedWithJitter(info?: any[]): string {
    const evalInfo: any[] = info || [];
    const base = super.select_dapai(evalInfo);
    if (!base) return this._selectDapaiBeginner();

    // Subtle human-like preference variance when two safe candidates are very close in EV
    const n_xiangting = Majiang.Util.xiangting(this.shoupai);
    if (n_xiangting >= 2 && evalInfo.length >= 2 && Math.random() < 0.08) {
      const scored = evalInfo
        .filter((item) => item && !item.m && typeof item.ev === 'number' && (item.weixian ?? 0) < 5.0)
        .sort((a, b) => b.ev - a.ev);
      if (scored.length >= 2 && scored[0].ev > 0 && scored[1].ev >= scored[0].ev * 0.92) {
        const legal = this.get_dapai(this.shoupai) || [];
        const alt = legal.find((t) => t.startsWith(scored[1].p));
        if (alt) return alt;
      }
    }
    return base;
  }

  /**
   * Speed playstyle: prioritizes advancing shanten and keeping flexible middle tiles.
   */
  private _selectDapaiSpeed(info?: any[]): string {
    const base = super.select_dapai(info);
    if (!base) return this._selectDapaiBeginner(info);
    return base;
  }

  /**
   * Aggressive playstyle: pushes high-efficiency hands and declares Riichi immediately.
   */
  private _selectDapaiAggressive(info?: any[]): string {
    let dapai = super.select_dapai(info);
    if (!dapai) return this._selectDapaiBeginner(info);
    const clean = dapai.replace(/\*$/, '');
    if (!dapai.endsWith('*') && this.select_lizhi(clean)) {
      dapai = `${clean}*`;
    }
    return dapai;
  }

  /**
   * 初級ボット: たけし (Beginner)
   * Pure tile efficiency (向聴数・有効牌枚数・搭子のできやすさ最大化).
   * Rarely defends against Riichi (攻め重視・全押し).
   */
  private _selectDapaiBeginner(info?: any[]): string {
    let dapai = '';
    let max = -1;
    const n_xiangting = Majiang.Util.xiangting(this.shoupai);
    const paishu = this._suanpai?.get_paishu ? this._suanpai.get_paishu() : null;
    const paijia = this._suanpai?.make_paijia ? this._suanpai.make_paijia(this.shoupai) : () => 0;

    // Late-round survival instinct: even casual players sometimes drop Genbutsu when far from Tenpai
    const remaining = this._model?.shan?.paishu ?? 70;
    if (n_xiangting >= 3 && remaining < 24 && this._model?.shoupai && Math.random() < 0.45) {
      const riichiSeats = [0, 1, 2, 3].filter(
        (l) => l !== this._menfeng && this._model.shoupai[l]?.lizhi
      );
      if (riichiSeats.length > 0) {
        const legal = this.get_dapai(this.shoupai) || [];
        const genbutsu = legal.filter((p) =>
          riichiSeats.some((seat) => this._model.he?.[seat]?.find(p.slice(0, 2)))
        );
        if (genbutsu.length > 0) {
          return genbutsu[Math.floor(Math.random() * genbutsu.length)];
        }
      }
    }

    // Shuffle before sorting with slight jitter so identical honors aren't always dropped in enum order
    const rawCandidates = [...(this.get_dapai(this.shoupai) || [])].sort(() => Math.random() - 0.5);
    const cmp = (a: string, b: string) => paijia(a) - paijia(b);
    const candidates = rawCandidates.sort(cmp);
    const scored: Array<{ p: string; ev: number }> = [];

    for (const p of candidates) {
      if (!dapai) dapai = p;
      const shoupai = this.shoupai.clone().dapai(p);
      if (Majiang.Util.xiangting(shoupai) > n_xiangting) continue;

      let ev = 0;
      if (this.eval_shoupai && paishu) {
        ev = this.eval_shoupai(shoupai, paishu);
      } else {
        const tingpai = Majiang.Util.tingpai(shoupai);
        ev = tingpai ? tingpai.length : 0;
      }

      scored.push({ p, ev });
      if (ev > max) {
        max = ev;
        dapai = p;
      } else if (ev === max && Math.random() < 0.42) {
        dapai = p;
      }
    }

    // Subtle human-like suboptimal choice (~10%) among early/mid-game non-Tenpai turns
    if (n_xiangting >= 2 && scored.length >= 2 && Math.random() < 0.1) {
      scored.sort((a, b) => b.ev - a.ev);
      if (scored[1].ev > 0) {
        dapai = scored[1].p;
      }
    }

    if (!dapai && candidates.length > 0) {
      dapai = candidates[0];
    }

    if (this.select_lizhi(dapai)) {
      dapai += '*';
    }

    return dapai;
  }

  /**
   * 上級ボット: けんじ (Advanced)
   * Strong defense (現物・筋牌 preference, 壁・安牌優先, 押し引き厳格).
   */
  private _selectDapaiAdvanced(info?: any[], pushEvThreshold = 500): string {
    const riichiSeats: number[] = [];
    if (this._model && this._model.shoupai) {
      for (let l = 0; l < 4; l++) {
        if (l !== this._menfeng && this._model.shoupai[l]?.lizhi) {
          riichiSeats.push(l);
        }
      }
    }

    // If no one is Riichi, use optimal MajiangAI play
    if (riichiSeats.length === 0) {
      return super.select_dapai(info);
    }

    const n_xiangting = Majiang.Util.xiangting(this.shoupai);
    const paishu = this._suanpai?.get_paishu ? this._suanpai.get_paishu() : null;
    const candidates = this.get_dapai(this.shoupai);

    // Calculate danger map across all opponents
    const weixian = this._suanpai?.suan_weixian_all
      ? this._suanpai.suan_weixian_all(this.shoupai._bingpai)
      : null;

    // Check for 100% Genbutsu (現物 - discarded by all Riichi players)
    const isGenbutsuForAll = (p: string) => {
      const pClean = p.slice(0, 2);
      return riichiSeats.every((seat) => this._model.he?.[seat]?.find(pClean));
    };

    const isGenbutsuForAny = (p: string) => {
      const pClean = p.slice(0, 2);
      return riichiSeats.some((seat) => this._model.he?.[seat]?.find(pClean));
    };

    // If Kenji is NOT in Tenpai (n_xiangting > 0) -> FOLD (ベタオリ)!
    if (n_xiangting > 0) {
      // 1. First priority: complete Genbutsu against all Riichi players
      const allGenbutsu = candidates.filter(isGenbutsuForAll);
      if (allGenbutsu.length > 0) {
        return allGenbutsu[0];
      }

      // 2. Second priority: Genbutsu against at least one Riichi player
      const anyGenbutsu = candidates.filter(isGenbutsuForAny);
      if (anyGenbutsu.length > 0) {
        return anyGenbutsu[0];
      }

      // 3. Third priority: safest tile by danger calculation (suji / kabe / honor)
      if (weixian) {
        let safest = candidates[0];
        let minRisk = Infinity;
        for (const p of candidates) {
          const risk = weixian(p);
          if (risk < minRisk) {
            minRisk = risk;
            safest = p;
          }
        }
        return safest;
      }
    } else {
      // Advanced bot IS in Tenpai (n_xiangting === 0): evaluate 押し引き (Push or Fold)
      const defaultDapai = super.select_dapai(info);
      const cleanDapai = defaultDapai.replace(/\*$/, '');

      // Evaluate post-discard 13-tile hand (tingpai() returns null on 14-tile hands)
      let afterShoupai = this.shoupai;
      try {
        afterShoupai = this.shoupai.clone().dapai(cleanDapai);
      } catch {}

      let ev = 0;
      if (this.eval_shoupai && paishu) {
        ev = this.eval_shoupai(afterShoupai, paishu);
      }

      const tingpai =
        Majiang.Util.xiangting(afterShoupai) === 0
          ? Majiang.Util.tingpai(afterShoupai) || []
          : [];
      const isGoodWait = tingpai.length >= 2;

      // If hand is high value (ev >= threshold) and good wait -> PUSH (全押し)!
      if (ev >= pushEvThreshold && isGoodWait) {
        return defaultDapai;
      }

      // If low value or bad wait and candidate discard is dangerous (risk >= 5.0) -> FOLD!
      const dapaiRisk = weixian ? weixian(cleanDapai) : 0;

      if (dapaiRisk >= 5.0) {
        // High danger: choose safety over bad tenpai
        const allGenbutsu = candidates.filter(isGenbutsuForAll);
        if (allGenbutsu.length > 0) return allGenbutsu[0];
        const anyGenbutsu = candidates.filter(isGenbutsuForAny);
        if (anyGenbutsu.length > 0) return anyGenbutsu[0];

        if (weixian && candidates.length > 0) {
          let safest = candidates[0];
          let minRisk = Infinity;
          for (const p of candidates) {
            const risk = weixian(p);
            if (risk < minRisk) {
              minRisk = risk;
              safest = p;
            }
          }
          return safest;
        }
      }

      return defaultDapai;
    }

    return super.select_dapai(info);
  }
}

// ============================================================================
// FACTORY FUNCTIONS
// ============================================================================

export function createCpuPlayer(seatIndex: number, options: CpuPlayerOptions = {}): CpuPlayer {
  const baseProfile = CPU_PROFILES[seatIndex] || CPU_PROFILES[1];
  const profile: CpuProfile = {
    ...baseProfile,
    name: options.nameOverride ?? baseProfile.name,
    shortName: options.nameOverride ?? baseProfile.shortName,
    difficulty: options.difficultyOverride ?? baseProfile.difficulty,
    playStyle: options.playStyleOverride ?? baseProfile.playStyle,
  };
  return new CpuPlayer(seatIndex, profile, options);
}

export function createAllCpuPlayers(options: CpuPlayerOptions = {}): CpuPlayer[] {
  return [
    createCpuPlayer(1, options), // Seat 1: たけし (Beginner)
    createCpuPlayer(2, options), // Seat 2: あおい (Normal)
    createCpuPlayer(3, options), // Seat 3: けんじ (Advanced)
  ];
}
