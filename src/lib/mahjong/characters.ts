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
    id: 'akari',
    name: { ja: 'あかり', en: 'Akari' },
    title: { ja: '元気な雀士', en: 'Cheerful Player' },
    description: { ja: '初心者にも親しみやすいバランス型の打ち筋。', en: 'Friendly and well-balanced playstyle.' },
    avatar: '/characters/akari/idle.webp',
    playStyle: 'balanced',
  },
  {
    id: 'kenji',
    name: { ja: 'けんじ', en: 'Kenji' },
    title: { ja: '猛攻のリーチファイター', en: 'Aggressive Riichi Striker' },
    description: { ja: '好配牌から一気にリーチを仕掛ける攻撃型。', en: 'Prefers fast Riichi and strong offensive hands.' },
    avatar: '/characters/kenji/idle.webp',
    playStyle: 'aggressive',
  },
  {
    id: 'sakura',
    name: { ja: 'さくら', en: 'Sakura' },
    title: { ja: '静寂のダマテン使い', en: 'Silent Dama Master' },
    description: { ja: '守備力が高く、ダマテンで確実にアガリを狙う。', en: 'Exceptional defense, favors silent tenpai.' },
    avatar: '/characters/sakura/idle.webp',
    playStyle: 'defensive',
  },
  {
    id: 'taro',
    name: { ja: '太郎', en: 'Taro' },
    title: { ja: '歴戦の熟練雀士', en: 'Veteran Master' },
    description: { ja: '長年の勘で危険牌を察知し、堅実な手を組む。', en: 'Decades of experience sensing dangers and building solid hands.' },
    avatar: '/characters/taro/idle.webp',
    playStyle: 'defensive',
  },
  {
    id: 'yui',
    name: { ja: 'ゆい', en: 'Yui' },
    title: { ja: '早アガリのスピードスター', en: 'Speedster' },
    description: { ja: '鳴きを駆使して最速のアガリを目指すスピード派。', en: 'Utilizes calls (chi/pon) for lightning-fast wins.' },
    avatar: '/characters/yui/idle.webp',
    playStyle: 'speed',
  },
  {
    id: 'ryu',
    name: { ja: 'リュウ', en: 'Ryu' },
    title: { ja: '一撃必殺の勝負師', en: 'High Roller' },
    description: { ja: '満貫・跳満を狙う一撃重視の大物手ファイター。', en: 'Aims for mangan and haneman with powerful hands.' },
    avatar: '/characters/ryu/idle.webp',
    playStyle: 'aggressive',
  },
  {
    id: 'mei',
    name: { ja: 'めい', en: 'Mei' },
    title: { ja: '慎重な分析者', en: 'Cautious Analyst' },
    description: { ja: '他家の手出し・ツモ切りを冷静に観察する。', en: 'Observant and careful, avoids dangerous discards.' },
    avatar: '/characters/mei/idle.webp',
    playStyle: 'defensive',
  },
  {
    id: 'goro',
    name: { ja: '五郎', en: 'Goro' },
    title: { ja: '豪腕の役満ハンター', en: 'Yakuman Hunter' },
    description: { ja: '力強いツモで夢の役満を目指す豪快な打ち筋。', en: 'Always dreams big and goes for grand yakuman.' },
    avatar: '/characters/goro/idle.webp',
    playStyle: 'aggressive',
  },
  {
    id: 'hana',
    name: { ja: 'はな', en: 'Hana' },
    title: { ja: '華麗なる戦術家', en: 'Graceful Tactician' },
    description: { ja: '状況に応じた柔軟な牌効率と押し引きの達人。', en: 'Master of tile efficiency and adaptable push/fold judgments.' },
    avatar: '/characters/hana/idle.webp',
    playStyle: 'balanced',
  },
  {
    id: 'rin',
    name: { ja: 'りん', en: 'Rin' },
    title: { ja: '冷静沈着な勝負師', en: 'Coolheaded Strategist' },
    description: { ja: '決して感情に流されず、確率通りに最善手を打つ。', en: 'Calculates pure probabilities with unflinching focus.' },
    avatar: '/characters/rin/idle.webp',
    playStyle: 'balanced',
  },
  {
    id: 'osamu',
    name: { ja: '修', en: 'Osamu' },
    title: { ja: 'データ派インテリ', en: 'Data Scholar' },
    description: { ja: '牌譜統計と確率計算で勝率を極限まで高める。', en: 'Studies the numbers to maximize win expectations.' },
    avatar: '/characters/osamu/idle.webp',
    playStyle: 'defensive',
  },
  {
    id: 'taku',
    name: { ja: 'たく', en: 'Taku' },
    title: { ja: '直感の天才', en: 'Intuitive Genius' },
    description: { ja: '型にとらわれない柔軟な直感でツモを引き寄せる。', en: 'Unorthodox and intuitive, finds unlikely paths to victory.' },
    avatar: '/characters/taku/idle.webp',
    playStyle: 'speed',
  },
  {
    id: 'tsubaki',
    name: { ja: '椿', en: 'Tsubaki' },
    title: { ja: 'カウンターの名手', en: 'Counter Striker' },
    description: { ja: '相手の隙を見逃さず、強烈な出アガリで仕留める。', en: 'Waits patiently for an opponent slip-up to strike with Ron.' },
    avatar: '/characters/tsubaki/idle.webp',
    playStyle: 'defensive',
  },
  {
    id: 'shizuka',
    name: { ja: '静香', en: 'Shizuka' },
    title: { ja: '鉄壁の守護神', en: 'Ironclad Sentinel' },
    description: { ja: '放銃率が極めて低く、堅固な守備から反撃へ繋げる。', en: 'Remarkably low deal-in rate, turning defense into counterattacks.' },
    avatar: '/characters/shizuka/idle.webp',
    playStyle: 'defensive',
  },
  {
    id: 'reika',
    name: { ja: '麗華', en: 'Reika' },
    title: { ja: '高貴なる流れの主', en: 'Noble Maestro' },
    description: { ja: '優雅かつ的確に美しく高い手を仕上げる。', en: 'Builds beautiful, high-scoring combinations with elegance.' },
    avatar: '/characters/reika/idle.webp',
    playStyle: 'balanced',
  },
  {
    id: 'ponta',
    name: { ja: 'ポン太', en: 'Ponta' },
    title: { ja: '愛されマスコット', en: 'Beloved Mascot' },
    description: { ja: 'ポンが大好きな元気いっぱいのマスコット。', en: 'Loves calling "Pon!" and having fun around the table.' },
    avatar: '/characters/ponta/idle.webp',
    playStyle: 'speed',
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

