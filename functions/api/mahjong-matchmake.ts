/**
 * Cloudflare Pages Function: Matchmaking Queue for Riichi Mahjong 4-Player Rooms
 *
 * Persistence backends (selected automatically):
 * 1. `env.MATCHMAKER_DO` (Cloudflare Durable Object binding — strongly consistent, sharded per room/queue)
 * 2. `env.MATCHMAKE_KV`  (Cloudflare KV namespace binding — zero extra worker setup)
 * 3. In-memory fallback  (used automatically in local `astro dev` and unit tests)
 *
 * Actions: 'join' | 'poll' | 'cancel' | 'start_game' | 'start_bots' | 'add_bot' | 'remove_bot'
 */

export interface QuickLobbyVirtualSeat {
  seatIndex: number; // 0..3
  playerId: string;
  peerId: string;
  playerName: string;
  avatarId: string;
  joinedAt: number;
  tier: 'beginner' | 'normal' | 'advanced';
  style: 'balanced' | 'aggressive' | 'defensive' | 'speed';
  pace: number;
}

export interface Ticket {
  ticketId: string;
  playerId: string;
  playerName: string;
  avatarId?: string;
  gameMode: 'tonpuu' | 'hanchan';
  roomCode: string; // 'QUICK' or uppercase private code e.g. 'ROYA'
  peerId: string;
  createdAt: number; // Date.now() timestamp
  status: 'waiting' | 'matched' | 'canceled';
  roomId?: string;
  seatIndex?: number;
  seatName?: '東' | '南' | '西' | '北';
  role?: 'host' | 'guest';
  preferredSeat?: number;
  quickSeats?: QuickLobbyVirtualSeat[];
  botJoinDelaysMs?: number[];
}

export interface SeatNodeConfig {
  seatIndex: number;
  mode: 'local' | 'remote';
  tier?: 'beginner' | 'normal' | 'advanced';
  style?: 'balanced' | 'aggressive' | 'defensive' | 'speed';
  pace?: number;
}

export interface PlayerAssignment {
  seatIndex: number;
  seatName: '東' | '南' | '西' | '北';
  role: 'host' | 'guest';
  isHuman: boolean;
  ticketId?: string;
  playerId?: string;
  playerName: string;
  peerId?: string;
  avatarId?: string;
  image?: string;
  cpuProfile?: {
    name: string;
    shortName: string;
    difficulty: 'beginner' | 'normal' | 'advanced';
    levelLabel: string;
    title: string;
    playStyle?: 'balanced' | 'aggressive' | 'defensive' | 'speed';
    delayMs?: number;
  };
}

export interface Room {
  roomId: string;
  roomCode: string;
  gameMode: 'tonpuu' | 'hanchan';
  createdAt: number;
  hostPeerId: string;
  isQuickMatch?: boolean;
  isBotFilled: boolean;
  players: PlayerAssignment[];
  seatNodes?: SeatNodeConfig[];
}

export interface RoomSlot {
  seatIndex: number;
  seatName: '東' | '南' | '西' | '北';
  type: 'human' | 'bot' | 'empty';
  playerName: string;
  avatarId?: string;
  image?: string;
  isHost?: boolean;
  isMe?: boolean;
  botDifficulty?: 'beginner' | 'normal' | 'advanced';
}

export interface MatchmakeStore {
  getTicket(ticketId: string): Promise<Ticket | null>;
  putTicket(ticket: Ticket): Promise<void>;
  getRoom(roomId: string): Promise<Room | null>;
  putRoom(room: Room): Promise<void>;
  getWaitingTicketsForQueue(queueKey: string): Promise<Ticket[]>;
  addTicketToQueue(queueKey: string, ticket: Ticket): Promise<void>;
  getPlayerActiveTicketId(playerId: string): Promise<string | null>;
  setPlayerActiveTicketId(playerId: string, ticketId: string | null): Promise<void>;
  getPrivateRoomBots(roomCode: string): Promise<number>;
  setPrivateRoomBots(roomCode: string, count: number): Promise<void>;
  deletePrivateRoomBots(roomCode: string): Promise<void>;
}

export interface KVNamespaceLike {
  get(key: string, type?: 'text' | 'json'): Promise<any>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> };
}

export interface MatchmakeEnv {
  MATCHMAKER_DO?: DurableObjectNamespaceLike;
  MATCHMAKE_KV?: KVNamespaceLike;
}

const SEATS: Array<'東' | '南' | '西' | '北'> = ['東', '南', '西', '北'];
const BOT_TIMEOUT_MS = 15000; // Fallback ceiling for Quick Match
const TEN_MINUTES_MS = 10 * 60 * 1000;
const KV_TTL_SECONDS = 600;

const HUMAN_LIKE_NAMES = [
  'はるき',
  'ゆうた',
  'Kaito',
  'みさき',
  'Sora',
  'けんた',
  'Yuki',
  'ななみ',
  'Taku',
  'あやか',
  'りょう',
  'Momo',
  'だいすけ',
  'Shinji',
  'ゆい',
  'kazuki',
  'えみ',
  'Haru',
  'しょう',
  'Aoi_M',
  'りく',
  'kuro',
  'まお',
  'renji',
  'ひなた',
  'Natsumi',
  'こうへい',
  'masa',
  'さくらこ',
  'Kei',
  'ともや',
  'Rina',
  'かずま',
  'hiro88',
  'あんず',
  'taichi',
  'めい',
  'yoshi',
  'かなた',
  'shun',
  'タクヤ',
  'ユウキ',
  'ナオ',
  'ショウタ',
  '翔太',
  '拓海',
  'にゃんこ',
  'しろくま',
  'yuto_mj',
  'taku04',
  'kazu_99',
  'akira',
  'mika_p',
  'AlexM',
  'Liam_K',
  'Nora',
  'Maya',
  'SamT',
  'Chris92',
  'Leo',
  'tomas',
  'hana_b',
  'KevinL',
  '東風太郎',
  'タンヤオ職人',
];

const JP_ROMAJI_ROOTS = [
  'haru', 'yuto', 'saki', 'kaito', 'ren', 'mio', 'ryo', 'sora', 'hinata', 'taku',
  'akira', 'ken', 'nana', 'mika', 'shun', 'kazu', 'yui', 'mao', 'kota', 'mei',
  'riku', 'ayaka', 'tomo', 'hiro', 'yuki', 'natsuki', 'sho', 'kana', 'jun', 'mai',
  'keita', 'daiki', 'suzu', 'aoi', 'itsuki', 'koharu', 'minato', 'yuna', 'fumika', 'naoki',
];

const JP_ROMAJI_SUFFIXES = [
  '', '', '', '_mj', '.k', '88', '04', '99', '_7', '24', '39', '_jp', '07', '12', '77', '_s',
];

const EN_NAME_ROOTS = [
  'Alex', 'Liam', 'Maya', 'Sam', 'Chris', 'Leo', 'Nora', 'Evan', 'Chloe', 'Owen',
  'Zoe', 'Ryan', 'Max', 'Nina', 'Luke', 'Emma', 'Jake', 'Eli', 'Kai', 'Theo',
  'Hannah', 'Dylan', 'Ben', 'Mia', 'Noah', 'Aria', 'Lucas', 'Jade', 'Cole', 'Ruby',
];

