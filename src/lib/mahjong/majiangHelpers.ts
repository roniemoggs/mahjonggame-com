/**
 * Shared @kobalab/majiang-core adapters, action resolvers, and result builders.
 * Used identically by Single-Player (MahjongGameEngine) and Multiplayer (Host & Guest)
 * so rule calculations and tile-token handling never diverge.
 */

import Majiang, { type RuleConfig, type Shoupai } from '@kobalab/majiang-core';
import type {
  AvailableActions,
  ChiOption,
  DiscardTile,
  FinalGameResult,
  FinalPlayerRanking,
  GangOption,
  HandInfo,
  MahjongGameOptions,
  Meld,
  MeldType,
  PengOption,
  PlayerInfo,
  RoundResult,
  SeatName,
  TileSuit,
  WinningHandInfo,
  YakuResult,
} from './types';

export const SEAT_NAMES: SeatName[] = ['東', '南', '西', '北'];

// ============================================================================
// 1. RULE PRESETS
// ============================================================================

export const STANDARD_RULE_CONFIG = {
  '配給原点': 25000,
  '順位点': ['20.0', '10.0', '-10.0', '-20.0'],
  '連風牌は2符': false,
  '赤牌': { m: 1, p: 1, s: 1 },
  'クイタンあり': true,
  '喰い替え許可レベル': 0,
  '場数': 2,
  '途中流局あり': true,
  '流し満貫あり': true,
  'ノーテン宣言あり': false,
  'ノーテン罰あり': true,
  '最大同時和了数': 2,
  '連荘方式': 2,
  'トビ終了あり': true,
  'オーラス止めあり': true,
  '延長戦方式': 1,
  '一発あり': true,
  '裏ドラあり': true,
  'カンドラあり': true,
  'カン裏あり': true,
  'カンドラ後乗せ': true,
  'ツモ番なしリーチあり': false,
  'リーチ後暗槓許可レベル': 2,
  '役満の複合あり': true,
  'ダブル役満あり': true,
  '数え役満あり': true,
  '役満パオあり': true,
  '切り上げ満貫あり': false,
};

export function createStandardRules(options: MahjongGameOptions = {}): RuleConfig {
  const customConfig = { ...STANDARD_RULE_CONFIG };

  customConfig['場数'] = options.gameType === 'tonpuu' ? 1 : 2;

  if (options.initialScore !== undefined) {
    customConfig['配給原点'] = options.initialScore;
  }
  if (options.hasAkaDora === false) {
    customConfig['赤牌'] = { m: 0, p: 0, s: 0 };
  }
  if (options.hasKuitan === false) {
    customConfig['クイタンあり'] = false;
  }
  if (options.hasTobi === false) {
    customConfig['トビ終了あり'] = false;
  }
  if (options.hasKeishikiTenpai === false) {
    customConfig['ノーテン罰あり'] = false;
  }

  return Majiang.rule(customConfig);
}

// ============================================================================
// 2. TILE UTILITIES & MELD PARSING
// ============================================================================

export function toStandardTile(tile: string): string {
  if (!tile) return '';
  const clean = tile.trim().replace(/[*_+=-\s]/g, '');
  if (!clean) return '';

  if (/^[mpsz]\d$/i.test(clean)) {
    return clean[1] + clean[0].toLowerCase();
  }
  if (/^\d[mpsz]$/i.test(clean)) {
    return clean[0] + clean[1].toLowerCase();
  }
  return clean;
}

export function toMajiangTile(tile: string): string {
  if (!tile) return '';
  const clean = tile.trim();
  if (/^\d[mpsz]/i.test(clean)) {
    return clean[1].toLowerCase() + clean[0] + clean.slice(2);
  }
  if (/^[mpsz]\d/i.test(clean)) {
    return clean[0].toLowerCase() + clean.slice(1);
  }
  return clean;
}

