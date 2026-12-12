import React, { useState, useEffect } from 'react';
import { HeroTileCluster } from './HeroTileCluster';
import { OnlineLobbyModal } from './OnlineLobbyModal';
import { CHARACTERS } from '../../lib/mahjong/characters';
import { soundManager } from '../../lib/mahjong/sound';
import {
  Sparkles,
  Users,
  Swords,
  Bot,
  ArrowRight,
  ShieldCheck,
  Zap,
  Volume2,
  X,
  Play,
  PlusCircle,
  LogIn,
} from 'lucide-react';

interface HomeHeroSectionProps {
  lang?: 'ja' | 'en';
}

export const HomeHeroSection: React.FC<HomeHeroSectionProps> = ({ lang = 'ja' }) => {
  const isEn = lang === 'en';

  const [isLobbyOpen, setIsLobbyOpen] = useState(false);
  const [lobbyInitialTab, setLobbyInitialTab] = useState<'quick' | 'create' | 'join'>('quick');
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false);

  // Auto-redirect if visiting root with ?room= query parameter
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const room = params.get('room');
      if (room) {
        const mode = params.get('mode');
        const modeQuery = mode ? `&mode=${encodeURIComponent(mode)}` : '';
        const target = isEn ? '/en/play' : '/play';
        window.location.replace(`${target}?room=${encodeURIComponent(room.trim().toUpperCase())}${modeQuery}`);
      }
    }
  }, [isEn]);

  const handleOpenOnline = () => {
    soundManager.playTileClick();
    const target = isEn ? '/en/play' : '/play';
    window.location.href = `${target}?online=quick`;
  };

  const handleCreateRoom = () => {
    soundManager.playTileClick();
    const target = isEn ? '/en/play' : '/play';
    window.location.href = `${target}?online=create`;
  };

  const handleJoinRoom = () => {
    soundManager.playTileClick();
    const target = isEn ? '/en/play' : '/play';
    window.location.href = `${target}?online=join`;
  };

  const handlePlayAI = () => {
    soundManager.playTileClick();
    const gameSection = document.getElementById('ai-game-launcher');
    if (gameSection) {
      gameSection.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.location.href = isEn ? '/en/play' : '/play';
    }
  };

  return (
    <section className="relative w-full overflow-hidden pt-4 pb-12 sm:pb-20">
      {/* Background Radial Glow on Table Felt */}
      <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-[700px] h-[700px] bg-radial from-[#1e4e3b]/45 via-[#133527]/25 to-transparent pointer-events-none rounded-full blur-3xl" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Top Announcement Pill */}
        <div className="flex justify-center sm:justify-start mb-8 sm:mb-12">
          <button
            type="button"
            onClick={() => setIsAnnouncementOpen(true)}
            className="group inline-flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-[#1b3c2e]/90 hover:bg-[#234d3b] border border-[#2e5d48] hover:border-[#dfbf7c]/60 text-xs sm:text-sm text-[#dcebe1] transition-all shadow-lg shadow-black/30 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#dfbf7c]"
          >
            <span className="bg-[#dfbf7c] text-[#181409] font-black text-[11px] sm:text-xs px-2.5 py-0.5 rounded-full uppercase tracking-wider shrink-0 shadow-sm">
              {isEn ? 'New' : '新機能'}
            </span>
            <span className="truncate max-w-[240px] sm:max-w-md font-medium text-[#ebf3ee]">
              {isEn
                ? "It's here! Accounts, 12 original characters and custom room tables"
                : '新登場！ 12名のオリジナルキャラクター、段位称号、カスタム雀卓とルーム対戦'}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[#dfbf7c] group-hover:translate-x-1 transition-transform text-xs font-bold shrink-0">
              <span>{isEn ? 'Read more' : '詳しく'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>

        {/* Hero Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Headline, Description & 3 Gold Pill CTAs */}
          <div className="lg:col-span-7 space-y-6 sm:space-y-8 text-center sm:text-left">
            {/* Overline Category */}
            <div className="flex items-center justify-center sm:justify-start gap-3">
              <span className="w-6 h-[1.5px] bg-[#dfbf7c]" />
              <span className="text-xs sm:text-sm uppercase tracking-[0.25em] font-bold text-[#dfbf7c]">
                {isEn ? 'Riichi Mahjong' : 'リーチ麻雀'}
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-[#f2e2be] font-serif leading-[1.08] drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
              {isEn ? (
                <>
                  Real Riichi <br className="hidden sm:inline" />
                  Mahjong. <br />
                  <span className="text-[#ebd095]">Zero friction.</span>
                </>
              ) : (
                <>
                  本格リーチ麻雀。 <br />
                  <span className="text-[#ebd095]">登録不要、即対局。</span>
                </>
              )}
            </h1>

            {/* Subtitle Description */}
            <p className="max-w-xl mx-auto sm:mx-0 text-base sm:text-lg text-[#a9c5b7] leading-relaxed font-normal">
              {isEn
                ? "Open the page, tap Play, and you're at the table — against AI, or live against players around the world. No account, no downloads, no noise."
                : 'ページを開いてタップするだけで、すぐに本物の麻雀卓へ。人間らしい思考AIや世界中のプレイヤーと、登録不要・ダウンロード不要・広告ゼロで楽しめます。'}
            </p>

            {/* Golden Pill Action Buttons */}
            <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3 sm:gap-4">
              {/* Button 1: Online Match */}
              <button
                type="button"
                onClick={handleOpenOnline}
                className="min-h-[44px] px-6 sm:px-7 py-3 rounded-full bg-[#dfbf7c] hover:bg-[#edd497] active:bg-[#cdaf67] text-[#17140b] font-bold text-sm sm:text-base tracking-wide shadow-xl shadow-black/40 transition-all hover:scale-105 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#133326] focus-visible:ring-[#dfbf7c] flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4 text-[#17140b]" />
                <span>{isEn ? 'Online Match' : 'オンライン対局'}</span>
              </button>

              {/* Button 2: Create Room */}
              <button
                type="button"
                onClick={handleCreateRoom}
                className="min-h-[44px] px-6 sm:px-7 py-3 rounded-full bg-[#dfbf7c] hover:bg-[#edd497] active:bg-[#cdaf67] text-[#17140b] font-bold text-sm sm:text-base tracking-wide shadow-xl shadow-black/40 transition-all hover:scale-105 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#133326] focus-visible:ring-[#dfbf7c] flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-4 h-4 text-[#17140b]" />
                <span>{isEn ? 'Create Room' : 'ルーム作成'}</span>
              </button>

              {/* Button 3: Join Room */}
              <button
                type="button"
                onClick={handleJoinRoom}
                className="min-h-[44px] px-6 sm:px-7 py-3 rounded-full bg-[#dfbf7c] hover:bg-[#edd497] active:bg-[#cdaf67] text-[#17140b] font-bold text-sm sm:text-base tracking-wide shadow-xl shadow-black/40 transition-all hover:scale-105 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#133326] focus-visible:ring-[#dfbf7c] flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4 text-[#17140b]" />
                <span>{isEn ? 'Join Room' : 'ルーム参加'}</span>
              </button>

              {/* Button 4: Play vs AI */}
              <button
                type="button"
                onClick={handlePlayAI}
                className="min-h-[44px] px-6 sm:px-7 py-3 rounded-full bg-[#dfbf7c] hover:bg-[#edd497] active:bg-[#cdaf67] text-[#17140b] font-bold text-sm sm:text-base tracking-wide shadow-xl shadow-black/40 transition-all hover:scale-105 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#133326] focus-visible:ring-[#dfbf7c] flex items-center justify-center gap-2"
              >
                <Bot className="w-4 h-4 text-[#17140b]" />
                <span>{isEn ? 'Play vs AI' : 'AI対局'}</span>
              </button>
            </div>

            {/* Trust Badges */}
            <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-4 sm:gap-6 text-xs text-[#8ea89a] font-medium">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#dfbf7c]" />
                {isEn ? '100% Free & No Ads' : '完全無料・広告なし'}
              </span>
              <span className="flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[#dfbf7c]" />
                {isEn ? 'Instant PWA Browser Play' : '0秒起動・ブラウザ即対局'}
              </span>
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#dfbf7c]" />
                {isEn ? 'Retina Vector SVG' : '高精細ベクター牌'}
              </span>
            </div>
          </div>

          {/* Right Column: 3D Floating Mahjong Tiles */}
          <div className="lg:col-span-5 flex items-center justify-center pt-4 lg:pt-0">
            <HeroTileCluster lang={lang} />
          </div>
        </div>
      </div>

      {/* Online Match & Private Room Modal */}
      <OnlineLobbyModal
        isOpen={isLobbyOpen}
        initialTab={lobbyInitialTab}
        onClose={() => setIsLobbyOpen(false)}
        onStartMultiplayer={(session) => {
          setIsLobbyOpen(false);
          const target = isEn ? '/en/play' : '/play';
          window.location.href = `${target}?room=${encodeURIComponent(session.roomCode)}`;
        }}
        lang={lang}
      />

      {/* Announcement Dialog */}
      {isAnnouncementOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#112d22] border border-[#2e5d48] p-6 sm:p-8 text-[#ecefe9] shadow-2xl relative">
            <button
              type="button"
              onClick={() => setIsAnnouncementOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full hover:bg-white/10 text-[#a9c5b7] hover:text-white transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#dfbf7c]/20 text-[#dfbf7c] text-xs font-bold uppercase mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? 'Version Update' : '大型アップデート'}</span>
            </div>

            <h3 className="text-xl sm:text-2xl font-bold font-serif text-[#f2e2be] mb-4">
              {isEn
                ? 'Characters, Custom Tables & Friend Rooms'
                : '新キャラクター、卓カスタム、友人戦ルーム機能'}
            </h3>

            <p className="text-sm text-[#a9c5b7] leading-relaxed mb-6">
              {isEn
                ? 'Select from 12 unique Mahjong characters, each with distinct art and strategic playstyles. Customize your felt color, tile backs, and create private rooms with shareable links.'
                : '12名の個性豊かな新キャラクターから好みの雀士を選択可能。深緑ラシャや木目雀卓、牌背色のカスタム、URLをシェアするだけで友達とすぐに遊べるルーム（友人戦）機能を備えています。'}
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              {CHARACTERS.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-[#173a2c] border border-[#25523f] flex items-center gap-3"
                >
                  <img
                    src={c.avatar}
                    alt={isEn ? c.name.en : c.name.ja}
                    className="w-10 h-10 rounded-full object-cover border border-[#dfbf7c]/40"
                    loading="lazy"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-white text-xs truncate">
                      {isEn ? c.name.en : c.name.ja}
                    </div>
                    <div className="text-[11px] text-[#8ea89a] truncate">
                      {isEn ? c.title.en : c.title.ja}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsAnnouncementOpen(false)}
              className="w-full min-h-[44px] py-3 rounded-full bg-[#dfbf7c] hover:bg-[#edd497] text-[#17140b] font-bold text-sm tracking-wide transition-all"
            >
              {isEn ? 'Got it' : '確認しました'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