const EN_INITIALS = ['M', 'K', 'T', 'S', 'R', 'J', 'L', 'B', 'W', 'H', 'D', 'C'];
const EN_NUMS = ['92', '98', '01', '03', '07', '11', '21', '77', '88', '99'];

const JP_SINGLE_NAMES = [
  '翔', '碧', '湊', '陽', '凪', '紬', '凛', '結衣', '颯太', '大輝',
  '悠真', '拓真', '健太', '美月', '杏奈', '真由', '千尋', 'かずき', 'あおい', 'りょうた',
  'ゆうき', 'さくらこ', 'こはる', 'そうた', 'みゆ', 'はるな', 'たくみ', 'けんしん',
];

const JP_COMPOUND_PREFIXES = [
  '夜', '風', '青', '白', '黒', '星', '月', '雪', '海', '空',
  '東風', 'リーチ', 'タンヤオ', 'ドラ', '三色', '平和', 'まったり', '気まま', 'のんびり',
];

const JP_COMPOUND_SUFFIXES = [
  '太郎', 'まる', 'くま', 'ねこ', '狐', '雀士', '職人', '好き', '丸', '助', 'っち', 'さん',
];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateProceduralUsername(): string {
  const r = Math.random();
  if (r < 0.28) {
    return pickRandom(HUMAN_LIKE_NAMES);
  }
  if (r < 0.56) {
    const root = pickRandom(JP_ROMAJI_ROOTS);
    const cased = Math.random() < 0.45 ? root[0].toUpperCase() + root.slice(1) : root;
    const suffix = pickRandom(JP_ROMAJI_SUFFIXES);
    return `${cased}${suffix}`;
  }
  if (r < 0.78) {
    if (Math.random() < 0.55) {
      return pickRandom(JP_SINGLE_NAMES);
    }
    return `${pickRandom(JP_COMPOUND_PREFIXES)}${pickRandom(JP_COMPOUND_SUFFIXES)}`;
  }
  const enRoot = pickRandom(EN_NAME_ROOTS);
  const cased = Math.random() < 0.25 ? enRoot.toLowerCase() : enRoot;
  const styleRoll = Math.random();
  if (styleRoll < 0.35) return cased;
  if (styleRoll < 0.65) return `${cased}${pickRandom(EN_INITIALS)}`;
  if (styleRoll < 0.85) return `${cased}_${pickRandom(EN_INITIALS).toLowerCase()}`;
  return `${cased}${pickRandom(EN_NUMS)}`;
}

function generateHumanLikeName(usedNames: Set<string>, seedIndex?: number): string {
  if (typeof seedIndex === 'number') {
    const available = HUMAN_LIKE_NAMES.filter((n) => !usedNames.has(n.toLowerCase()));
    const pool = available.length > 0 ? available : HUMAN_LIKE_NAMES;
    const chosen = pool[Math.abs(seedIndex) % pool.length];
    usedNames.add(chosen.toLowerCase());
    return chosen;
  }

  for (let attempt = 0; attempt < 16; attempt++) {
    const candidate = generateProceduralUsername();
    const key = candidate.toLowerCase();
    if (!usedNames.has(key) && candidate.length <= 12) {
      usedNames.add(key);
      return candidate;
    }
  }

  const fallback = `${pickRandom(JP_ROMAJI_ROOTS)}_${Math.floor(10 + Math.random() * 89)}`;
  usedNames.add(fallback.toLowerCase());
  return fallback;
}

const CHARACTER_AVATAR_IDS = [
  'ren',
  'aoi',
  'kazuma',
  'kohaku',
  'haruto',
  'chitose',
  'shin',
  'mirei',
  'genzo',
  'yukino',
  'raiden',
  'nanami',
] as const;

function avatarImageForId(avatarId: string): string {
  const clean = CHARACTER_AVATAR_IDS.includes(avatarId as any) ? avatarId : 'ren';
  return `/characters/${clean}/idle.webp`;
}

function pickUniqueAvatarId(usedAvatars: Set<string>, seedIndex?: number): string {
  const available = CHARACTER_AVATAR_IDS.filter((id) => !usedAvatars.has(id));
  const pool = available.length > 0 ? available : [...CHARACTER_AVATAR_IDS];
  const chosen =
    typeof seedIndex === 'number'
      ? pool[Math.abs(seedIndex) % pool.length]
      : pool[Math.floor(Math.random() * pool.length)];
  usedAvatars.add(chosen);
  return chosen;
}

function shuffledSeats(): number[] {
  const arr = [0, 1, 2, 3];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function generateSyntheticIds(): { playerId: string; peerId: string } {
  const ts = Date.now() - Math.floor(Math.random() * 120000);
  const randA = Math.random().toString(36).substring(2, 7);
  const randB = Math.random().toString(36).substring(2, 7);
  return {
    playerId: `p_${ts}_${randA}`,
    peerId: `peer_${ts}_${randB}`,
  };
}

const PLAY_STYLES = ['balanced', 'aggressive', 'defensive', 'speed'] as const;
type PlayStyle = (typeof PLAY_STYLES)[number];

const STYLE_LABELS: Record<'beginner' | 'normal' | 'advanced', { levelLabel: string; titles: Record<PlayStyle, string> }> = {
  beginner: {
    levelLabel: '初級',
    titles: {
      balanced: 'マイペース雀士',
      aggressive: '強気な攻め',
      defensive: '堅実派',
      speed: 'スピーディ鳴き',
    },
  },
  normal: {
    levelLabel: '中級',
    titles: {
      balanced: '攻守バランス',
      aggressive: '押し重視',
      defensive: '状況判断',
      speed: '速攻タイプ',
    },
  },
  advanced: {
    levelLabel: '上級',
    titles: {
      balanced: '自在打ち',
      aggressive: '剛腕リーチ',
      defensive: '鉄壁守備',
      speed: '捌き巧者',
    },
  },
};

function pickDifficulty(existingTiers: Array<'beginner' | 'normal' | 'advanced'> = []): 'beginner' | 'normal' | 'advanced' {
  // Prevent all 3 opponents from clustering on the exact same tier too often
  const counts = {
    beginner: existingTiers.filter((t) => t === 'beginner').length,
    normal: existingTiers.filter((t) => t === 'normal').length,
    advanced: existingTiers.filter((t) => t === 'advanced').length,
  };
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = Math.random();
    const candidate: 'beginner' | 'normal' | 'advanced' =
      r < 0.25 ? 'beginner' : r < 0.75 ? 'normal' : 'advanced';
    if (counts[candidate] < 2 || attempt === 3) {
      return candidate;
    }
  }
  return 'normal';
}