export interface ParsedTile {
  suit: TileSuit;
  num: number;
  isRed: boolean;
  suitOrder: number;
  numOrder: number;
  raw: string;
}

export function parseTile(tile: string): ParsedTile {
  const clean = tile.trim().replace(/[*_+=-\s]/g, '');
  let suit: TileSuit = 'm';
  let num = 1;

  if (/^[mpsz]\d/i.test(clean)) {
    suit = clean[0].toLowerCase() as TileSuit;
    num = parseInt(clean[1], 10);
  } else if (/^\d[mpsz]/i.test(clean)) {
    num = parseInt(clean[0], 10);
    suit = clean[1].toLowerCase() as TileSuit;
  }

  const isRed = num === 0;
  const suitOrderMap: Record<TileSuit, number> = { m: 0, p: 1, s: 2, z: 3 };
  const suitOrder = suitOrderMap[suit] ?? 99;
  const numOrder = isRed ? 4.9 : num;

  return { suit, num, isRed, suitOrder, numOrder, raw: tile };
}

export function sortTiles(tiles: string[]): string[] {
  if (!tiles || !tiles.length) return [];
  return [...tiles].sort((a, b) => {
    const pa = parseTile(a);
    const pb = parseTile(b);
    if (pa.suitOrder !== pb.suitOrder) {
      return pa.suitOrder - pb.suitOrder;
    }
    if (pa.numOrder !== pb.numOrder) {
      return pa.numOrder - pb.numOrder;
    }
    return a.localeCompare(b);
  });
}

export function parseMeld(m: string): Meld {
  const suit = m[0].toLowerCase() as TileSuit;
  const directionMatch = m.match(/[\+\=\-]/);
  let direction: Meld['direction'] = 'self';
  let fromSeat = 0;

  if (directionMatch) {
    if (directionMatch[0] === '-') {
      direction = 'kamicha';
      fromSeat = 3;
    } else if (directionMatch[0] === '=') {
      direction = 'toimen';
      fromSeat = 2;
    } else if (directionMatch[0] === '+') {
      direction = 'shimocha';
      fromSeat = 1;
    }
  }

  const calledDigitMatch = m.match(/\d(?=[\+\=\-])/);
  const calledTile = calledDigitMatch ? toStandardTile(calledDigitMatch[0] + suit) : '';

  const digits = m.slice(1).replace(/[\+\=\-]/g, '').split('');
  const tiles = digits.map((d) => toStandardTile(d + suit));

  let type: MeldType = 'chi';
  if (m.match(/^[mpsz]\d{4}$/)) {
    type = 'ankan';
  } else if (m.match(/^[mpsz]\d{3}[\+\=\-]\d$/)) {
    type = 'kakan';
  } else if (m.match(/^[mpsz]\d{4}[\+\=\-]/)) {
    type = 'minkan';
  } else if (m.match(/^[mpsz]\d{3}[\+\=\-]/)) {
    type = 'peng';
  }

  return {
    raw: m,
    type,
    suit,
    tiles,
    calledTile,
    fromSeat,
    direction,
  };
}

export function extractHandTiles(shoupai: Shoupai): {
  tiles: string[];
  concealedTiles: string[];
  tsumoTile: string | null;
  melds: Meld[];
} {
  const concealed: string[] = [];
  const melds: Meld[] = (shoupai._fulou || []).map(parseMeld);
  const zimo = shoupai._zimo && shoupai._zimo.length === 2 ? shoupai._zimo : null;

  for (const s of ['m', 'p', 's', 'z']) {
    const bp = shoupai._bingpai[s as TileSuit];
    const nHongpai = s === 'z' ? 0 : bp[0];
    let redLeft = nHongpai;

    for (let n = 1; n < bp.length; n++) {
      let count = bp[n];
      if (zimo) {
        if (s + n === zimo) count--;
        if (n === 5 && s + '0' === zimo) {
          count--;
          redLeft--;
        }
      }
      for (let i = 0; i < count; i++) {
        if (n === 5 && redLeft > 0) {
          concealed.push(toStandardTile('0' + s));
          redLeft--;
        } else {
          concealed.push(toStandardTile(n + s));
        }
      }
    }
  }

  const sortedConcealed = sortTiles(concealed);
  const stdTsumo = zimo ? toStandardTile(zimo) : null;
  const allTiles = stdTsumo ? [...sortedConcealed, stdTsumo] : sortedConcealed;

  return {
    tiles: allTiles,
    concealedTiles: sortedConcealed,
    tsumoTile: stdTsumo,
    melds,
  };
}

