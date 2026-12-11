import React, { useState } from 'react';
import { MahjongTile } from './MahjongTile';
import { soundManager } from '../../lib/mahjong/sound';

interface HeroTileClusterProps {
  lang?: 'ja' | 'en';
}

interface TileItem {
  id: string;
  tile: string;
  isConcealed?: boolean;
  isDora?: boolean;
  label: { ja: string; en: string };
  rotate: number;
  x: number; // percentage or px
  y: number;
  zIndex: number;
  scale?: number;
}

export const HeroTileCluster: React.FC<HeroTileClusterProps> = ({ lang = 'ja' }) => {
  const isEn = lang === 'en';
  const [activeTileId, setActiveTileId] = useState<string | null>(null);

  // Exact arrangement matching the reference screenshot:
  // Chun (中), Hatsu (發), Ton (東), 5 Man (五萬), 5 Pin (五筒), Jade Back tile, 2 Sou (二索)
  const tiles: TileItem[] = [
    {
      id: 'chun',
      tile: '7z',
      label: { ja: '中 (赤龍)', en: 'Red Dragon (Chun)' },
      rotate: -7,
      x: 35,
      y: 35,
      zIndex: 2,
    },
    {
      id: 'hatsu',
      tile: '6z',
      label: { ja: '發 (緑龍)', en: 'Green Dragon (Hatsu)' },
      rotate: 0,
      x: 135,
      y: 10,
      zIndex: 3,
    },
    {
      id: 'ton',
      tile: '1z',
      label: { ja: '東 (東風)', en: 'East Wind (Ton)' },
      rotate: 15,
      x: 235,
      y: 45,
      zIndex: 2,
    },
    {
      id: '5man',
      tile: '5m',
      isDora: true,
      label: { ja: '五萬 (赤ドラ)', en: '5 Character (Red Dora)' },
      rotate: -12,
      x: 15,
      y: 150,
      zIndex: 4,
    },
    {
      id: '5pin',
      tile: '5p',
      label: { ja: '五筒 (花紋)', en: '5 Circle (Pinzu)' },
      rotate: 2,
      x: 120,
      y: 135,
      zIndex: 5,
    },
    {
      id: 'back',
      tile: 'back',
      isConcealed: true,
      label: { ja: '裏面 (深緑翡翠背面)', en: 'Tile Back (Jade Green)' },
      rotate: -20,
      x: 230,
      y: 165,
      zIndex: 4,
    },
    {
      id: '2sou',
      tile: '2s',
      label: { ja: '二索 (竹)', en: '2 Bamboo (Souzu)' },
      rotate: 4,
      x: 95,
      y: 255,
      zIndex: 6,
    },
  ];

  const handleTileClick = (t: TileItem) => {
    setActiveTileId(t.id);
    soundManager.playTileClick();
    setTimeout(() => {
      setActiveTileId((prev) => (prev === t.id ? null : prev));
    }, 400);
  };

  return (
    <div
      className="relative w-full max-w-[420px] h-[390px] sm:h-[420px] mx-auto select-none flex items-center justify-center"
      aria-label={isEn ? 'Riichi Mahjong 3D Floating Tiles' : '立体リアル麻雀牌のショーケース'}
      role="region"
    >
      {/* Background Radial Glow on the felt table */}
      <div className="absolute inset-0 -m-10 bg-radial from-[#1e4e3c]/50 via-[#14362a]/20 to-transparent pointer-events-none rounded-full blur-2xl" />

      {/* Outer ambient drop shadow cast on felt */}
      <div className="absolute w-[360px] h-[340px] rounded-full bg-black/40 blur-3xl pointer-events-none transform -translate-y-2 translate-x-4" />

      {/* Tile Arc / Fan Container */}
      <div className="relative w-[340px] h-[360px] transform transition-transform duration-300">
        {tiles.map((t) => {
          const isActive = activeTileId === t.id;
          return (
            <div
              key={t.id}
              role="button"
              tabIndex={0}
              onClick={() => handleTileClick(t)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleTileClick(t);
                }
              }}
              title={isEn ? t.label.en : t.label.ja}
              aria-label={isEn ? t.label.en : t.label.ja}
              style={{
                position: 'absolute',
                left: `${t.x}px`,
                top: `${t.y}px`,
                zIndex: isActive ? 20 : t.zIndex,
                transform: `rotate(${t.rotate}deg) ${isActive ? 'scale(1.1) translateY(-10px)' : 'scale(1)'}`,
                transition: 'transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 200ms ease',
              }}
              className={`
                group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#dfbf7c] focus-visible:ring-offset-4 focus-visible:ring-offset-[#133326] rounded-xl
                hover:z-30
              `}
            >
              {/* Realistic 3D Japanese Mahjong Tile Block */}
              <div
                className={`
                  relative rounded-[10px] overflow-hidden p-[2px] transition-transform duration-150
                  group-hover:-translate-y-1.5 group-hover:rotate-[0.5deg]
                `}
                style={{
                  width: '82px',
                  height: '110px',
                  // Multi-tier realistic ground drop shadow casting onto the green felt
                  boxShadow: isActive
                    ? '0 28px 45px -8px rgba(0, 0, 0, 0.85), 0 16px 22px -4px rgba(4, 18, 12, 0.7), 0 4px 8px rgba(0, 0, 0, 0.5)'
                    : '0 20px 32px -8px rgba(0, 0, 0, 0.75), 0 10px 16px -4px rgba(4, 18, 12, 0.6), 0 2px 4px rgba(0, 0, 0, 0.45)',
                  // 3D side edge bevel simulating real acrylic/urea resin
                  border: '1px solid rgba(220, 210, 185, 0.7)',
                  background: t.isConcealed
                    ? 'linear-gradient(145deg, #2b7352 0%, #1e593e 50%, #113a27 100%)'
                    : 'linear-gradient(175deg, #ffffff 0%, #faf6eb 45%, #f1ebdb 85%, #e4dac2 100%)',
                }}
              >
                {/* 3D Tile Side Bevel (Thickness Indicator) */}
                <div
                  className="absolute bottom-0 left-0 right-0 h-[6px] pointer-events-none"
                  style={{
                    background: t.isConcealed
                      ? 'linear-gradient(to bottom, #174d35, #0d2c1e)'
                      : 'linear-gradient(to bottom, #d2c6aa 0%, #b8ab8d 60%, #1f5e41 61%, #15452e 100%)', // Ivory face + jade green bottom layer!
                  }}
                />

                {/* Inner Bevel Border */}
                <div className="absolute inset-[2px] rounded-[7px] border border-white/50 pointer-events-none" />

                {/* Face Content or Green Back Texture */}
                {t.isConcealed ? (
                  <div className="w-full h-full rounded-[6px] bg-gradient-to-br from-[#24744f] via-[#1a5b3d] to-[#103e29] flex items-center justify-center relative overflow-hidden p-1.5 shadow-inner">
                    {/* Bamboo Lattice Traditional Pattern */}
                    <div
                      className="w-full h-full rounded-[4px] border border-emerald-300/25 opacity-25"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(45deg, #fff 0, #fff 1.5px, transparent 0, transparent 5px)',
                      }}
                    />
                    {/* Gloss sheen */}
                    <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/20 to-transparent pointer-events-none" />
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center relative pb-1">
                    {/* Subtle Ivory Gloss Sheen */}
                    <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none" />

                    {/* SVG Tile Content */}
                    <div className="transform scale-[1.38] pointer-events-none">
                      <MahjongTile
                        tile={t.tile}
                        isDora={t.isDora}
                        size="md"
                        lang={lang}
                        showIndices={false}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