function pickStyle(existingStyles: PlayStyle[] = []): PlayStyle {
  const unused = PLAY_STYLES.filter((s) => !existingStyles.includes(s));
  const pool = unused.length > 0 && Math.random() < 0.78 ? unused : [...PLAY_STYLES];
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateBotPersona(
  usedNames: Set<string>,
  seedIndex?: number,
  existingTiers: Array<'beginner' | 'normal' | 'advanced'> = [],
  existingStyles: PlayStyle[] = []
): NonNullable<PlayerAssignment['cpuProfile']> & { name: string } {
  const chosenName = generateHumanLikeName(usedNames, seedIndex);

  const difficulty =
    typeof seedIndex === 'number'
      ? (['beginner', 'normal', 'advanced'] as const)[Math.abs(seedIndex) % 3]
      : pickDifficulty(existingTiers);

  const playStyle: PlayStyle =
    typeof seedIndex === 'number'
      ? PLAY_STYLES[Math.abs(seedIndex) % PLAY_STYLES.length]
      : pickStyle(existingStyles);

  // Individualize base thinking pace (650ms - 1800ms) so players have distinct natural tempos
  const delayMs = 650 + Math.floor(Math.random() * 1150);
  const meta = STYLE_LABELS[difficulty];

  return {
    name: chosenName,
    shortName: chosenName,
    difficulty,
    levelLabel: meta.levelLabel,
    title: meta.titles[playStyle],
    playStyle,
    delayMs,
  };
}

function buildQuickLobbySeats(
  openSeats: number[],
  usedNames: Set<string>,
  usedAvatars: Set<string>,
  now: number,
  allowPreJoined: boolean
): QuickLobbyVirtualSeat[] {
  const r = Math.random();
  const preJoinedCount = !allowPreJoined
    ? 0
    : r < 0.42
    ? 0
    : r < 0.78
    ? Math.min(1, openSeats.length)
    : Math.min(2, openSeats.length);

  // Organic staggered join offsets (in ms from `now`) for the remaining empty seats
  const joinTimes: number[] = [];
  let cursor = now;
  for (let i = 0; i < openSeats.length; i++) {
    if (i < preJoinedCount) {
      // Already in queue before this user clicked Quick Match
      joinTimes.push(now - (400 + Math.floor(Math.random() * 2400)));
    } else {
      const isBurst = i > preJoinedCount && Math.random() < 0.28;
      const gap = isBurst
        ? 650 + Math.floor(Math.random() * 1100)
        : i === preJoinedCount
        ? 1250 + Math.floor(Math.random() * 2250)
        : 1750 + Math.floor(Math.random() * 2550);
      cursor += gap;
      joinTimes.push(cursor);
    }
  }

  // Cap maximum wait under ~11.5s so matches stay snappy
  const maxAllowed = now + 11200;
  for (let i = 0; i < joinTimes.length; i++) {
    if (joinTimes[i] > maxAllowed) {
      joinTimes[i] = maxAllowed - (joinTimes.length - 1 - i) * 700;
    }
  }

  const existingTiers: Array<'beginner' | 'normal' | 'advanced'> = [];
  const existingStyles: PlayStyle[] = [];

  return openSeats.map((seatIndex, idx) => {
    const persona = generateBotPersona(usedNames, undefined, existingTiers, existingStyles);
    existingTiers.push(persona.difficulty);
    existingStyles.push(persona.playStyle || 'balanced');
    const avatarId = pickUniqueAvatarId(usedAvatars);
    const ids = generateSyntheticIds();
    return {
      seatIndex,
      playerId: ids.playerId,
      peerId: ids.peerId,
      playerName: persona.name,
      avatarId,
      joinedAt: joinTimes[idx],
      tier: persona.difficulty,
      style: persona.playStyle || 'balanced',
      pace: persona.delayMs ?? 720,
    };
  });
}

function countJoinedVirtualSeats(oldestTicket: Ticket, now = Date.now()): number {
  if (Array.isArray(oldestTicket.quickSeats)) {
    return oldestTicket.quickSeats.filter((s) => s.joinedAt <= now).length;
  }
  const elapsed = now - oldestTicket.createdAt;
  const schedule = oldestTicket.botJoinDelaysMs;
  if (Array.isArray(schedule) && schedule.length > 0) {
    let count = 0;
    for (const delay of schedule) {
      if (elapsed >= delay) count++;
    }
    return count;
  }
  return elapsed >= BOT_TIMEOUT_MS ? 3 : 0;
}

// ============================================================================
// SHARD ENCODING FOR DURABLE OBJECT ROUTING
// ============================================================================

function toHex(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): string | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeTicketId(shardKey: string): string {
  return `tkt_${toHex(shardKey)}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

export function decodeShardFromTicketId(ticketId: string): string | null {
  if (!ticketId.startsWith('tkt_')) return null;
  const parts = ticketId.split('_');
  if (parts.length < 4) return null;
  return fromHex(parts[1]);
}

export function getQueueKey(roomCode: string, gameMode: string): string {
  if (roomCode && roomCode !== 'QUICK') {
    return `ROOM:${roomCode.trim().toUpperCase()}`;
  }
  return `QUICK:${gameMode}`;
}

export function resolveShardKey(payload: Record<string, any>): string {
  if (payload.ticketId) {
    const decoded = decodeShardFromTicketId(String(payload.ticketId));
    if (decoded) return decoded;
  }
  const gameMode = payload.gameMode === 'tonpuu' ? 'tonpuu' : 'hanchan';
  const rawRoomCode = payload.roomCode ? String(payload.roomCode).trim().toUpperCase() : 'QUICK';
  return getQueueKey(rawRoomCode, gameMode);
}

// ============================================================================
// STORE IMPLEMENTATIONS (IN-MEMORY & CLOUDFLARE KV)
// ============================================================================

export class InMemoryMatchmakeStore implements MatchmakeStore {
  private tickets = new Map<string, Ticket>();
  private rooms = new Map<string, Room>();
  private queueTickets = new Map<string, Set<string>>();
  private playerTickets = new Map<string, string>();
  private privateRoomBots = new Map<string, number>();

  private cleanupStale() {
    const now = Date.now();
    for (const [id, ticket] of this.tickets.entries()) {
      if (now - ticket.createdAt > TEN_MINUTES_MS) {
        this.tickets.delete(id);
      }
    }
    for (const [id, room] of this.rooms.entries()) {
      if (now - room.createdAt > TEN_MINUTES_MS) {
        this.rooms.delete(id);
      }
    }
    for (const [key, ids] of this.queueTickets.entries()) {
      for (const id of ids) {
        const t = this.tickets.get(id);
        if (!t || t.status !== 'waiting') {
          ids.delete(id);
        }
      }
      if (ids.size === 0) {
        this.queueTickets.delete(key);
        if (key.startsWith('ROOM:')) {
          this.privateRoomBots.delete(key.slice(5));
        }
      }
    }
  }

  async getTicket(ticketId: string): Promise<Ticket | null> {
    this.cleanupStale();
    return this.tickets.get(ticketId) ?? null;
  }

  async putTicket(ticket: Ticket): Promise<void> {
    this.tickets.set(ticket.ticketId, ticket);
  }

  async getRoom(roomId: string): Promise<Room | null> {
    this.cleanupStale();
    return this.rooms.get(roomId) ?? null;
  }

  async putRoom(room: Room): Promise<void> {
    this.rooms.set(room.roomId, room);
  }

  async getWaitingTicketsForQueue(queueKey: string): Promise<Ticket[]> {
    this.cleanupStale();
    const ids = this.queueTickets.get(queueKey);
    if (!ids) return [];
    const result: Ticket[] = [];
    for (const id of ids) {
      const t = this.tickets.get(id);
      if (t && t.status === 'waiting') {
        result.push(t);
      }
    }
    result.sort((a, b) => a.createdAt - b.createdAt);
    return result;
  }

  async addTicketToQueue(queueKey: string, ticket: Ticket): Promise<void> {
    let set = this.queueTickets.get(queueKey);
    if (!set) {
      set = new Set();
      this.queueTickets.set(queueKey, set);
    }
    set.add(ticket.ticketId);
  }

  async getPlayerActiveTicketId(playerId: string): Promise<string | null> {
    return this.playerTickets.get(playerId) ?? null;
  }

  async setPlayerActiveTicketId(playerId: string, ticketId: string | null): Promise<void> {
    if (ticketId) {
      this.playerTickets.set(playerId, ticketId);
    } else {
      this.playerTickets.delete(playerId);
    }
  }

  async getPrivateRoomBots(roomCode: string): Promise<number> {
    return this.privateRoomBots.get(roomCode) ?? 0;
  }

  async setPrivateRoomBots(roomCode: string, count: number): Promise<void> {
    this.privateRoomBots.set(roomCode, count);
  }

  async deletePrivateRoomBots(roomCode: string): Promise<void> {
    this.privateRoomBots.delete(roomCode);
  }
}

export class KvMatchmakeStore implements MatchmakeStore {
  private kv: KVNamespaceLike;

  constructor(kv: KVNamespaceLike) {
    this.kv = kv;
  }

  async getTicket(ticketId: string): Promise<Ticket | null> {
    return (await this.kv.get(`ticket:${ticketId}`, 'json')) as Ticket | null;
  }

  async putTicket(ticket: Ticket): Promise<void> {
    await this.kv.put(`ticket:${ticket.ticketId}`, JSON.stringify(ticket), {
      expirationTtl: KV_TTL_SECONDS,
    });
  }

  async getRoom(roomId: string): Promise<Room | null> {
    return (await this.kv.get(`room:${roomId}`, 'json')) as Room | null;
  }

  async putRoom(room: Room): Promise<void> {
    await this.kv.put(`room:${room.roomId}`, JSON.stringify(room), {
      expirationTtl: KV_TTL_SECONDS,
    });
  }

  async getWaitingTicketsForQueue(queueKey: string): Promise<Ticket[]> {
    const rawList = (await this.kv.get(`queue:${queueKey}`, 'json')) as string[] | null;
    if (!Array.isArray(rawList) || rawList.length === 0) return [];

    const now = Date.now();
    const fetched = await Promise.all(rawList.map((id) => this.getTicket(id)));
    const waiting = fetched.filter(
      (t): t is Ticket =>
        t !== null && t.status === 'waiting' && now - t.createdAt <= TEN_MINUTES_MS
    );
    waiting.sort((a, b) => a.createdAt - b.createdAt);

    if (waiting.length !== rawList.length) {
      if (waiting.length === 0) {
        await this.kv.delete(`queue:${queueKey}`);
      } else {
        await this.kv.put(
          `queue:${queueKey}`,
          JSON.stringify(waiting.map((t) => t.ticketId)),
          { expirationTtl: KV_TTL_SECONDS }
        );
      }
    }
    return waiting;
  }

  async addTicketToQueue(queueKey: string, ticket: Ticket): Promise<void> {
    const rawList = (await this.kv.get(`queue:${queueKey}`, 'json')) as string[] | null;
    const ids = Array.isArray(rawList) ? rawList : [];
    if (!ids.includes(ticket.ticketId)) {
      ids.push(ticket.ticketId);
    }
    await this.kv.put(`queue:${queueKey}`, JSON.stringify(ids), {
      expirationTtl: KV_TTL_SECONDS,
    });
  }

  async getPlayerActiveTicketId(playerId: string): Promise<string | null> {
    return (await this.kv.get(`player:${playerId}`, 'text')) as string | null;
  }

  async setPlayerActiveTicketId(playerId: string, ticketId: string | null): Promise<void> {
    if (ticketId) {
      await this.kv.put(`player:${playerId}`, ticketId, { expirationTtl: KV_TTL_SECONDS });
    } else {
      await this.kv.delete(`player:${playerId}`);
    }
  }

  async getPrivateRoomBots(roomCode: string): Promise<number> {
    const raw = await this.kv.get(`bots:${roomCode}`, 'text');
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  }

  async setPrivateRoomBots(roomCode: string, count: number): Promise<void> {
    await this.kv.put(`bots:${roomCode}`, String(count), { expirationTtl: KV_TTL_SECONDS });
  }

  async deletePrivateRoomBots(roomCode: string): Promise<void> {
    await this.kv.delete(`bots:${roomCode}`);
  }
}

const globalStoreHolder = globalThis as typeof globalThis & {
  __mahjongMatchmakeStore?: InMemoryMatchmakeStore;
};
const defaultMemoryStore =
  globalStoreHolder.__mahjongMatchmakeStore ||
  (globalStoreHolder.__mahjongMatchmakeStore = new InMemoryMatchmakeStore());

// ============================================================================
// CORE MATCHMAKING BUSINESS LOGIC
// ============================================================================

function formatMatchedResponse(room: Room, ticket: Ticket | null): Record<string, any> {
  const role = ticket?.role || 'guest';
  const isQuick = Boolean(room.isQuickMatch);

  const publicPlayers: PlayerAssignment[] = room.players.map((p) => {
    if (isQuick) {
      return {
        seatIndex: p.seatIndex,
        seatName: p.seatName,
        role: p.role,
        isHuman: true,
        ...(p.ticketId ? { ticketId: p.ticketId } : {}),
        playerId: p.playerId,
        playerName: p.playerName,
        peerId: p.peerId,
        avatarId: p.avatarId,
        image: p.image,
      };
    }
    return p;
  });

  const base: Record<string, any> = {
    status: 'matched',
    ticketId: ticket?.ticketId,
    roomId: room.roomId,
    roomCode: room.roomCode,
    gameMode: room.gameMode,
    isQuickMatch: isQuick,
    role,
    seatIndex: ticket?.seatIndex ?? 0,
    seatName: ticket?.seatName ?? '東',
    hostPeerId: room.hostPeerId,
    players: publicPlayers,
  };

  if (isQuick) {
    if (role === 'host' && room.seatNodes) {
      base.seatNodes = room.seatNodes;
    }
  } else {
    base.isBotFilled = room.isBotFilled;
  }

  return base;
}

async function createRoomForTickets(matchedTickets: Ticket[], store: MatchmakeStore): Promise<Room> {
  const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const firstTicket = matchedTickets[0];
  const isQuickMatch = firstTicket.roomCode === 'QUICK';
  const roomCode = isQuickMatch
    ? Math.random().toString(36).substring(2, 6).toUpperCase()
    : firstTicket.roomCode;
  const gameMode = firstTicket.gameMode;
  const hostPeerId = firstTicket.peerId;

  const players: PlayerAssignment[] = [];
  const seatNodes: SeatNodeConfig[] = [];
  const isBotFilled = matchedTickets.length < 4;
  const usedNames = new Set<string>();
  const usedAvatars = new Set<string>();

  if (isQuickMatch) {
    // Assign each real human ticket to its reserved seat (or any free seat)
    const takenSeats = new Set<number>();
    const seatByTicket = new Map<string, number>();

    for (const t of matchedTickets) {
      if (
        typeof t.preferredSeat === 'number' &&
        t.preferredSeat >= 0 &&
        t.preferredSeat < 4 &&
        !takenSeats.has(t.preferredSeat)
      ) {
        takenSeats.add(t.preferredSeat);
        seatByTicket.set(t.ticketId, t.preferredSeat);
      }
      if (t.playerName) usedNames.add(t.playerName.toLowerCase());
      if (t.avatarId) usedAvatars.add(t.avatarId);
    }

    for (const t of matchedTickets) {
      if (!seatByTicket.has(t.ticketId)) {
        const free = [0, 1, 2, 3].find((s) => !takenSeats.has(s)) ?? 0;
        takenSeats.add(free);
        seatByTicket.set(t.ticketId, free);
      }
    }

    for (let i = 0; i < matchedTickets.length; i++) {
      const t = matchedTickets[i];
      const isHost = i === 0;
      const seatIdx = seatByTicket.get(t.ticketId) ?? i;
      const avatarId = t.avatarId || pickUniqueAvatarId(usedAvatars);
      usedAvatars.add(avatarId);
      const pName = t.playerName || `プレイヤー ${seatIdx + 1}`;

      players.push({
        seatIndex: seatIdx,
        seatName: SEATS[seatIdx],
        role: isHost ? 'host' : 'guest',
        isHuman: true,
        ticketId: t.ticketId,
        playerId: t.playerId,
        playerName: pName,
        peerId: t.peerId,
        avatarId,
        image: avatarImageForId(avatarId),
      });

      seatNodes.push({
        seatIndex: seatIdx,
        mode: 'remote',
      });

      t.status = 'matched';
      t.roomId = roomId;
      t.seatIndex = seatIdx;
      t.seatName = SEATS[seatIdx];
      t.role = isHost ? 'host' : 'guest';
      await store.putTicket(t);
    }

    // Fill remaining open seats using the lobby's pre-generated virtual seats first so names/avatars match the lobby
    const existingVirtuals = (firstTicket.quickSeats || []).filter(
      (vs) => !takenSeats.has(vs.seatIndex)
    );
    const openSeatIndices = [0, 1, 2, 3].filter((s) => !takenSeats.has(s));

    for (const seatIdx of openSeatIndices) {
      const matchedVirtual =
        existingVirtuals.find((v) => v.seatIndex === seatIdx) || existingVirtuals.shift();

      if (matchedVirtual) {
        usedNames.add(matchedVirtual.playerName.toLowerCase());
        usedAvatars.add(matchedVirtual.avatarId);
        players.push({
          seatIndex: seatIdx,
          seatName: SEATS[seatIdx],
          role: 'guest',
          isHuman: true,
          playerId: matchedVirtual.playerId,
          playerName: matchedVirtual.playerName,
          peerId: matchedVirtual.peerId,
          avatarId: matchedVirtual.avatarId,
          image: avatarImageForId(matchedVirtual.avatarId),
        });
        seatNodes.push({
          seatIndex: seatIdx,
          mode: 'local',
          tier: matchedVirtual.tier,
          style: matchedVirtual.style,
          pace: matchedVirtual.pace,
        });
      } else {
        const persona = generateBotPersona(usedNames);
        const avatarId = pickUniqueAvatarId(usedAvatars);
        const ids = generateSyntheticIds();
        players.push({
          seatIndex: seatIdx,
          seatName: SEATS[seatIdx],
          role: 'guest',
          isHuman: true,
          playerId: ids.playerId,
          playerName: persona.name,
          peerId: ids.peerId,
          avatarId,
          image: avatarImageForId(avatarId),
        });
        seatNodes.push({
          seatIndex: seatIdx,
          mode: 'local',
          tier: persona.difficulty,
          style: persona.playStyle || 'balanced',
          pace: persona.delayMs ?? 720,
        });
      }
    }

    players.sort((a, b) => a.seatIndex - b.seatIndex);
    seatNodes.sort((a, b) => a.seatIndex - b.seatIndex);
  } else {
    for (let i = 0; i < matchedTickets.length; i++) {
      const t = matchedTickets[i];
      const isHost = i === 0;
      const pName = t.playerName || `プレイヤー ${i + 1}`;
      const avatarId = t.avatarId || pickUniqueAvatarId(usedAvatars);
      usedNames.add(pName.toLowerCase());
      usedAvatars.add(avatarId);
      players.push({
        seatIndex: i,
        seatName: SEATS[i],
        role: isHost ? 'host' : 'guest',
        isHuman: true,
        ticketId: t.ticketId,
        playerId: t.playerId,
        playerName: pName,
        peerId: t.peerId,
        avatarId,
        image: avatarImageForId(avatarId),
      });

      t.status = 'matched';
      t.roomId = roomId;
      t.seatIndex = i;
      t.seatName = SEATS[i];
      t.role = isHost ? 'host' : 'guest';
      await store.putTicket(t);
    }

    for (let i = matchedTickets.length; i < 4; i++) {
      const preset = getPrivateRoomBotPreset(i);
      players.push({
        seatIndex: i,
        seatName: SEATS[i],
        role: 'guest',
        isHuman: false,
        playerName: preset.name,
        image: preset.image,
        cpuProfile: {
          name: preset.name,
          shortName: preset.shortName,
          difficulty: preset.difficulty,
          levelLabel: preset.levelLabel,
          title: preset.title,
          playStyle: preset.playStyle,
          delayMs: preset.delayMs,
        },
      });
    }
  }

  const room: Room = {
    roomId,
    roomCode,
    gameMode,
    createdAt: Date.now(),
    hostPeerId,
    isQuickMatch,
    isBotFilled,
    players,
    ...(isQuickMatch ? { seatNodes } : {}),
  };

  await store.putRoom(room);
  return room;
}

function buildQuickRoomSlots(
  currentTicketId: string,
  waitingTickets: Ticket[],
  now = Date.now()
): RoomSlot[] {
  const seatMap = new Map<number, RoomSlot>();

  for (let i = 0; i < waitingTickets.length; i++) {
    const t = waitingTickets[i];
    const seatIdx =
      typeof t.preferredSeat === 'number' && !seatMap.has(t.preferredSeat)
        ? t.preferredSeat
        : [0, 1, 2, 3].find((s) => !seatMap.has(s)) ?? i;
    const avatarId = t.avatarId || 'ren';
    seatMap.set(seatIdx, {
      seatIndex: seatIdx,
      seatName: SEATS[seatIdx],
      type: 'human',
      playerName: t.playerName || `Player ${seatIdx + 1}`,
      avatarId,
      image: avatarImageForId(avatarId),
      isMe: t.ticketId === currentTicketId,
    });
  }

  const oldest = waitingTickets[0];
  const joinedVirtuals = (oldest?.quickSeats || []).filter((vs) => vs.joinedAt <= now);
  for (const vs of joinedVirtuals) {
    if (seatMap.size >= 4) break;
    const seatIdx = !seatMap.has(vs.seatIndex)
      ? vs.seatIndex
      : [0, 1, 2, 3].find((s) => !seatMap.has(s));
    if (seatIdx === undefined) break;
    seatMap.set(seatIdx, {
      seatIndex: seatIdx,
      seatName: SEATS[seatIdx],
      type: 'human',
      playerName: vs.playerName,
      avatarId: vs.avatarId,
      image: avatarImageForId(vs.avatarId),
      isMe: false,
    });
  }

  return [0, 1, 2, 3].map(
    (seatIdx) =>
      seatMap.get(seatIdx) || {
        seatIndex: seatIdx,
        seatName: SEATS[seatIdx],
        type: 'empty',
        playerName: '',
      }
  );
}

const PRIVATE_ROOM_BOT_PRESETS: Record<
  number,
  NonNullable<PlayerAssignment['cpuProfile']> & { name: string; image: string }
> = {
  1: {
    name: 'ちよ',
    shortName: 'ちよ',
    difficulty: 'beginner',
    levelLabel: '初級',
    title: '牌効率重視・全押し型',
    playStyle: 'aggressive',
    delayMs: 800,
    image: '/avatars/chiyo.png',
  },
  2: {
    name: 'さくら',
    shortName: 'さくら',
    difficulty: 'normal',
    levelLabel: '中級',
    title: '攻守バランス型',
    playStyle: 'balanced',
    delayMs: 800,
    image: '/avatars/sakura.png',
  },
  3: {
    name: 'じん',
    shortName: 'じん',
    difficulty: 'advanced',
    levelLabel: '上級',
    title: '鉄壁守備・的確な押し引き',
    playStyle: 'defensive',
    delayMs: 800,
    image: '/avatars/jin.png',
  },
};

function getPrivateRoomBotPreset(seatIndex: number) {
  return PRIVATE_ROOM_BOT_PRESETS[seatIndex] || PRIVATE_ROOM_BOT_PRESETS[1];
}

function countPrivateBotMask(mask: number, humanCount: number): number {
  let count = 0;
  for (let i = humanCount; i < 4; i++) {
    if ((mask & (1 << i)) !== 0) count++;
  }
  return count;
}

async function buildRoomSlots(
  roomCode: string,
  currentTicketId: string,
  waitingTickets: Ticket[],
  store: MatchmakeStore
): Promise<RoomSlot[]> {
  const slots: RoomSlot[] = [];
  const botMask = await store.getPrivateRoomBots(roomCode);
  const usedNames = new Set(waitingTickets.map((t) => (t.playerName || '').toLowerCase()));
  const usedAvatars = new Set(waitingTickets.map((t) => t.avatarId).filter(Boolean) as string[]);
  const roomSeed = roomCode.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  for (let i = 0; i < 4; i++) {
    const seatName = SEATS[i];
    if (i < waitingTickets.length) {
      const t = waitingTickets[i];
      const avatarId = t.avatarId || 'ren';
      slots.push({
        seatIndex: i,
        seatName,
        type: 'human',
        playerName: t.playerName || `プレイヤー ${i + 1}`,
        avatarId,
        image: avatarImageForId(avatarId),
        isHost: i === 0,
        isMe: t.ticketId === currentTicketId,
      });
    } else if ((botMask & (1 << i)) !== 0) {
      const preset = getPrivateRoomBotPreset(i);
      slots.push({
        seatIndex: i,
        seatName,
        type: 'bot',
        playerName: preset.name,
        image: preset.image,
        botDifficulty: preset.difficulty,
      });
    } else {
      slots.push({
        seatIndex: i,
        seatName,
        type: 'empty',
        playerName: '',
      });
    }
  }

  return slots;
}

async function tryMatchQueue(queueKey: string, store: MatchmakeStore): Promise<Room | null> {
  if (queueKey.startsWith('ROOM:')) {
    return null;
  }

  const waitingTickets = await store.getWaitingTicketsForQueue(queueKey);
  if (waitingTickets.length === 0) return null;

  if (waitingTickets.length >= 4) {
    return createRoomForTickets(waitingTickets.slice(0, 4), store);
  }

  const oldestTicket = waitingTickets[0];
  if (!Array.isArray(oldestTicket.quickSeats)) {
    const taken = new Set(
      waitingTickets
        .map((t) => t.preferredSeat)
        .filter((s): s is number => typeof s === 'number')
    );
    const openSeats = shuffledSeats().filter((s) => !taken.has(s));
    const usedNames = new Set(waitingTickets.map((t) => (t.playerName || '').toLowerCase()));
    const usedAvatars = new Set(waitingTickets.map((t) => t.avatarId).filter(Boolean) as string[]);
    oldestTicket.quickSeats = buildQuickLobbySeats(
      openSeats,
      usedNames,
      usedAvatars,
      Date.now(),
      waitingTickets.length === 1
    );
    await store.putTicket(oldestTicket);
  }

  const virtualJoined = countJoinedVirtualSeats(oldestTicket);
  if (waitingTickets.length + virtualJoined >= 4) {
    return createRoomForTickets(waitingTickets, store);
  }

  return null;
}

/**
 * Core business logic handler for matching requests.
 * Accepts an explicit MatchmakeStore (Durable Object storage, KV, or In-Memory).
 */
export async function handleMatchmake(
  payload: Record<string, any>,
  store: MatchmakeStore = defaultMemoryStore
): Promise<Record<string, any>> {
  const action = payload.action;

  // 1. JOIN MATCHMAKING QUEUE
  if (action === 'join') {
    const playerId = String(
      payload.playerId || `p_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`
    );
    const playerName = String(payload.playerName || 'プレイヤー').trim() || 'プレイヤー';
    const requestedAvatarId =
      typeof payload.avatarId === 'string' && CHARACTER_AVATAR_IDS.includes(payload.avatarId as any)
        ? payload.avatarId
        : undefined;
    const requestedMode: 'tonpuu' | 'hanchan' = payload.gameMode === 'tonpuu' ? 'tonpuu' : 'hanchan';
    const rawRoomCode = payload.roomCode ? String(payload.roomCode).trim().toUpperCase() : 'QUICK';
    const peerId = String(payload.peerId || '').trim();

    if (!peerId) {
      return { status: 'error', message: 'peerId is required for WebRTC connection' };
    }

    // Cancel previous waiting ticket for this playerId
    const prevTicketId = await store.getPlayerActiveTicketId(playerId);
    if (prevTicketId) {
      const prevTicket = await store.getTicket(prevTicketId);
      if (prevTicket && prevTicket.status === 'waiting') {
        prevTicket.status = 'canceled';
        await store.putTicket(prevTicket);
      }
    }

    const isPrivate = rawRoomCode !== 'QUICK';
    let effectiveGameMode: 'tonpuu' | 'hanchan' = requestedMode;
    const queueKey = getQueueKey(rawRoomCode, effectiveGameMode);
    const existingWaiting = await store.getWaitingTicketsForQueue(queueKey);

    if (isPrivate && existingWaiting.length > 0) {
      effectiveGameMode = existingWaiting[0].gameMode;
    }

    const now = Date.now();
    const ticketId = encodeTicketId(queueKey);
    let preferredSeat: number | undefined;
    let quickSeats: QuickLobbyVirtualSeat[] | undefined;
    const myAvatarId = requestedAvatarId || pickUniqueAvatarId(new Set());

    if (!isPrivate) {
      if (existingWaiting.length === 0) {
        // First real player in this Quick Match queue: assign randomized seat wind & organic lobby
        const seatOrder = shuffledSeats();
        preferredSeat = seatOrder[0];
        const usedNames = new Set<string>([playerName.toLowerCase()]);
        const usedAvatars = new Set<string>([myAvatarId]);
        quickSeats = buildQuickLobbySeats(seatOrder.slice(1), usedNames, usedAvatars, now, true);
      } else {
        // Another human joined the active Quick Match queue: claim an open seat from oldest ticket
        const oldest = existingWaiting[0];
        const usedSeats = new Set<number>(
          existingWaiting
            .map((t) => t.preferredSeat)
            .filter((s): s is number => typeof s === 'number')
        );
        if (Array.isArray(oldest.quickSeats)) {
          // Prefer reclaiming an unjoined virtual seat so players already shown in UI don't disappear
          const unjoinedIdx = [...oldest.quickSeats]
            .reverse()
            .findIndex((vs) => vs.joinedAt > now && !usedSeats.has(vs.seatIndex));
          if (unjoinedIdx !== -1) {
            const actualIdx = oldest.quickSeats.length - 1 - unjoinedIdx;
            const [claimed] = oldest.quickSeats.splice(actualIdx, 1);
            preferredSeat = claimed.seatIndex;
            await store.putTicket(oldest);
          } else {
            const joinedVirtualSeats = new Set(
              oldest.quickSeats.filter((vs) => vs.joinedAt <= now).map((vs) => vs.seatIndex)
            );
            const freeSeat = [0, 1, 2, 3].find(
              (s) => !usedSeats.has(s) && !joinedVirtualSeats.has(s)
            );
            preferredSeat =
              freeSeat ?? [0, 1, 2, 3].find((s) => !usedSeats.has(s)) ?? existingWaiting.length % 4;
          }
        } else {
          preferredSeat = [0, 1, 2, 3].find((s) => !usedSeats.has(s)) ?? existingWaiting.length % 4;
        }
      }
    }

    const ticket: Ticket = {
      ticketId,
      playerId,
      playerName,
      avatarId: myAvatarId,
      gameMode: effectiveGameMode,
      roomCode: rawRoomCode,
      peerId,
      createdAt: now,
      status: 'waiting',
      ...(preferredSeat !== undefined ? { preferredSeat } : {}),
      ...(quickSeats ? { quickSeats } : {}),
    };

    await store.putTicket(ticket);
    await store.addTicketToQueue(queueKey, ticket);
    await store.setPlayerActiveTicketId(playerId, ticketId);

    if (isPrivate) {
      const waitingTickets = await store.getWaitingTicketsForQueue(queueKey);
      const isHost = waitingTickets[0]?.ticketId === ticketId;
      const botMask = await store.getPrivateRoomBots(rawRoomCode);
      const numBots = countPrivateBotMask(botMask, waitingTickets.length);
      const roomSlots = await buildRoomSlots(rawRoomCode, ticketId, waitingTickets, store);

      return {
        status: 'queued',
        ticketId,
        roomCode: rawRoomCode,
        gameMode: effectiveGameMode,
        queuedSeconds: 0,
        playerCount: Math.min(4, waitingTickets.length + numBots),
        maxPlayers: 4,
        isHost,
        roomSlots,
      };
    }

    // Quick match
    const matchedRoom = await tryMatchQueue(queueKey, store);
    if (matchedRoom) {
      const updatedTicket = await store.getTicket(ticketId);
      return formatMatchedResponse(matchedRoom, updatedTicket || ticket);
    }

    const waitingQuick = await store.getWaitingTicketsForQueue(queueKey);
    const quickSlots = buildQuickRoomSlots(ticketId, waitingQuick, now);
    const activeCount = quickSlots.filter((s) => s.type !== 'empty').length;
    return {
      status: 'queued',
      ticketId,
      roomCode: rawRoomCode,
      gameMode: effectiveGameMode,
      isQuickMatch: true,
      queuedSeconds: 0,
      playerCount: activeCount,
      maxPlayers: 4,
      roomSlots: quickSlots,
    };
  }

  // 2. POLL TICKET STATUS
  if (action === 'poll') {
    const ticketId = String(payload.ticketId || '');
    const ticket = await store.getTicket(ticketId);

    if (!ticket) {
      return { status: 'canceled', message: 'Ticket not found or expired' };
    }

    if (ticket.status === 'matched' && ticket.roomId) {
      const room = await store.getRoom(ticket.roomId);
      if (room) {
        return formatMatchedResponse(room, ticket);
      }
    }

    if (ticket.status === 'canceled') {
      return { status: 'canceled', ticketId };
    }

    const queueKey = getQueueKey(ticket.roomCode, ticket.gameMode);
    const isPrivate = Boolean(ticket.roomCode && ticket.roomCode !== 'QUICK');

    if (!isPrivate) {
      const matchedRoom = await tryMatchQueue(queueKey, store);
      if (matchedRoom) {
        const updatedTicket = await store.getTicket(ticketId);
        return formatMatchedResponse(matchedRoom, updatedTicket || ticket);
      }
    }

    const now = Date.now();
    const waitingTickets = await store.getWaitingTicketsForQueue(queueKey);
    const queuedSeconds = Math.floor((now - ticket.createdAt) / 1000);

    if (isPrivate) {
      const botMask = await store.getPrivateRoomBots(ticket.roomCode);
      const numBots = countPrivateBotMask(botMask, waitingTickets.length);
      const isHost = waitingTickets[0]?.ticketId === ticketId;
      const roomSlots = await buildRoomSlots(ticket.roomCode, ticketId, waitingTickets, store);

      return {
        status: 'queued',
        ticketId,
        roomCode: ticket.roomCode,
        gameMode: ticket.gameMode,
        queuedSeconds,
        playerCount: Math.min(4, waitingTickets.length + numBots),
        maxPlayers: 4,
        isHost,
        roomSlots,
      };
    }

    const quickSlots = buildQuickRoomSlots(ticketId, waitingTickets, now);
    const activeCount = quickSlots.filter((s) => s.type !== 'empty').length;
    return {
      status: 'queued',
      ticketId,
      roomCode: ticket.roomCode,
      gameMode: ticket.gameMode,
      isQuickMatch: true,
      queuedSeconds,
      playerCount: activeCount,
      maxPlayers: 4,
      roomSlots: quickSlots,
    };
  }

  // 3. CANCEL MATCHMAKING TICKET
  if (action === 'cancel') {
    const ticketId = String(payload.ticketId || '');
    const ticket = await store.getTicket(ticketId);
    if (ticket) {
      ticket.status = 'canceled';
      await store.putTicket(ticket);
      await store.setPlayerActiveTicketId(ticket.playerId, null);

      const queueKey = getQueueKey(ticket.roomCode, ticket.gameMode);
      const remaining = await store.getWaitingTicketsForQueue(queueKey);
      if (ticket.roomCode && ticket.roomCode !== 'QUICK') {
        if (remaining.length === 0) {
          await store.deletePrivateRoomBots(ticket.roomCode);
        }
      } else if (remaining.length > 0 && Array.isArray(ticket.quickSeats)) {
        // Hand off virtual lobby seats to the new oldest waiting ticket so queue state stays consistent
        const nextOldest = remaining[0];
        if (!Array.isArray(nextOldest.quickSeats)) {
          const usedSeats = new Set(
            remaining
              .map((t) => t.preferredSeat)
              .filter((s): s is number => typeof s === 'number')
          );
          const freeSeats = shuffledSeats().filter((s) => !usedSeats.has(s));
          const usedNames = new Set(remaining.map((t) => (t.playerName || '').toLowerCase()));
          const usedAvatars = new Set(remaining.map((t) => t.avatarId).filter(Boolean) as string[]);
          const carried = ticket.quickSeats.filter((vs) => !usedSeats.has(vs.seatIndex));
          while (carried.length < freeSeats.length) {
            const seatIdx = freeSeats[carried.length];
            const persona = generateBotPersona(usedNames);
            const avatarId = pickUniqueAvatarId(usedAvatars);
            const ids = generateSyntheticIds();
            carried.push({
              seatIndex: seatIdx,
              playerId: ids.playerId,
              peerId: ids.peerId,
              playerName: persona.name,
              avatarId,
              joinedAt: Date.now() + 1500 + carried.length * 1800,
              tier: persona.difficulty,
              style: persona.playStyle || 'balanced',
              pace: persona.delayMs ?? 720,
            });
          }
          nextOldest.quickSeats = carried.slice(0, freeSeats.length);
          await store.putTicket(nextOldest);
        }
      }
    }
    return { status: 'canceled', ticketId };
  }

  // 4. ADD BOT TO PRIVATE ROOM (HOST ONLY)
  if (action === 'add_bot') {
    const ticketId = String(payload.ticketId || '');
    const ticket = await store.getTicket(ticketId);
    if (!ticket || ticket.status !== 'waiting') {
      return { status: 'error', message: 'Ticket not found or not waiting' };
    }

    const roomCode = ticket.roomCode;
    if (!roomCode || roomCode === 'QUICK') {
      return { status: 'error', message: 'Bot controls are only available in private rooms' };
    }

    const queueKey = getQueueKey(roomCode, ticket.gameMode);
    const waiting = await store.getWaitingTicketsForQueue(queueKey);

    if (waiting[0]?.ticketId !== ticketId) {
      return { status: 'error', message: 'Only the room host can add bots' };
    }

    let botMask = await store.getPrivateRoomBots(roomCode);
    const requestedSeat =
      typeof payload.seatIndex === 'number' && Number.isInteger(payload.seatIndex)
        ? payload.seatIndex
        : undefined;

    let targetSeat = -1;
    if (requestedSeat !== undefined && requestedSeat >= waiting.length && requestedSeat < 4) {
      targetSeat = requestedSeat;
    } else {
      for (let i = waiting.length; i < 4; i++) {
        if ((botMask & (1 << i)) === 0) {
          targetSeat = i;
          break;
        }
      }
    }

    if (targetSeat >= waiting.length && targetSeat < 4 && (botMask & (1 << targetSeat)) === 0) {
      botMask |= 1 << targetSeat;
      await store.setPrivateRoomBots(roomCode, botMask);
    }

    const numBots = countPrivateBotMask(botMask, waiting.length);
    const roomSlots = await buildRoomSlots(roomCode, ticketId, waiting, store);
    return {
      status: 'queued',
      ticketId,
      roomCode,
      gameMode: ticket.gameMode,
      isHost: true,
      roomSlots,
      playerCount: Math.min(4, waiting.length + numBots),
      maxPlayers: 4,
    };
  }

  // 5. REMOVE BOT FROM PRIVATE ROOM (HOST ONLY)
  if (action === 'remove_bot') {
    const ticketId = String(payload.ticketId || '');
    const ticket = await store.getTicket(ticketId);
    if (!ticket || ticket.status !== 'waiting') {
      return { status: 'error', message: 'Ticket not found or not waiting' };
    }

    const roomCode = ticket.roomCode;
    if (!roomCode || roomCode === 'QUICK') {
      return { status: 'error', message: 'Bot controls are only available in private rooms' };
    }

    const queueKey = getQueueKey(roomCode, ticket.gameMode);
    const waiting = await store.getWaitingTicketsForQueue(queueKey);

    if (waiting[0]?.ticketId !== ticketId) {
      return { status: 'error', message: 'Only the room host can remove bots' };
    }

    let botMask = await store.getPrivateRoomBots(roomCode);
    const requestedSeat =
      typeof payload.seatIndex === 'number' && Number.isInteger(payload.seatIndex)
        ? payload.seatIndex
        : undefined;

    let targetSeat = -1;
    if (requestedSeat !== undefined && requestedSeat >= 0 && requestedSeat < 4) {
      targetSeat = requestedSeat;
    } else {
      for (let i = 3; i >= waiting.length; i--) {
        if ((botMask & (1 << i)) !== 0) {
          targetSeat = i;
          break;
        }
      }
    }

    if (targetSeat >= 0 && targetSeat < 4 && (botMask & (1 << targetSeat)) !== 0) {
      botMask &= ~(1 << targetSeat);
      await store.setPrivateRoomBots(roomCode, botMask);
    }

    const numBots = countPrivateBotMask(botMask, waiting.length);
    const roomSlots = await buildRoomSlots(roomCode, ticketId, waiting, store);
    return {
      status: 'queued',
      ticketId,
      roomCode,
      gameMode: ticket.gameMode,
      isHost: true,
      roomSlots,
      playerCount: Math.min(4, waiting.length + numBots),
      maxPlayers: 4,
    };
  }

  // 6. START GAME (MANUAL START BY HOST FOR PRIVATE ROOM)
  if (action === 'start_game' || action === 'start_bots') {
    const ticketId = String(payload.ticketId || '');
    const ticket = await store.getTicket(ticketId);
    if (ticket && ticket.status === 'waiting') {
      const queueKey = getQueueKey(ticket.roomCode, ticket.gameMode);
      const waiting = await store.getWaitingTicketsForQueue(queueKey);

      if (waiting.length > 0) {
        const isPrivate = ticket.roomCode && ticket.roomCode !== 'QUICK';
        if (isPrivate && waiting[0].ticketId !== ticketId) {
          return { status: 'error', message: 'Only the room host can start the match' };
        }
        const room = await createRoomForTickets(waiting, store);
        if (isPrivate) {
          await store.deletePrivateRoomBots(ticket.roomCode);
        }
        const updatedTicket = await store.getTicket(ticketId);
        return formatMatchedResponse(room, updatedTicket || ticket);
      }
    }
    return { status: 'error', message: 'Unable to start game' };
  }

  return { status: 'error', message: `Unknown action: ${action}` };
}

// ============================================================================
// CLOUDFLARE PAGES FUNCTION ENTRYPOINTS
// ============================================================================

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

async function dispatchMatchmakeRequest(
  payload: Record<string, any>,
  env?: MatchmakeEnv
): Promise<Record<string, any>> {
  // 1. Strongly consistent Durable Object backend (when bound)
  if (env?.MATCHMAKER_DO) {
    const shardKey = resolveShardKey(payload);
    const id = env.MATCHMAKER_DO.idFromName(shardKey);
    const stub = env.MATCHMAKER_DO.get(id);
    const resp = await stub.fetch('https://matchmaker.internal/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await resp.json()) as Record<string, any>;
  }

  // 2. Cloudflare KV backend (when bound in Pages)
  if (env?.MATCHMAKE_KV) {
    const kvStore = new KvMatchmakeStore(env.MATCHMAKE_KV);
    return handleMatchmake(payload, kvStore);
  }

  // 3. In-memory fallback (local astro dev / tests)
  return handleMatchmake(payload, defaultMemoryStore);
}

export async function onRequestPost(context: {
  request: Request;
  env?: MatchmakeEnv;
}): Promise<Response> {
  try {
    const body = await context.request.json().catch(() => ({}));
    const result = await dispatchMatchmakeRequest(body, context.env);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ status: 'error', message: err?.message || 'Server error' }),
      {
        status: 500,
        headers: CORS_HEADERS,
      }
    );
  }
}

export async function onRequestGet(context: {
  request: Request;
  env?: MatchmakeEnv;
}): Promise<Response> {
  try {
    const url = new URL(context.request.url);
    const params: Record<string, string> = {};
    url.searchParams.forEach((val, key) => {
      params[key] = val;
    });
    const result = await dispatchMatchmakeRequest(params, context.env);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ status: 'error', message: err?.message || 'Server error' }),
      {
        status: 500,
        headers: CORS_HEADERS,
      }
    );
  }
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}
