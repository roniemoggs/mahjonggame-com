export interface MahjongCharacter {
  id: string;
  name: {
    ja: string;
    en: string;
  };
  title: {
    ja: string;
    en: string;
  };
  description: {
    ja: string;
    en: string;
  };
  avatar: string; // Path to idle image
  playStyle: 'balanced' | 'aggressive' | 'defensive' | 'speed';
}

export const CHARACTERS: MahjongCharacter[] = [
  {
    id: 'ren',
    name: { ja: '蓮', en: 'Ren' },
    title: { ja: '涼風の若き天才', en: 'Zephyr Prodigy' },
    description: {
      ja: '静寂の中に鋭い風を孕む若き雀士。無理のない自然な牌さばきで勝利を手繰り寄せる。',
      en: 'A composed young prodigy who reads the flow of the game like a shifting zephyr.',
    },
    avatar: '/characters/ren/idle.webp',
    playStyle: 'balanced',
  },
  {
    id: 'aoi',
    name: { ja: '葵', en: 'Aoi' },
    title: { ja: '紅蓮のリーチクイーン', en: 'Crimson Riichi Queen' },
    description: {
      ja: '好配牌を見逃さず、迷わず即リーチを叩き込む情熱派ファイター。',
      en: 'Fiery and proactive, never hesitates to slam down an instant Riichi.',
    },
    avatar: '/characters/aoi/idle.webp',
    playStyle: 'aggressive',
  },
  {
    id: 'kazuma',
    name: { ja: '一馬', en: 'Kazuma' },
    title: { ja: '孤高の漆黒狼', en: 'Lone Shadow Wolf' },
    description: {
      ja: '裏路地の対局で鍛え抜かれた勝負勘。圧倒的なオーラで相手を威圧する。',
      en: 'Hardened in high-stakes underground games, possesses an intimidating offensive aura.',
    },
    avatar: '/characters/kazuma/idle.webp',
    playStyle: 'aggressive',
  },
  {
    id: 'kohaku',
    name: { ja: '琥珀', en: 'Kohaku' },
    title: { ja: '清澄なる神算巫女', en: 'Sacred Shrine Oracle' },
    description: {
      ja: '危険牌を直感的に察知し、鉄壁の守備から優雅に反撃へと転じる。',
      en: 'Senses danger tiles with spiritual intuition, guarding her hand with flawless composure.',
    },
    avatar: '/characters/kohaku/idle.webp',
    playStyle: 'defensive',
  },
  {
    id: 'haruto',
    name: { ja: '陽翔', en: 'Haruto' },
    title: { ja: '疾風のデリバリーエース', en: 'Supersonic Courier' },
    description: {
      ja: '鳴き技を自在に操り、相手の親番を最速で流すスピードスター。',
      en: 'A lightning-fast courier who uses swift calls to extinguish opponent dealer streaks.',
    },
    avatar: '/characters/haruto/idle.webp',
    playStyle: 'speed',
  },
  {
    id: 'chitose',
    name: { ja: '千歳', en: 'Chitose' },
    title: { ja: '幽玄の老名門家長', en: 'Grand Matriarch' },
    description: {
      ja: '茶道で培った不動の精神。静寂のダマテンで相手の失着を確実に討つ。',
      en: 'An aristocratic tea master who views mahjong as an art of patience and deadly silence.',
    },
    avatar: '/characters/chitose/idle.webp',
    playStyle: 'defensive',
  },
  {
    id: 'shin',
    name: { ja: '真', en: 'Shin' },
    title: { ja: '剛腕のガレージマスター', en: 'Ironclad Mechanic' },
    description: {
      ja: '小さなアガリには目もくれず、豪快な跳満・倍満・役満を一撃で狙う。',
      en: 'A hearty motorcycle mechanic who builds monstrous high-scoring hands with raw power.',
    },
    avatar: '/characters/shin/idle.webp',
    playStyle: 'aggressive',
  },
  {
    id: 'mirei',
    name: { ja: '美玲', en: 'Mirei' },
    title: { ja: '電脳の暗号解読者', en: 'Cyber Netrunner' },
    description: {
      ja: '牌の山と捨て牌の確率を瞬時に計算し、最短ルートでテンパイへ到達する。',
      en: 'A nocturnal cybersecurity ace who cracks tile distribution algorithms in real time.',
    },
    avatar: '/characters/mirei/idle.webp',
    playStyle: 'speed',
  },
  {
    id: 'genzo',
    name: { ja: '源蔵', en: 'Genzo' },
    title: { ja: '五十年の手彫り職人', en: 'Master Tile Artisan' },
    description: {
      ja: '盲牌だけで牌の魂を感じ取る熟練工。王道の役作りで深みのある麻雀を打つ。',
      en: 'A master craftsman who can read tiles by touch alone, playing traditional high-yaku hands.',
    },
    avatar: '/characters/genzo/idle.webp',
    playStyle: 'balanced',
  },
  {
    id: 'yukino',
    name: { ja: '雪乃', en: 'Yukino' },
    title: { ja: '白銀の氷雪棋士', en: 'Frost Strategist' },
    description: {
      ja: '感情を完全に排した氷の論理。放銃率が驚異的に低く、決して隙を見せない。',
      en: 'A chess grandmaster with icy precision, boasting near-zero deal-in rates and razor logic.',
    },
    avatar: '/characters/yukino/idle.webp',
    playStyle: 'defensive',
  },
  {
    id: 'raiden',
    name: { ja: '雷電', en: 'Raiden' },
    title: { ja: '紫電一閃の勝負師', en: 'Lightning Gambler' },
    description: {
      ja: '窮地に追い込まれるほど冴え渡るツモ。奇跡の大逆転劇を巻き起こす。',
      en: 'A flamboyant high-roller whose luck surges under crisis, pulling miracle comebacks out of thin air.',
    },
    avatar: '/characters/raiden/idle.webp',
    playStyle: 'aggressive',
  },
  {
    id: 'nanami',
    name: { ja: '七海', en: 'Nanami' },
    title: { ja: '潮風の航海士', en: 'Ocean Navigator' },
    description: {
      ja: '海の波のように柔軟な受けと攻め。どんな悪配牌からも活路を見出す。',
      en: 'A cheerful harbor pilot who charts a steady course through treacherous tile winds.',
    },
    avatar: '/characters/nanami/idle.webp',
    playStyle: 'balanced',
  },
];

export function getCharacter(id?: string): MahjongCharacter {
  if (!id) return CHARACTERS[0];
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

export function getRandomOpponents(playerCharId: string, count = 3): MahjongCharacter[] {
  const pool = CHARACTERS.filter((c) => c.id !== playerCharId);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}
