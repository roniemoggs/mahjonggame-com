import React, { useState, useEffect } from 'react';
import { MahjongTile } from '../mahjong/MahjongTile';
import {
  BookOpen,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  Sparkles,
  Trophy,
  ArrowRight,
  Hash,
  HelpCircle,
  Play,
  RotateCcw
} from 'lucide-react';

export interface BeginnerGuideProps {
  lang?: 'ja' | 'en';
  isModal?: boolean;
  onClose?: () => void;
  onPlayGame?: () => void;
}

interface StepData {
  id: number;
  badge: { en: string; ja: string };
  title: { en: string; ja: string };
  summary: { en: string; ja: string };
  icon: string;
}

const STEPS: StepData[] = [
  {
    id: 1,
    badge: { en: 'Step 1 of 7', ja: 'ステップ 1 / 7' },
    title: { en: 'The Ultimate Goal: 4 Sets + 1 Pair', ja: '基本のゴール：4面子＋1雀頭（14枚）' },
    summary: { en: '14 tiles form a complete winning hand', ja: '手牌13枚＋和了牌1枚＝計14枚で完成' },
    icon: '🎯',
  },
  {
    id: 2,
    badge: { en: 'Step 2 of 7', ja: 'ステップ 2 / 7' },
    title: { en: 'Know Your Tiles: 3 Suits & Honors', ja: '牌の種類：数牌3種と字牌' },
    summary: { en: '34 distinct tile types: 1-9 suits and honors', ja: '萬子・筒子・索子（各1〜9）と字牌（風・三元牌）' },
    icon: '🀄',
  },
  {
    id: 3,
    badge: { en: 'Step 3 of 7', ja: 'ステップ 3 / 7' },
    title: { en: 'Making Sets: Sequences vs Triplets', ja: '面子の作り方：順子（シュンツ）と刻子（コーツ）' },
    summary: { en: 'Sequences are 3 in a row; Triplets are 3 of a kind', ja: '3枚続きの階段（順子）か、同じ牌3枚（刻子）' },
    icon: '🧩',
  },
  {
    id: 4,
    badge: { en: 'Step 4 of 7', ja: 'ステップ 4 / 7' },
    title: { en: 'The Golden Rule: No Yaku = Cannot Win!', ja: '最重要ルール：役（ヤク）がないと上がれない！' },
    summary: { en: 'Never steal tiles early! Keep your hand closed', ja: 'むやみに鳴かない（チー・ポンしない）のが鉄則！' },
    icon: '⚠️',
  },
  {
    id: 5,
    badge: { en: 'Step 5 of 7', ja: 'ステップ 5 / 7' },
    title: { en: 'Your First 3 Winning Hands (Yaku)', ja: '初心者がまず覚えるべき「3大役」' },
    summary: { en: 'Riichi, Tanyao (All Simples), and Dragon Triplets', ja: 'リーチ・タンヤオ・役牌（三元牌）だけで勝てる！' },
    icon: '🏆',
  },
  {
    id: 6,
    badge: { en: 'Step 6 of 7', ja: 'ステップ 6 / 7' },
    title: { en: 'Winning the Game: Tsumo vs Ron', ja: 'アガリの宣言：ツモ（自摸）とロン（栄和）' },
    summary: { en: 'Self-draw vs taking from another player discard', ja: '自分で引くツモ、他人の捨て牌でアガるロン' },
    icon: '⚡',
  },
  {
    id: 7,
    badge: { en: 'Step 7 of 7', ja: 'ステップ 7 / 7' },
    title: { en: 'Day 1 Pro Habits & Practice Table', ja: '脱初心者の4大習慣＆対戦スタート' },
    summary: { en: 'Turn on Indices, discard isolated tiles, play AI', ja: '数字表示ON・孤立字牌から捨てる・初心者AI対戦' },
    icon: '💡',
  },
];

