import React from 'react';

// Tile index mapping inside /tiles/atlas.webp (37 columns)
export const TILE_ATLAS_INDICES: Record<string, number> = {
  // Manzu (Characters)
  '1m': 0, '2m': 1, '3m': 2, '4m': 3, '5m': 4, '6m': 5, '7m': 6, '8m': 7, '9m': 8,
  // Pinzu (Dots)
  '1p': 9, '2p': 10, '3p': 11, '4p': 12, '5p': 13, '6p': 14, '7p': 15, '8p': 16, '9p': 17,
  // Souzu (Bamboo)
  '1s': 18, '2s': 19, '3s': 20, '4s': 21, '5s': 22, '6s': 23, '7s': 24, '8s': 25, '9s': 26,
  // Winds (East, South, West, North)
  '1z': 27, '2z': 28, '3z': 29, '4z': 30,
  // Dragons (White, Green, Red)
  '5z': 31, '6z': 32, '7z': 33,
  // Red Fives (Aka Dora)
  '0m': 34, '0p': 35, '0s': 36,
};

export function normalizeTileKey(tile: string): string {
  if (!tile) return '1z';
  let t = tile.trim().toLowerCase();
  // Handle red dora variations e.g. '5mr', 'r5m', '5m*'
  if (t === 'r5m' || t === '5mr' || t === '5m*') return '0m';
  if (t === 'r5p' || t === '5pr' || t === '5p*') return '0p';
  if (t === 'r5s' || t === '5sr' || t === '5s*') return '0s';
  // Handle 'm1' -> '1m'
  if (/^[mpsz]\d$/.test(t)) {
    t = t[1] + t[0];
  }
  return t;
}

export function getTileAtlasPosition(tile: string): string {
  const key = normalizeTileKey(tile);
  const index = TILE_ATLAS_INDICES[key] ?? 27; // Default to East if unknown
  const pct = (index / 36) * 100;
  return `${pct}% 0px`;
}

export type TileDirection = 'bottom' | 'right' | 'top' | 'left';