// ============================================================================
// 3. ACTION COMPUTATION & TOKEN RESOLUTION
// ============================================================================

export function getEmptyActions(): AvailableActions {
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

/**
 * Resolves a UI discard tile (e.g. '4z', '0m') into the exact majiang-core token
 * expected by Majiang.Game.reply_zimo / reply_fulou, preserving '_' for tsumogiri
 * and '*' for Riichi declarations.
 */
export function resolveDapaiToken(
  player: any,
  tile: string,
  isTsumogiri: boolean = false,
  isRiichi: boolean = false
): string {
  const baseMjTile = toMajiangTile(tile).replace(/[_*]/g, '');
  const shoupai = player?.shoupai;

  let legalDapai: string[] = [];
  if (player && shoupai && typeof player.get_dapai === 'function') {
    try {
      legalDapai = player.get_dapai(shoupai) || [];
    } catch {}
  }

  const tsumogiriToken = `${baseMjTile}_`;
  let resolved = baseMjTile;

  if (legalDapai.length > 0) {
    if (isTsumogiri && legalDapai.includes(tsumogiriToken)) {
      resolved = tsumogiriToken;
    } else if (!isTsumogiri && legalDapai.includes(baseMjTile)) {
      resolved = baseMjTile;
    } else if (legalDapai.includes(tsumogiriToken)) {
      resolved = tsumogiriToken;
    } else if (legalDapai.includes(baseMjTile)) {
      resolved = baseMjTile;
    }
  } else if (isTsumogiri) {
    resolved = tsumogiriToken;
  }

  return isRiichi ? `${resolved}*` : resolved;
}

/**
 * Marks the discarder's last tile as called (`isCalled: true`) on Chi / Pon / Minkan.
 * In majiang-core, meld direction chars are relative to the caller:
 * '-' = kamicha (left, -1 seat), '=' = toimen (-2 seats), '+' = shimocha (right, -3 seats).
 */
export function markCalledDiscard(
  discards: DiscardTile[][],
  callerSeat: number,
  meldRaw: string
): DiscardTile[][] {
  const dirChar = meldRaw.match(/[\+\=\-]/)?.[0] || '';
  const dirOffset = '_-=+'.indexOf(dirChar);
  if (dirOffset <= 0) {
    return discards;
  }
  const discarderSeat = (callerSeat + 4 - dirOffset) % 4;
  return discards.map((row, idx) => {
    if (idx === discarderSeat && row.length > 0) {
      const updated = [...row];
      updated[updated.length - 1] = { ...updated[updated.length - 1], isCalled: true };
      return updated;
    }
    return row;
  });
}

export function computePlayerTurnActions(player: any): AvailableActions {
  if (!player) return getEmptyActions();
  const shoupai = player.shoupai;
  if (!shoupai) return getEmptyActions();

  let legalDapai: string[] = [];
  try {
    legalDapai = player.get_dapai(shoupai) || [];
  } catch {}
  const discardableTiles = legalDapai.map(toStandardTile);

  let canTsumo = false;
  try {
    canTsumo = !!player.allow_hule(shoupai, null, null);
  } catch {}

  let riichiAllowed = false;
  let riichiDiscards: string[] = [];
  try {
    const rawLizhi = player.allow_lizhi(shoupai);
    if (Array.isArray(rawLizhi) && rawLizhi.length > 0) {
      riichiAllowed = true;
      riichiDiscards = rawLizhi.map(toStandardTile);
    }
  } catch {}

  const gangOptions: GangOption[] = [];
  try {
    const rawGang: string[] = player.get_gang_mianzi(shoupai) || [];
    for (const m of rawGang) {
      const pm = parseMeld(m);
      gangOptions.push({
        meld: m,
        tiles: pm.tiles,
        type: pm.type as 'ankan' | 'kakan',
      });
    }
  } catch {}

  let canKyuushuu = false;
  try {
    canKyuushuu = !!player.allow_pingju(shoupai);
  } catch {}

  return {
    canDiscard: true,
    discardableTiles,
    riichi: { allowed: riichiAllowed, discardTiles: riichiDiscards },
    tsumo: canTsumo,
    ron: false,
    chi: [],
    peng: [],
    gang: gangOptions,
    pass: false,
    kyuushuu: canKyuushuu,
  };
}

export function computePlayerCallActions(player: any, dapai: any): AvailableActions {
  if (!player) return getEmptyActions();
  const shoupai = player.shoupai;
  if (!shoupai) return getEmptyActions();

  const cleanTile = (dapai.p || '').replace(/[_*]/g, '');
  const discardSeat = dapai.l;
  const myMenfeng = player._menfeng ?? 0;
  const directionChar = ['_', '+', '=', '-'][(4 + discardSeat - myMenfeng) % 4];

  let canRon = false;
  try {
    // Majiang.Util.hule requires rongpai with directional suffix (+, =, -)
    canRon = !!player.allow_hule(shoupai, cleanTile + directionChar);
  } catch (err) {
    console.error('[computePlayerCallActions] allow_hule error:', err);
  }

  const chiOptions: ChiOption[] = [];
  if ((discardSeat + 1) % 4 === myMenfeng) {
    try {
      const rawChi: string[] = player.get_chi_mianzi(shoupai, cleanTile + '-') || [];
      for (const m of rawChi) {
        chiOptions.push({ meld: m, tiles: parseMeld(m).tiles });
      }
    } catch (err) {
      console.error('[computePlayerCallActions] get_chi_mianzi error:', err);
    }
  }

  const pengOptions: PengOption[] = [];
  try {
    const rawPeng: string[] = player.get_peng_mianzi(shoupai, cleanTile + directionChar) || [];
    for (const m of rawPeng) {
      pengOptions.push({ meld: m, tiles: parseMeld(m).tiles });
    }
  } catch (err) {
    console.error('[computePlayerCallActions] get_peng_mianzi error:', err);
  }

  const gangOptions: GangOption[] = [];
  try {
    const rawGang: string[] = player.get_gang_mianzi(shoupai, cleanTile + directionChar) || [];
    for (const m of rawGang) {
      gangOptions.push({ meld: m, tiles: parseMeld(m).tiles, type: 'minkan' });
    }
  } catch (err) {
    console.error('[computePlayerCallActions] get_gang_mianzi error:', err);
  }

  const hasAnyCall =
    canRon || chiOptions.length > 0 || pengOptions.length > 0 || gangOptions.length > 0;

  if (!hasAnyCall) return getEmptyActions();

  return {
    canDiscard: false,
    discardableTiles: [],
    riichi: { allowed: false, discardTiles: [] },
    tsumo: false,
    ron: canRon,
    chi: chiOptions,
    peng: pengOptions,
    gang: gangOptions,
    pass: true,
    kyuushuu: false,
  };
}

export function computePlayerChankanActions(player: any, gang: any): AvailableActions {
  if (!player || !gang?.m || gang.m.match(/^[mpsz]\d{4}$/)) return getEmptyActions();
  const shoupai = player.shoupai;
  if (!shoupai) return getEmptyActions();

  const myMenfeng = player._menfeng ?? 0;
  const d = ['_', '+', '=', '-'][(4 + gang.l - myMenfeng) % 4];
  const rongpai = gang.m[0] + gang.m.slice(-1) + d;

  let canRon = false;
  try {
    canRon = !!player.allow_hule(shoupai, rongpai, true);
  } catch (err) {
    console.error('[computePlayerChankanActions] allow_hule error:', err);
  }

  if (!canRon) return getEmptyActions();

  return {
    canDiscard: false,
    discardableTiles: [],
    riichi: { allowed: false, discardTiles: [] },
    tsumo: false,
    ron: true,
    chi: [],
    peng: [],
    gang: [],
    pass: true,
    kyuushuu: false,
  };
}

export function computePlayerDiscardOnlyActions(player: any): AvailableActions {
  if (!player) return getEmptyActions();
  const shoupai = player.shoupai;
  if (!shoupai) return getEmptyActions();

  let legalDapai: string[] = [];
  try {
    legalDapai = player.get_dapai(shoupai) || [];
  } catch {}
  let stdDapai = legalDapai.map(toStandardTile);
  if (stdDapai.length === 0) {
    stdDapai = extractHandTiles(shoupai).concealedTiles;
  }

  return {
    canDiscard: true,
    discardableTiles: stdDapai,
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

// ============================================================================
// 4. HAND INFO & ROUND / FINAL RESULT BUILDERS
// ============================================================================

export function computeHandInfo(shoupai: Shoupai | null | undefined): HandInfo {
  if (!shoupai) {
    return {
      tiles: [],
      concealedTiles: [],
      tsumoTile: null,
      melds: [],
      isTenpai: false,
      shanten: 8,
      waits: [],
    };
  }

  try {
    const extracted = extractHandTiles(shoupai);
    let shanten = 8;
    try {
      shanten = Majiang.Util.xiangting(shoupai);
    } catch {
      shanten = 8;
    }
    const isTenpai = shanten === 0;

    let waits: string[] = [];
    if (isTenpai) {
      try {
        let tempShoupai = shoupai;
        if (shoupai._zimo) {
          if (
            typeof shoupai._zimo === 'string' &&
            shoupai._zimo.length === 2 &&
            !shoupai._zimo.match(/[-+=]/)
          ) {
            tempShoupai = shoupai.clone().dapai(shoupai._zimo, false);
          } else {
            const clone = shoupai.clone();
            clone._zimo = null;
            tempShoupai = clone;
          }
        }
        waits = (Majiang.Util.tingpai(tempShoupai) || []).map(toStandardTile);
      } catch {
        waits = [];
      }
    }

    return {
      tiles: extracted.tiles,
      concealedTiles: extracted.concealedTiles,
      tsumoTile: extracted.tsumoTile,
      melds: extracted.melds,
      isTenpai,
      shanten,
      waits,
    };
  } catch {
    return {
      tiles: [],
      concealedTiles: [],
      tsumoTile: null,
      melds: [],
      isTenpai: false,
      shanten: 8,
      waits: [],
    };
  }
}

export function buildHuleRoundResult(
  hule: any,
  currentScores: number[],
  doraIndicators: string[],
  players: PlayerInfo[],
  lastDiscardTile: string | undefined,
  shoupaiModel: any[] | undefined,
  revealedHandsInput?: RoundResult['revealedHands'],
  isTobi: boolean = false
): RoundResult {
  const winnerSeat: number = hule.l ?? 0;
  const loserSeat: number | undefined =
    hule.baojia !== null && hule.baojia !== undefined ? hule.baojia : undefined;

  const winnerName = players[winnerSeat]?.name || `Seat ${SEAT_NAMES[winnerSeat]}`;
  const loserName = loserSeat !== undefined ? players[loserSeat]?.name : undefined;

  const yaku: YakuResult[] = Array.isArray(hule.hupai)
    ? hule.hupai.map((h: any) => ({ name: h.name, han: h.fanshu }))
    : [];

  const deltaScores: number[] = hule.fenpei || [0, 0, 0, 0];

  let winnerConcealed: string[] = [];
  let winnerMelds: Meld[] = [];
  let winTile = '';
  if (loserSeat !== undefined) {
    winTile = lastDiscardTile || '';
  }

  if (hule.shoupai) {
    try {
      const winnerShoupai = Majiang.Shoupai.fromString(hule.shoupai);
      const extracted = extractHandTiles(winnerShoupai);
      winnerConcealed = extracted.concealedTiles;
      winnerMelds = extracted.melds;
      if (!winTile && extracted.tsumoTile) {
        winTile = extracted.tsumoTile;
      }
    } catch {}
  } else if (shoupaiModel?.[winnerSeat]) {
    try {
      const extracted = extractHandTiles(shoupaiModel[winnerSeat]);
      winnerConcealed = extracted.concealedTiles;
      winnerMelds = extracted.melds;
      if (!winTile && extracted.tsumoTile) {
        winTile = extracted.tsumoTile;
      }
    } catch {}
  }

  const winnerIsRiichi =
    !!players[winnerSeat]?.isRiichi || yaku.some((y) => y.name.includes('立直'));

  const uraDoraIndicators =
    Array.isArray(hule.fubaopai) && winnerIsRiichi
      ? hule.fubaopai.map(toStandardTile)
      : undefined;

  const winningHand: WinningHandInfo = {
    seat: winnerSeat,
    playerName: winnerName,
    isDealer: winnerSeat === 0,
    isRiichi: winnerIsRiichi,
    concealedTiles: winnerConcealed,
    winTile: winTile || winnerConcealed[winnerConcealed.length - 1] || '1m',
    winType: loserSeat !== undefined ? 'ron' : 'tsumo',
    melds: winnerMelds,
    doraIndicators: [...doraIndicators],
    uraDoraIndicators,
  };

  return {
    type: 'hule',
    name: loserSeat !== undefined ? 'ロン和了' : 'ツモ和了',
    winnerSeat,
    winnerName,
    loserSeat,
    loserName,
    han: hule.fanshu,
    fu: hule.fu,
    damanguan: hule.damanguan,
    points: hule.defen,
    yaku,
    deltaScores,
    initialScores: [...currentScores],
    doraIndicators: [...doraIndicators],
    uraDoraIndicators,
    winTile: winningHand.winTile,
    winType: winningHand.winType,
    winningHand,
    revealedHands: revealedHandsInput,
    isGameOver: isTobi,
  };
}

export function buildFinalRankingsFromEntries(
  entries: Array<{
    pid: number;
    seat: number;
    score: number;
    name: string;
    isHuman: boolean;
    isLocal?: boolean;
    avatar?: PlayerInfo['avatar'];
  }>,
  gameType: 'tonpuu' | 'hanchan',
  initialScore: number = 25000,
  returnScore: number = 30000
): FinalGameResult {
  const sorted = [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.pid - b.pid;
  });

  const totalOka = ((returnScore - initialScore) * 4) / 1000;
  const UMA_POINTS = [20, 10, -10, -20];
  const OKA_POINTS = [totalOka, 0, 0, 0];

  const rankings: FinalPlayerRanking[] = sorted.map((p, rankIndex) => {
    const rank = rankIndex + 1;
    const rawPoint = (p.score - returnScore) / 1000;
    const uma = UMA_POINTS[rankIndex];
    const oka = OKA_POINTS[rankIndex];
    const totalPoint = parseFloat((rawPoint + uma + oka).toFixed(1));
    return {
      rank,
      seat: p.seat,
      name: p.name,
      score: p.score,
      rawPoint: parseFloat(rawPoint.toFixed(1)),
      uma,
      oka,
      totalPoint,
      isHuman: p.isHuman,
      isLocal: p.isLocal,
      avatar: p.avatar,
    };
  });

  return { rankings, gameType };
}