export const BeginnerGuide: React.FC<BeginnerGuideProps> = ({
  lang = 'en',
  isModal = false,
  onClose,
  onPlayGame,
}) => {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const isEn = lang === 'en';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && currentStep < 7) {
        setCurrentStep((prev) => prev + 1);
      } else if (e.key === 'ArrowLeft' && currentStep > 1) {
        setCurrentStep((prev) => prev - 1);
      } else if (e.key === 'Escape' && isModal && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentStep, isModal, onClose]);

  const progressPercent = Math.round((currentStep / 7) * 100);

  return (
    <div className={`w-full max-w-4xl mx-auto ${isModal ? 'p-2 sm:p-4' : 'space-y-8'}`}>
      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950/40 to-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? 'Riichi Mahjong Zero-to-One Primer' : '麻雀初心者ファーストステップ'}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
              <span>{isEn ? 'Learn Riichi Mahjong in 7 Easy Steps' : '超初心者のための麻雀入門 7ステップ'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              {isEn
                ? 'No confusing jargon, no walls of text. Just the essential visual concepts you need to play today.'
                : '難しい用語や膨大なルールは後回し！今日すぐに打ってアガれる基本だけを凝縮。'}
            </p>
          </div>

          {/* Quick jump to game */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={isEn ? '/en/#game' : '/#game'}
              onClick={onPlayGame}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-900/30 transition-transform active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isEn ? 'Practice vs Novice AI' : '初心者AIと対戦する'}</span>
            </a>
          </div>
        </div>

        {/* Progress Bar & Step Numbers */}
        <div className="mt-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span className="text-emerald-400">
              {isEn ? `Step ${currentStep} of 7` : `ステップ ${currentStep} / 7`}
            </span>
            <span className="font-mono text-[11px] text-slate-400">{progressPercent}% {isEn ? 'Complete' : '完了'}</span>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Step Pill Buttons */}
          <div className="grid grid-cols-7 gap-1 pt-2">
            {STEPS.map((s) => {
              const isActive = s.id === currentStep;
              const isPast = s.id < currentStep;
              return (
                <button
                  key={s.id}
                  onClick={() => setCurrentStep(s.id)}
                  className={`py-2 px-1 rounded-xl text-center transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-emerald-600 text-white border-emerald-400 shadow-md font-bold'
                      : isPast
                      ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30 hover:bg-emerald-900/40'
                      : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                  title={s.title[lang]}
                >
                  <div className="text-sm">{s.icon}</div>
                  <div className="text-[10px] hidden sm:block mt-0.5 truncate font-medium">
                    {isEn ? `Step ${s.id}` : `第${s.id}歩`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6 shadow-2xl relative min-h-[460px]">
        {/* Step 1: The Goal */}
        {currentStep === 1 && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🎯</span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  {STEPS[0].badge[lang]}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {STEPS[0].title[lang]}
                </h2>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn ? (
                <>
                  In Japanese Riichi Mahjong, you hold <strong>13 tiles</strong> in your hand. Each turn, you draw 1 tile and discard 1 tile.
                  To win, your <strong>14 tiles</strong> must form exactly:
                </>
              ) : (
                <>
                  麻雀は自分の手番で牌を1枚引き（ツモ）、不要な牌を1枚捨てるゲームです。
                  手牌<strong>13枚</strong>に、アガリ牌の<strong>1枚</strong>が加わった計<strong>14枚</strong>で、次の形を作れば完成です：
                </>
              )}
            </p>

            {/* Formula Formula Banner */}
            <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-center">
              <div className="p-2 sm:p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/40">
                <div className="text-xs text-slate-400">{isEn ? '4 Melds / Sets' : '4つの面子（メンツ）'}</div>
                <div className="text-lg font-black text-emerald-400 font-mono">4 × 3 = 12 {isEn ? 'tiles' : '枚'}</div>
              </div>
              <span className="text-2xl font-black text-slate-500">+</span>
              <div className="p-2 sm:p-3 rounded-lg bg-amber-950/40 border border-amber-500/40">
                <div className="text-xs text-slate-400">{isEn ? '1 Identical Pair' : '1つの雀頭（アタマ）'}</div>
                <div className="text-lg font-black text-amber-400 font-mono">1 × 2 = 2 {isEn ? 'tiles' : '枚'}</div>
              </div>
              <span className="text-2xl font-black text-slate-500">=</span>
              <div className="p-2 sm:p-3 rounded-lg bg-cyan-950/40 border border-cyan-500/40">
                <div className="text-xs text-slate-400">{isEn ? 'Total Winning Hand' : '完成形'}</div>
                <div className="text-lg font-black text-cyan-400 font-mono">14 {isEn ? 'Tiles' : '枚'}</div>
              </div>
            </div>

            {/* Visual Example of a Complete Hand */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-400 flex items-center justify-between">
                <span>{isEn ? 'Sample Winning Hand (4 Sets + 1 Pair):' : '完成手牌の例（4面子＋1雀頭）：'}</span>
                <span className="text-emerald-400 text-[11px]">✨ {isEn ? 'Ready to win!' : 'これでアガリ！'}</span>
              </div>
              <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-xl p-3 sm:p-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-3 overflow-x-auto">
                {/* Set 1: Sequence */}
                <div className="flex items-center gap-0.5 p-1 rounded-lg bg-slate-900/80 border border-slate-700/60" title="Set 1 (Sequence)">
                  <MahjongTile tile="1s" size="sm" lang={lang} />
                  <MahjongTile tile="2s" size="sm" lang={lang} />
                  <MahjongTile tile="3s" size="sm" lang={lang} />
                </div>
                {/* Set 2: Sequence */}
                <div className="flex items-center gap-0.5 p-1 rounded-lg bg-slate-900/80 border border-slate-700/60" title="Set 2 (Sequence)">
                  <MahjongTile tile="4p" size="sm" lang={lang} />
                  <MahjongTile tile="5p" size="sm" lang={lang} />
                  <MahjongTile tile="6p" size="sm" lang={lang} />
                </div>
                {/* Set 3: Sequence */}
                <div className="flex items-center gap-0.5 p-1 rounded-lg bg-slate-900/80 border border-slate-700/60" title="Set 3 (Sequence)">
                  <MahjongTile tile="7m" size="sm" lang={lang} />
                  <MahjongTile tile="8m" size="sm" lang={lang} />
                  <MahjongTile tile="9m" size="sm" lang={lang} />
                </div>
                {/* Set 4: Triplet */}
                <div className="flex items-center gap-0.5 p-1 rounded-lg bg-slate-900/80 border border-slate-700/60" title="Set 4 (Triplet)">
                  <MahjongTile tile="9s" size="sm" lang={lang} />
                  <MahjongTile tile="9s" size="sm" lang={lang} />
                  <MahjongTile tile="9s" size="sm" lang={lang} />
                </div>
                {/* Pair */}
                <div className="flex items-center gap-0.5 p-1 rounded-lg bg-amber-950/40 border border-amber-500/40" title="Pair (Head)">
                  <MahjongTile tile="1z" size="sm" lang={lang} />
                  <MahjongTile tile="1z" size="sm" lang={lang} />
                </div>
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 px-2">
                <span>↑ {isEn ? '3 Sequences (123s, 456p, 789m)' : '順子3組（123索, 456筒, 789萬）'}</span>
                <span>↑ {isEn ? '1 Triplet (999s)' : '刻子1組（999索）'}</span>
                <span className="text-amber-400 font-bold">↑ {isEn ? 'Pair (East)' : '雀頭（東）'}</span>
              </div>
            </div>

            {/* Quick takeaway */}
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-3 text-xs text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white">{isEn ? 'Rule of Thumb:' : '最初の心得：'}</strong>{' '}
                {isEn
                  ? 'Whenever you look at your hand, mentally group your tiles into 3-tile sets and a 2-tile pair. Anything that does not fit into a set is a discard candidate.'
                  : '手牌を見るときは、常に「3枚セットがいくつあるか」「2枚同じ牌（頭）があるか」を意識しましょう。どこにも属さない孤立牌が捨て牌の候補です。'}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Know Your Tiles */}
        {currentStep === 2 && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🀄</span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  {STEPS[1].badge[lang]}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {STEPS[1].title[lang]}
                </h2>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn ? (
                <>
                  There are <strong>136 tiles</strong> total (4 copies of each 34 tile type).
                  They are divided into <strong>3 Numbered Suits</strong> (1 to 9) and <strong>Honors</strong> (Winds & Dragons).
                </>
              ) : (
                <>
                  麻雀牌は全部で<strong>136枚</strong>（34種類の牌が各4枚ずつ）。
                  大きく分けて<strong>3種類の数牌（1〜9）</strong>と、数字のない<strong>字牌（風牌・三元牌）</strong>で構成されます。
                </>
              )}
            </p>

            {/* 4 Tile Categories Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Pinzu */}
              <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-cyan-400">🔵 {isEn ? 'Pinzu (Dots / Circles)' : '筒子（ピンズ）'}</span>
                  <span className="text-slate-400 text-[11px] font-mono">1p - 9p</span>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto py-1">
                  {['1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p'].map((t) => (
                    <MahjongTile key={t} tile={t} size="sm" lang={lang} />
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  {isEn ? 'Easy to count dots from 1 to 9.' : '丸い模様の数（1〜9）で数える最も直感的な牌。'}
                </p>
              </div>

              {/* Souzu */}
              <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-400">🎋 {isEn ? 'Souzu (Bamboo)' : '索子（ソーズ）'}</span>
                  <span className="text-slate-400 text-[11px] font-mono">1s - 9s</span>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto py-1">
                  {['1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s'].map((t) => (
                    <MahjongTile key={t} tile={t} size="sm" lang={lang} />
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  {isEn ? 'Sticks from 2 to 9. Note: 1-Bamboo is depicted as a Bird!' : '竹の棒の数。※1索だけは「鳥（孔雀）」が描かれています！'}
                </p>
              </div>

              {/* Manzu */}
              <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-rose-400">🀇 {isEn ? 'Manzu (Characters)' : '萬子（マンズ）'}</span>
                  <span className="text-slate-400 text-[11px] font-mono">1m - 9m</span>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto py-1">
                  {['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m'].map((t) => (
                    <MahjongTile key={t} tile={t} size="sm" lang={lang} />
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  {isEn ? 'Chinese numerals 一 to 九 above 萬 (Wan).' : '漢数字の一〜九が書かれた牌。'}
                </p>
              </div>

              {/* Honors */}
              <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-400">🐉 {isEn ? 'Honors (Winds & Dragons)' : '字牌（風牌・三元牌）'}</span>
                  <span className="text-slate-400 text-[11px] font-mono">1z - 7z</span>
                </div>
                <div className="flex items-center gap-1 overflow-x-auto py-1">
                  {['1z', '2z', '3z', '4z', '5z', '6z', '7z'].map((t) => (
                    <MahjongTile key={t} tile={t} size="sm" lang={lang} />
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  {isEn
                    ? '4 Winds (East, South, West, North) + 3 Dragons (White, Green, Red). No numbers!'
                    : '東・南・西・北（風牌）＋ 白・發・中（三元牌）。数字はないので階段にはできません。'}
                </p>
              </div>
            </div>

            {/* Beginner Assist Feature Callout */}
            <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-start gap-3 text-xs text-slate-200">
              <Hash className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-emerald-300 font-bold">
                  {isEn ? 'Can’t read Chinese Kanji yet?' : '漢字が読めなくても安心！'}
                </strong>{' '}
                {isEn
                  ? 'Our game table has a "# Indices: ON" toggle right above the board! It prints English numbers and letters (1m, 9s, E, S, G, R) directly in the corner of every tile.'
                  : '当サイトのゲーム画面には「数字: ON」機能が搭載されています！萬子や字牌の角に英数字が表示されるので、初めての方でも迷わず遊べます。'}
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Making Sets */}
        {currentStep === 3 && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🧩</span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  {STEPS[2].badge[lang]}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {STEPS[2].title[lang]}
                </h2>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn ? (
                <>
                  To build your 4 sets, you can choose between <strong>Sequences</strong> (3 numbers in a row) and <strong>Triplets</strong> (3 of the same tile).
                </>
              ) : (
                <>
                  4つの面子（セット）は、<strong>「順子（シュンツ）」</strong>または<strong>「刻子（コーツ）」</strong>のどちらで作っても構いません。
                </>
              )}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Sequence */}
              <div className="bg-slate-950/80 border border-emerald-500/30 p-4 rounded-xl space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                    {isEn ? 'Type A' : 'パターンA'}
                  </span>
                  <h3 className="font-bold text-white text-sm">
                    {isEn ? 'Sequence (Shuntsu)' : '順子（シュンツ）：3枚の連番'}
                  </h3>
                </div>
                <div className="flex items-center gap-1 py-1">
                  <MahjongTile tile="3p" size="md" lang={lang} />
                  <MahjongTile tile="4p" size="md" lang={lang} />
                  <MahjongTile tile="5p" size="md" lang={lang} />
                </div>
                <ul className="text-xs text-slate-300 space-y-1 list-disc pl-4">
                  <li>{isEn ? '3 consecutive numbers of the SAME suit (e.g. 3-4-5 Dots).' : '同じ種類の数牌で「3連続」の並び。'}</li>
                  <li>{isEn ? 'Easiest and most flexible set to make.' : 'ツモりやすく、待ちが広くなりやすい基本の形。'}</li>
                  <li className="text-rose-400 font-semibold">{isEn ? 'Honors (Winds/Dragons) CANNOT form sequences!' : '※字牌（東南西北・白發中）は階段にできません！'}</li>
                </ul>
              </div>

              {/* Triplet */}
              <div className="bg-slate-950/80 border border-cyan-500/30 p-4 rounded-xl space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-xs font-bold">
                    {isEn ? 'Type B' : 'パターンB'}
                  </span>
                  <h3 className="font-bold text-white text-sm">
                    {isEn ? 'Triplet (Koutsu)' : '刻子（コーツ）：同じ牌3枚'}
                  </h3>
                </div>
                <div className="flex items-center gap-1 py-1">
                  <MahjongTile tile="7s" size="md" lang={lang} />
                  <MahjongTile tile="7s" size="md" lang={lang} />
                  <MahjongTile tile="7s" size="md" lang={lang} />
                </div>
                <ul className="text-xs text-slate-300 space-y-1 list-disc pl-4">
                  <li>{isEn ? '3 completely identical tiles (e.g. 7-7-7 Bamboo).' : '完全に同じ牌が3枚揃った形。'}</li>
                  <li>{isEn ? 'Can be made with any suit OR honors (like 3 Dragons).' : '数牌でも、字牌（白・發・中など）でも作れます。'}</li>
                  <li>{isEn ? 'Harder to complete naturally than sequences.' : '山に残り枚数が少ないため、順子より作るのが難しめ。'}</li>
                </ul>
              </div>
            </div>

            {/* Pair Explanation */}
            <div className="bg-slate-950/80 border border-amber-500/30 p-4 rounded-xl flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-bold">
                    {isEn ? 'The Head' : '雀頭（アタマ）'}
                  </span>
                  <h3 className="font-bold text-white text-sm">
                    {isEn ? 'Pair (Toitsu): 2 Identical Tiles' : '対子（トイツ）：同じ牌2枚'}
                  </h3>
                </div>
                <p className="text-xs text-slate-300">
                  {isEn
                    ? 'Every winning hand requires exactly one pair of 2 matching tiles.'
                    : 'どんなアガリ手でも、必ず1組だけ「同じ牌2枚」の頭が必要です。'}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <MahjongTile tile="5m" size="sm" lang={lang} />
                <MahjongTile tile="5m" size="sm" lang={lang} />
              </div>
            </div>
          </div>
        )}

        {/* Step 4: The Golden Rule: No Yaku = No Win */}
        {currentStep === 4 && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center gap-3">
              <span className="text-3xl">⚠️</span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
                  {STEPS[3].badge[lang]}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {STEPS[3].title[lang]}
                </h2>
              </div>
            </div>

            {/* Giant Alert Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-rose-950/30 border border-rose-500/40 space-y-2">
              <div className="flex items-center gap-2 text-rose-300 font-bold text-sm sm:text-base">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                <span>
                  {isEn
                    ? 'The #1 Reason Beginners Get Confused!'
                    : '初心者が「アガれない！」と叫ぶ原因第1位！'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isEn ? (
                  <>
                    Unlike Western Rummy, <strong>assembling 4 sets and 1 pair is NOT enough to win</strong>.
                    You <strong>MUST HAVE AT LEAST ONE YAKU</strong> (a valid winning condition).
                    If your hand has 0 Yaku, the game will NOT let you win!
                  </>
                ) : (
                  <>
                    麻雀では、単に4面子1雀頭（14枚のセット）を集めただけでは<strong>アガれません</strong>！
                    必ず最低1つの<strong>「役（ヤク）」</strong>が成立している必要があります。役が0個の場合はアガリボタンが押せません。
                  </>
                )}
              </p>
            </div>

            {/* Do this vs Avoid this */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-red-950/20 border border-red-500/30 p-4 rounded-xl space-y-2">
                <div className="flex items-center gap-2 font-bold text-red-400 text-xs">
                  <span>❌ {isEn ? 'Beginner Trap to AVOID:' : 'やってはいけない罠：'}</span>
                </div>
                <h4 className="text-sm font-bold text-white">
                  {isEn ? 'Do NOT steal tiles (Calling Chi/Pon)!' : '鳴かない（チー・ポンしない）！'}
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? 'When opponents discard, the game prompts "Chi" or "Pon". Beginners often click them because it feels fast. But stealing OPENs your hand, invalidating 80% of beginner Yaku! You end up stuck with No Yaku.'
                    : '他人が牌を捨てた時に出る「チー」「ポン」を適当に押してしまうと、手が「鳴き（公開）」状態になり、初心者の命綱である「リーチ」などの役がすべて消滅してアガれなくなります。'}
                </p>
              </div>

              <div className="bg-emerald-950/20 border border-emerald-500/30 p-4 rounded-xl space-y-2">
                <div className="flex items-center gap-2 font-bold text-emerald-400 text-xs">
                  <span>✅ {isEn ? 'The Pro Beginner Strategy:' : '初心者の黄金戦術：'}</span>
                </div>
                <h4 className="text-sm font-bold text-white">
                  {isEn ? 'Keep your hand CLOSED (Menzenchin)!' : 'メンゼン（門前）を貫く！'}
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Just ignore the steal prompts (click "Pass / スルー"). By keeping your hand closed, you qualify for RIICHI — the easiest and most powerful Yaku in the game!'
                    : '最初の10局は「鳴き」ボタンが出てもすべてスルーして、自分のツモだけで手牌を揃えましょう。門前で揃えれば、後述する最強役「リーチ」が必ずかけられます！'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: The 3 Easiest Winning Hands */}
        {currentStep === 5 && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🏆</span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  {STEPS[4].badge[lang]}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {STEPS[4].title[lang]}
                </h2>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn ? (
                <>
                  You don't need to memorize all 38 Yaku today. <strong>Memorize just these three hands</strong> — they account for over 75% of all winning rounds!
                </>
              ) : (
                <>
                  全38種類の役を最初から覚える必要は一切ありません！以下の<strong>「初心者の3大役」</strong>だけを狙えば、今日すぐ勝てます。
                </>
              )}
            </p>

            <div className="space-y-4">
              {/* Hand 1: Riichi */}
              <div className="bg-slate-950/80 border border-emerald-500/30 p-4 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-xs">
                      {isEn ? 'Hand #1' : '役その1'}
                    </span>
                    <h3 className="font-bold text-white text-base">
                      {isEn ? 'Riichi (立直) — The King of Hands' : '立直（リーチ）— 最強にして基本の役'}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-emerald-400 font-mono">1 Han (Concealed Only)</span>
                </div>
                <p className="text-xs text-slate-300">
                  {isEn
                    ? 'How to do it: Keep your hand closed (no stealing). When you are 1 tile away from a complete hand (Tenpai), click the big "Riichi" button! The game automatically aims for your winning tile.'
                    : 'やり方：一度もチー・ポンせずにテンパイ（あと1枚でアガれる状態）まで持っていき、「リーチ」ボタンを押すだけ！あとは自動でアガリを待てます。'}
                </p>
                <div className="bg-slate-900/90 p-2.5 rounded-lg flex items-center justify-between text-xs text-slate-400">
                  <span>💡 {isEn ? 'Bonus: Opens access to Ippatsu and Ura-Dora bonus points!' : '一発や裏ドラがつくチャンスがあり、大逆転の高得点も狙える！'}</span>
                </div>
              </div>

              {/* Hand 2: Tanyao */}
              <div className="bg-slate-950/80 border border-cyan-500/30 p-4 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold text-xs">
                      {isEn ? 'Hand #2' : '役その2'}
                    </span>
                    <h3 className="font-bold text-white text-base">
                      {isEn ? 'Tanyao / All Simples (断幺九)' : '断幺九（タンヤオ）— 2〜8の数牌だけ'}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-cyan-400 font-mono">1 Han</span>
                </div>
                <p className="text-xs text-slate-300">
                  {isEn
                    ? 'How to do it: Build your 4 sets and 1 pair using ONLY numbers 2 through 8. Zero 1s, zero 9s, zero Winds, zero Dragons!'
                    : 'やり方：1と9、そして字牌（東南西北・白發中）を1枚も使わず、「2〜8の数牌だけ」で4面子1雀頭を作ります。'}
                </p>
                <div className="flex items-center gap-1 py-1 overflow-x-auto">
                  <MahjongTile tile="2p" size="sm" lang={lang} />
                  <MahjongTile tile="3p" size="sm" lang={lang} />
                  <MahjongTile tile="4p" size="sm" lang={lang} />
                  <span className="text-slate-600 px-1">•</span>
                  <MahjongTile tile="4s" size="sm" lang={lang} />
                  <MahjongTile tile="5s" size="sm" lang={lang} />
                  <MahjongTile tile="6s" size="sm" lang={lang} />
                  <span className="text-slate-600 px-1">•</span>
                  <MahjongTile tile="6m" size="sm" lang={lang} />
                  <MahjongTile tile="7m" size="sm" lang={lang} />
                  <MahjongTile tile="8m" size="sm" lang={lang} />
                  <span className="text-slate-600 px-1">•</span>
                  <MahjongTile tile="3s" size="sm" lang={lang} />
                  <MahjongTile tile="3s" size="sm" lang={lang} />
                  <MahjongTile tile="3s" size="sm" lang={lang} />
                  <span className="text-slate-600 px-1">•</span>
                  <MahjongTile tile="7p" size="sm" lang={lang} />
                  <MahjongTile tile="7p" size="sm" lang={lang} />
                </div>
              </div>

              {/* Hand 3: Yakuhai / Dragons */}
              <div className="bg-slate-950/80 border border-amber-500/30 p-4 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold text-xs">
                      {isEn ? 'Hand #3' : '役その3'}
                    </span>
                    <h3 className="font-bold text-white text-base">
                      {isEn ? 'Yakuhai / Value Honors (役牌)' : '役牌（ヤクハイ）— 三元牌か自風の3枚揃え'}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-amber-400 font-mono">1 Han each</span>
                </div>
                <p className="text-xs text-slate-300">
                  {isEn
                    ? 'How to do it: Collect 3 matching Dragon tiles (White, Green, or Red) OR 3 matching tiles of your Seat Wind (e.g. East). This alone gives you a Yaku! (You CAN steal Pon on these!).'
                    : 'やり方：白・發・中（三元牌）のどれかを3枚集めるだけ！これだけで役が確定するので、この牌だけは「ポン」して集めてもアガれます。'}
                </p>
                <div className="flex items-center gap-2 py-1">
                  <div className="flex items-center gap-0.5 p-1 rounded-lg bg-slate-900 border border-slate-700">
                    <MahjongTile tile="5z" size="sm" lang={lang} />
                    <MahjongTile tile="5z" size="sm" lang={lang} />
                    <MahjongTile tile="5z" size="sm" lang={lang} />
                  </div>
                  <span className="text-xs text-slate-400">{isEn ? 'White Dragon Triplet' : '白の刻子'}</span>
                  <span className="text-slate-600">or</span>
                  <div className="flex items-center gap-0.5 p-1 rounded-lg bg-slate-900 border border-slate-700">
                    <MahjongTile tile="6z" size="sm" lang={lang} />
                    <MahjongTile tile="6z" size="sm" lang={lang} />
                    <MahjongTile tile="6z" size="sm" lang={lang} />
                  </div>
                  <span className="text-xs text-slate-400">{isEn ? 'Green Dragon' : '發の刻子'}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 6: Winning: Tsumo vs Ron */}
        {currentStep === 6 && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center gap-3">
              <span className="text-3xl">⚡</span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  {STEPS[5].badge[lang]}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {STEPS[5].title[lang]}
                </h2>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn ? (
                <>
                  When your hand is 1 tile away from completion, you are in <strong>Tenpai (Ready)</strong>.
                  There are two distinct ways to grab your final tile:
                </>
              ) : (
                <>
                  あと1枚で手牌が完成する状態を<strong>「テンパイ（聴牌）」</strong>と呼びます。
                  最後のアガリ牌を手に入れる方法は次の2通りです：
                </>
              )}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Tsumo */}
              <div className="bg-slate-950/80 border border-amber-500/30 p-4 rounded-xl space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 font-black flex items-center justify-center text-xs">
                    自
                  </span>
                  <div>
                    <h3 className="font-bold text-white text-sm">
                      {isEn ? 'Tsumo (自摸) — Self-Pick Win' : 'ツモ（自摸）：自分で引く'}
                    </h3>
                    <span className="text-[10px] text-amber-400">{isEn ? 'Everyone pays equally' : '全員から点数を均等徴収'}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? 'You draw the winning tile from the live wall yourself on your turn. When it appears, click "Tsumo"! All 3 opponents share the cost of paying you.'
                    : '自分の手番で山からアガリ牌を引いた瞬間に「ツモ」ボタンを押します。点数は他の3人全員が分担して支払います。'}
                </p>
                <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/20 text-[11px] text-amber-200">
                  {isEn ? 'Bonus: Adds Menzenchin Tsumohou (1 Han) if closed!' : '門前なら「門前清自摸和（メンゼンツモ）」の1翻が自動で加算！'}
                </div>
              </div>

              {/* Ron */}
              <div className="bg-slate-950/80 border border-rose-500/30 p-4 rounded-xl space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-300 font-black flex items-center justify-center text-xs">
                    栄
                  </span>
                  <div>
                    <h3 className="font-bold text-white text-sm">
                      {isEn ? 'Ron (栄和) — Discard Win' : 'ロン（栄和）：他人の捨て牌でアガる'}
                    </h3>
                    <span className="text-[10px] text-rose-400">{isEn ? 'Direct hit (Feeder pays 100%)' : '捨てた相手が全額支払い（直撃）'}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? 'An opponent throws away your winning tile. The instant it hits the discard river, click "Ron"! That specific player must pay 100% of your points alone.'
                    : '他のプレイヤーが自分のアガリ牌を捨てた瞬間に「ロン」ボタンを押します。牌を捨てた相手が全額を1人で支払います（直撃）。'}
                </p>
                <div className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-500/20 text-[11px] text-rose-200">
                  {isEn ? 'Caution: Look out for Furiten!' : '注意：自分が過去に捨てた牌ではロンできません（フリテン）'}
                </div>
              </div>
            </div>

            {/* Quick Furiten explainer */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1 text-xs">
              <div className="font-bold text-amber-400 flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4" />
                <span>{isEn ? 'What is Furiten (振聴)?' : 'フリテンって何？'}</span>
              </div>
              <p className="text-slate-300">
                {isEn
                  ? 'If you have EVER discarded your winning tile earlier in the hand, you cannot declare Ron on anyone! You can still win by drawing it yourself via Tsumo. (Keep your wait clean!).'
                  : '自分が過去に1度でも捨てたことのある牌では、他人の捨て牌で「ロン」できません。ただし自分で引く「ツモ」ならアガれます。'}
              </p>
            </div>
          </div>
        )}

        {/* Step 7: Day 1 Pro Habits & Practice Table */}
        {currentStep === 7 && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center gap-3">
              <span className="text-3xl">💡</span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  {STEPS[6].badge[lang]}
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {STEPS[6].title[lang]}
                </h2>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn ? (
                <>
                  Here is the exact 4-point cheat sheet for your very first match today:
                </>
              ) : (
                <>
                  初対局で負けないための「4大鉄則」を頭に入れて、さっそく実戦対局を始めましょう！
                </>
              )}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-xs font-bold text-emerald-400">1. {isEn ? 'Discard Lonely Wind Tiles First' : '孤立した字牌・1/9牌から捨てる'}</div>
                <p className="text-xs text-slate-400">
                  {isEn
                    ? 'Single Winds or 1s and 9s with no neighbors are hard to connect into sequences. Discard them in the first few turns.'
                    : '周りにくっつく相方のいない字牌や1・9牌は、序盤の数巡で早めに捨てて整理しましょう。'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-xs font-bold text-emerald-400">2. {isEn ? 'Keep Two-Sided Waits (e.g. 4-5)' : '両面待ち（4・5など）を大切にする'}</div>
                <p className="text-xs text-slate-400">
                  {isEn
                    ? 'Having 4 and 5 means both 3 and 6 can complete your sequence (up to 8 winning tiles in total!).'
                    : '「4と5」のような並びは、3でも6でも完成するため待ち牌が最大8枚あり最も有利です。'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-xs font-bold text-emerald-400">3. {isEn ? 'Turn On "# Indices"' : '「数字表示（Indices）」をONにする'}</div>
                <p className="text-xs text-slate-400">
                  {isEn
                    ? 'Right above the green table, press "# Indices: ON" to display numbers & letters on all Kanji and Honor tiles.'
                    : '雀卓コントロールバーの「数字: ON」を押すと、漢字牌に英語の数字がついて一目で判別できます。'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-xs font-bold text-emerald-400">4. {isEn ? 'Play vs Novice CPU (Takeshi)' : '初級AI「タケシ」と対戦する'}</div>
                <p className="text-xs text-slate-400">
                  {isEn
                    ? 'Takeshi focuses purely on tile efficiency without vicious defense. Perfect for your first 5 matches!'
                    : '初級AIタケシは攻撃的すぎず素直に打つため、アガリの感覚を掴むのに最適です。'}
                </p>
              </div>
            </div>

            {/* Action Card */}
            <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/60 to-slate-900 border border-emerald-500/40 text-center space-y-3">
              <h3 className="text-lg font-bold text-white">
                {isEn ? 'Ready to Play Your First Game?' : '準備完了！さっそく打ってみましょう！'}
              </h3>
              <p className="text-xs text-slate-300 max-w-lg mx-auto">
                {isEn
                  ? 'Hit Start Game on our AI Table. If you ever get stuck, open this guide or consult the Yaku encyclopedia anytime.'
                  : '登録不要ですぐにブラウザ上で対局できます。困ったら右上のガイドや役一覧を参照してください。'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <a
                  href={isEn ? '/en/#game' : '/#game'}
                  onClick={onPlayGame}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-emerald-900/40 transition-transform active:scale-95"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{isEn ? 'Start AI Match on Homepage' : 'AI対局をスタートする'}</span>
                </a>
                <a
                  href={isEn ? '/en/yaku' : '/yaku'}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-bold border border-slate-700 transition"
                >
                  <BookOpen className="w-4 h-4 text-emerald-400" />
                  <span>{isEn ? 'View All 38 Yaku' : '全38役一覧を見る'}</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Footer Navigation Buttons */}
        <div className="flex items-center justify-between border-t border-slate-800 pt-5 mt-6">
          <button
            onClick={() => setCurrentStep((prev) => Math.max(1, prev - 1))}
            disabled={currentStep === 1}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              currentStep === 1
                ? 'opacity-40 cursor-not-allowed bg-slate-900 border-slate-800 text-slate-600'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200 cursor-pointer'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{isEn ? 'Previous Step' : '前のステップ'}</span>
          </button>

          <span className="text-xs font-mono text-slate-500">
            {currentStep} / 7
          </span>

          {currentStep < 7 ? (
            <button
              onClick={() => setCurrentStep((prev) => Math.min(7, prev + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-900/30 transition cursor-pointer"
            >
              <span>{isEn ? 'Next Step' : '次のステップ'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => setCurrentStep(1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isEn ? 'Restart Guide' : '最初から読む'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default BeginnerGuide;