export interface AtlasTileProps {
  tile: string;
  variant?: 'hand' | 'discard' | 'dora' | 'back' | 'meld';
  direction?: TileDirection;
  orient?: number;
  selected?: boolean;
  isSideways?: boolean;
  isLast?: boolean;
  isConcealed?: boolean;
  isCalled?: boolean;
  tileIndex?: number;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

export const AtlasTile: React.FC<AtlasTileProps> = ({
  tile,
  variant = 'hand',
  direction = 'bottom',
  orient,
  selected = false,
  isSideways = false,
  isLast = false,
  isConcealed = false,
  isCalled = false,
  tileIndex,
  onClick,
  className = '',
  style = {},
}) => {
  const normKey = normalizeTileKey(tile);
  const bgPos = getTileAtlasPosition(normKey);

  // If face down / concealed
  if (isConcealed || variant === 'back') {
    if (variant === 'hand') {
      return (
        <div
          className={`relative shrink-0 select-none ${className}`}
          style={{ width: '70px', height: '96px', ...style }}
        >
          <img
            alt="Tile Back"
            src="/table-v2/backs/jade/tile-hand.png"
            style={{ width: '100%', height: '100%', display: 'block', transform: 'rotate(180deg)' }}
          />
        </div>
      );
    }
    return (
      <div
        className={`relative shrink-0 select-none ${className}`}
        style={{
          width: '35px',
          height: '60px',
          ...style,
        }}
      >
        <img
          alt="Tile Back"
          src="/table-v2/backs/jade/tile-back-top.png"
          style={{
            width: '35px',
            height: '60px',
            display: 'block',
            filter: 'drop-shadow(rgba(2, 6, 4, 0.4) 0px 4px 4px)',
          }}
        />
      </div>
    );
  }

  // Hand tile: 70px x 96px (Bottom player's hand)
  if (variant === 'hand') {
    return (
      <div
        data-testid={tileIndex !== undefined ? `hand-tile-${tileIndex}` : 'hand-tile'}
        data-tile-index={tileIndex}
        data-selected={selected ? 'true' : 'false'}
        role="button"
        tabIndex={onClick ? 0 : undefined}
        onClick={onClick}
        onKeyDown={(e) => {
          if (onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
        className={`group relative shrink-0 select-none cursor-pointer transition-all duration-120 ${
          selected ? '-translate-y-3.5' : 'hover:-translate-y-2'
        } ${className}`}
        style={{
          width: '70px',
          height: '96px',
          ...style,
        }}
      >
        {/* Contact shadow */}
        <div
          style={{
            position: 'absolute',
            left: '1px',
            right: '1px',
            bottom: '-5px',
            height: '12px',
            background: 'radial-gradient(closest-side, rgba(1, 4, 3, 0.6) 45%, rgba(1, 4, 3, 0))',
            pointerEvents: 'none',
          }}
        />
        {/* Jade body */}
        <img
          alt=""
          src="/table-v2/backs/jade/tile-hand.png"
          style={{
            position: 'absolute',
            inset: '0px',
            width: '100%',
            height: '100%',
            display: 'block',
            pointerEvents: 'none',
          }}
        />
        {/* Tile face with atlas sprite */}
        <div
          style={{
            position: 'absolute',
            left: '3px',
            top: '11px',
            width: '64px',
            height: '79px',
            filter:
              'drop-shadow(rgba(255, 255, 255, 0.5) 0px 1px 0px) drop-shadow(rgba(74, 59, 36, 0.28) 0px -0.6px 0.4px)',
            backgroundImage: "url('/tiles/atlas.webp')",
            backgroundSize: '3700% 100%',
            backgroundPosition: bgPos,
            backgroundRepeat: 'no-repeat',
            pointerEvents: 'none',
          }}
        />
        {/* Selected glowing outline */}
        {selected && (
          <div
            className="absolute inset-0 rounded border-2 border-amber-400 pointer-events-none"
            style={{ boxShadow: '0 0 14px rgba(245, 158, 11, 0.7)' }}
          />
        )}
      </div>
    );
  }

  // Dora indicator variant: compact 42x55 tile
  if (variant === 'dora') {
    return (
      <div
        className={`relative shrink-0 select-none ${className}`}
        style={{
          width: '42px',
          height: '55px',
          borderRadius: '3.8px',
          background: 'linear-gradient(160deg, rgb(251, 247, 238) 0%, rgb(244, 237, 221) 60%, rgb(230, 220, 196) 100%)',
          boxShadow: 'rgba(0, 0, 0, 0.5) 0px 2px 5px, rgba(255, 255, 255, 0.55) 0px 1px 0px inset',
          overflow: 'hidden',
          ...style,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            padding: '6%',
            boxSizing: 'border-box',
            backgroundOrigin: 'content-box',
            backgroundClip: 'content-box',
            backgroundImage: "url('/tiles/atlas.webp')",
            backgroundSize: '3700% 100%',
            backgroundPosition: bgPos,
            backgroundRepeat: 'no-repeat',
          }}
        />
      </div>
    );
  }

  // Discard / River tile: authentic 3D jade flat tiles with riichimahjong.com textures
  let isHorizontal = false;
  let rotationDeg = 0;

  if (orient !== undefined) {
    rotationDeg = orient;
    isHorizontal = orient === 90 || orient === 270;
  } else {
    isHorizontal =
      (direction === 'left' || direction === 'right') !== isSideways;
    if (!isSideways) {
      if (direction === 'bottom') rotationDeg = 0;
      else if (direction === 'top') rotationDeg = 180;
      else if (direction === 'left') rotationDeg = 90;
      else if (direction === 'right') rotationDeg = 270;
    } else {
      if (direction === 'bottom') rotationDeg = 270;
      else if (direction === 'top') rotationDeg = 90;
      else if (direction === 'left') rotationDeg = 0;
      else if (direction === 'right') rotationDeg = 180;
    }
  }

  const width = isHorizontal ? 87 : 62;
  const height = isHorizontal ? 68 : 81;

  // If claimed/called by another player in discard river (leaves ghost slot)
  if (isCalled && variant === 'discard') {
    return (
      <div
        data-region="table-tile-called"
        className={`relative select-none shrink-0 ${className}`}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          borderRadius: '5px',
          background: 'rgba(0, 0, 0, 0.16)',
          boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.35)',
          ...style,
        }}
      />
    );
  }

  return (
    <div
      data-region="table-tile"
      className={`relative select-none shrink-0 ${className}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        ...style,
      }}
    >
      {/* Contact shadow underneath */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: '-2px',
          bottom: '-4px',
          height: '10px',
          background: 'radial-gradient(closest-side, rgba(2, 6, 4, 0.5) 45%, rgba(2, 6, 4, 0))',
          pointerEvents: 'none',
        }}
      />

      {/* Last discard highlight glow */}
      {isLast && (
        <div
          style={{
            position: 'absolute',
            inset: '-3px',
            borderRadius: '8px',
            boxShadow:
              'rgba(212, 175, 106, 0.85) 0px 0px 0px 2px, rgba(212, 175, 106, 0.5) 0px 0px 16px',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />
      )}

      {/* 3D Texture Body */}
      <img
        alt=""
        src={
          isHorizontal
            ? '/table-v2/backs/jade/tile-flat-side.png'
            : '/table-v2/backs/jade/tile-flat.png'
        }
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          pointerEvents: 'none',
        }}
      />

      {/* Atlas Face */}
      <div
        style={{
          position: 'absolute',
          left: isHorizontal ? '25.5px' : '5px',
          top: isHorizontal ? '-15.5px' : '4px',
          width: isHorizontal ? '36px' : '52px',
          height: isHorizontal ? '74px' : '48px',
          transform: rotationDeg !== 0 ? `rotate(${rotationDeg}deg)` : undefined,
          filter:
            'drop-shadow(rgba(255, 255, 255, 0.5) 0px 1px 0px) drop-shadow(rgba(74, 59, 36, 0.28) 0px -0.6px 0.4px)',
          backgroundImage: "url('/tiles/atlas.webp')",
          backgroundSize: '3700% 100%',
          backgroundPosition: bgPos,
          backgroundRepeat: 'no-repeat',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};
