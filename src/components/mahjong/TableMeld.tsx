import React from 'react';
import type { Meld } from '../../lib/mahjong/types';
import { getTileAtlasPosition, normalizeTileKey } from './AtlasTile';

export const TILE_DIMS = {
  w: 62,
  faceH: 56,
  h: 81,
  swW: 87,
  swFaceH: 43,
  swH: 68,
} as const;

export interface TableTileProps {
  tile: string;
  orient?: number; // 0, 90, 180, 270
  faceDown?: boolean;
  lifted?: boolean;
  glow?: boolean;
  dimmed?: boolean;
  isLast?: boolean;
  x?: number;
  y?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 3D flat table tile matching riichimahjong.com flat tiles exactly.
 */
export const TableTile: React.FC<TableTileProps> = ({
  tile,
  orient = 0,
  faceDown = false,
  lifted = false,
  glow = false,
  dimmed = false,
  isLast = false,
  x,
  y,
  className = '',
  style = {},
}) => {
  const isSideways = orient === 90 || orient === 270;
  const m = isSideways ? TILE_DIMS.swW : TILE_DIMS.w; // 87 or 62
  const b = isSideways ? TILE_DIMS.swFaceH : TILE_DIMS.faceH; // 43 or 56
  const h = isSideways ? TILE_DIMS.swH : TILE_DIMS.h; // 68 or 81
  const S = isSideways ? 36 : 52;
  const I = isSideways ? 74 : 48;

  const bgImg = isSideways
    ? '/table-v2/backs/jade/tile-flat-side.png'
    : '/table-v2/backs/jade/tile-flat.png';

  const normKey = normalizeTileKey(tile);
  const bgPos = getTileAtlasPosition(normKey);

  const leftPos = (m - S) / 2;
  const topPos = (b - I) / 2;
  const k = Math.round((h - b) / 3);

  const containerStyle: React.CSSProperties = {
    position: 'absolute',
    left: x !== undefined ? `${x}px` : undefined,
    top: y !== undefined ? `${y}px` : undefined,
    width: `${m}px`,
    height: `${h}px`,
    zIndex: (lifted ? 900 : 500) + (y !== undefined ? Math.round(y) : 0),
    filter: [
      dimmed ? 'brightness(0.7)' : '',
      lifted ? 'drop-shadow(0 7px 6px rgba(3,10,6,0.55))' : '',
    ]
      .filter(Boolean)
      .join(' ') || undefined,
    pointerEvents: 'none',
    ...style,
  };

  return (
    <div data-region="table-tile" className={`select-none ${className}`} style={containerStyle}>
      {/* Contact shadow underneath */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: '-2px',
          bottom: '-4px',
          height: '10px',
          background: 'radial-gradient(closest-side, rgba(2,6,4,0.5) 45%, rgba(2,6,4,0))',
          pointerEvents: 'none',
        }}
      />

      {/* Glow highlight */}
      {(glow || isLast) && (
        <div
          style={{
            position: 'absolute',
            inset: '-3px',
            borderRadius: '8px',
            boxShadow: '0 0 0 2px rgba(212,175,106,0.85), 0 0 16px rgba(212,175,106,0.5)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* 3D Flat Tile Body Texture */}
      <img
        src={bgImg}
        alt=""
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          pointerEvents: 'none',
        }}
      />

      {faceDown ? (
        /* Concealed / Flat face down tile (Ankan) */
        <div
          style={{
            position: 'absolute',
            inset: 0,
            WebkitMaskImage: `url("${bgImg}")`,
            maskImage: `url("${bgImg}")`,
            WebkitMaskSize: '100% 100%',
            maskSize: '100% 100%',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
            background: `linear-gradient(180deg, #bfb49e ${((b + k) / h) * 100}%, #b1a68f ${(
              (b + (h - b) * 0.32) /
              h
            ) * 100}%, #a1947c ${((b + (h - b) * 0.58) / h) * 100}%, #97886f ${(
              (b + (h - b) * 0.78) /
              h
            ) * 100}%, #857b64 ${((b + (h - b) * 0.93) / h) * 100}%, #6f6654 100%)`,
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: `${m}px`,
              height: `${b + k}px`,
              borderRadius: '5px',
              background: 'linear-gradient(180deg, #33503a 0%, #294032 100%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: `${m}px`,
              height: `${b}px`,
              borderRadius: '5px',
              background:
                'linear-gradient(180deg, #5b8262 0%, #4f7456 56%, #476a4c 88%, #416349 100%)',
            }}
          />
        </div>
      ) : (
        /* Tile Face with Atlas sprite */
        <div
          style={{
            position: 'absolute',
            left: `${leftPos}px`,
            top: `${topPos}px`,
            width: `${S}px`,
            height: `${I}px`,
            transform: `rotate(${orient}deg)`,
            filter:
              'drop-shadow(0 1px 0 rgba(255,255,255,0.5)) drop-shadow(0 -0.6px 0.4px rgba(74,59,36,0.28))',
            backgroundImage: "url('/tiles/atlas.webp')",
            backgroundSize: '3700% 100%',
            backgroundPosition: bgPos,
            backgroundRepeat: 'no-repeat',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
};

export interface FormattedMeld {
  tiles: string[];
  rotatedIndex: number;
  faceDown: number[];
  stackedIndex: number;
}

/**
 * Formats a meld according to Japanese Riichi Mahjong standards:
 * - Kamicha call (left): rotated tile at index 0
 * - Toimen call (across): rotated tile at index 1
 * - Shimocha call (right): rotated tile at index n - 1 (last)
 * - Ankan: tiles 0 and 3 are face down
 * - Kakan: 4th tile is stacked above the rotated tile
 */
export function formatMeld(meld: Meld, ownerSeat: number): FormattedMeld {
  const n = meld.tiles.length;

  if (meld.type === 'ankan' || meld.direction === 'self') {
    return {
      tiles: [...meld.tiles],
      rotatedIndex: -1,
      faceDown: [0, n - 1],
      stackedIndex: -1,
    };
  }

  let relFrom = 3;
  if (meld.direction === 'kamicha' || meld.fromSeat === 3) {
    relFrom = 3;
  } else if (meld.direction === 'toimen' || meld.fromSeat === 2) {
    relFrom = 2;
  } else if (meld.direction === 'shimocha' || meld.fromSeat === 1) {
    relFrom = 1;
  }

  const calledTile = meld.calledTile ? normalizeTileKey(meld.calledTile) : '';
  let remainingTiles = [...meld.tiles];
  let calledIdx = -1;
  if (calledTile) {
    calledIdx = remainingTiles.findIndex((t) => normalizeTileKey(t) === calledTile);
  }
  const calledTileItem = calledIdx >= 0 ? remainingTiles.splice(calledIdx, 1)[0] : remainingTiles[0];

  if (meld.type === 'kakan') {
    const rotIdx = relFrom === 3 ? 0 : relFrom === 2 ? 1 : 2;
    const addedTile = remainingTiles[remainingTiles.length - 1];
    const otherTiles = remainingTiles.slice(0, remainingTiles.length - 1);
    otherTiles.splice(rotIdx, 0, calledTileItem);
    return {
      tiles: [...otherTiles, addedTile],
      rotatedIndex: rotIdx,
      faceDown: [],
      stackedIndex: n - 1,
    };
  }

  const rotIdx = relFrom === 3 ? 0 : relFrom === 2 ? 1 : n - 1;
  remainingTiles.splice(rotIdx, 0, calledTileItem);
  return {
    tiles: remainingTiles,
    rotatedIndex: rotIdx,
    faceDown: [],
    stackedIndex: -1,
  };
}

export interface MeldHorizontalProps {
  melds: Meld[];
  owner: number; // 0 for player, 2 for toimen
  anchorX: number;
  y: number;
  align?: 'left' | 'right';
  scale?: number; // default 0.78
  orient?: number; // 0 for player, 180 for toimen
}

/**
 * Horizontal meld row matching riichimahjong.com function k(e).
 * Used for Seat 0 (bottom player) and Seat 2 (top player).
 */
export const MeldHorizontal: React.FC<MeldHorizontalProps> = ({
  melds,
  owner,
  anchorX,
  y,
  align = 'left',
  scale = 0.78,
  orient = 0,
}) => {
  if (!melds || melds.length === 0) return null;

  const formatted = melds.map((m) => formatMeld(m, owner));

  // Compute width of each meld: tileCount * (62 + 3) - 3 + (hasRotated ? 87 - 62 : 0)
  const meldWidths = formatted.map((fm) => {
    const tileCount = fm.tiles.length - (fm.stackedIndex >= 0 ? 1 : 0);
    const hasRotated = fm.rotatedIndex >= 0;
    return tileCount * (62 + 3) - 3 + (hasRotated ? 87 - 62 : 0);
  });

  const totalWidth = meldWidths.reduce((acc, w) => acc + w + 12, -12);
  const leftPos = align === 'left' ? anchorX : anchorX - totalWidth * scale;

  let meldLeft = 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: `${leftPos}px`,
        top: `${y}px`,
        width: `${totalWidth}px`,
        height: '81px',
        transform: `scale(${scale})`,
        transformOrigin: 'top left',
        pointerEvents: 'none',
        zIndex: 90,
      }}
    >
      {formatted.map((fm, mIdx) => {
        const xOffset = meldLeft;
        meldLeft += meldWidths[mIdx] + 12;

        let curX = xOffset;
        let rotTileX = xOffset;
        const sidewaysY = 81 - 68; // 13px down so bottom edge lines up
        const rotatedOrient = (orient + 90) % 360;

        return (
          <React.Fragment key={mIdx}>
            {fm.tiles.map((tile, tIdx) => {
              if (tIdx === fm.stackedIndex) {
                return (
                  <TableTile
                    key={`stacked-${mIdx}-${tIdx}`}
                    tile={tile}
                    orient={rotatedOrient}
                    x={rotTileX}
                    y={sidewaysY - 32}
                    lifted={true}
                  />
                );
              }

              const isRot = tIdx === fm.rotatedIndex;
              if (isRot) {
                rotTileX = curX;
              }

              const tileEl = (
                <TableTile
                  key={`tile-${mIdx}-${tIdx}`}
                  tile={tile}
                  orient={isRot ? rotatedOrient : orient}
                  faceDown={fm.faceDown.includes(tIdx)}
                  x={curX}
                  y={isRot ? sidewaysY : 0}
                />
              );

              curX += (isRot ? 87 : 62) + 3;
              return tileEl;
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export interface MeldVerticalProps {
  melds: Meld[];
  owner: number; // 1 for shimocha, 3 for kamicha
  x: number;
  anchorY: number;
  grow: 'up' | 'down';
  orient: number; // 270 for shimocha, 90 for kamicha
  scale?: number; // default 0.75
  tiltDeg?: number; // perspective tilt matching 3D table rails
}

/**
 * Vertical melds column matching riichimahjong.com function S(e).
 * Used for Seat 1 (right player) and Seat 3 (left player).
 */
export const MeldVertical: React.FC<MeldVerticalProps> = ({
  melds,
  owner,
  x,
  anchorY,
  grow,
  orient,
  scale = 0.75,
  tiltDeg = 0,
}) => {
  if (!melds || melds.length === 0) return null;

  const formatted = melds.map((m) => formatMeld(m, owner));

  // Compute height of each meld:
  // for each non-stacked tile: t += isRotated ? 70 : 50;
  // last tile adds: lastIsRotated ? 81 - 70 : 68 - 50
  const meldHeights = formatted.map((fm) => {
    let t = 0;
    fm.tiles.forEach((_, idx) => {
      if (idx !== fm.stackedIndex) {
        t += idx === fm.rotatedIndex ? 70 : 50;
      }
    });
    const lastIdx = fm.tiles.length - 1;
    const lastIsRot = lastIdx === fm.rotatedIndex;
    return t + (lastIsRot ? 81 - 70 : 68 - 50);
  });

  const totalHeight = meldHeights.reduce((acc, h) => acc + h + 16, -16);
  const topPos = grow === 'down' ? anchorY : anchorY - scale * totalHeight;
  const effectiveX =
    tiltDeg > 0 && grow === 'up'
      ? x - (topPos - 160) * Math.sin((tiltDeg * Math.PI) / 180)
      : x;

  let meldTop = 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: `${effectiveX}px`,
        top: `${topPos}px`,
        width: '87px',
        transform: tiltDeg ? `rotate(${tiltDeg}deg) scale(${scale})` : `scale(${scale})`,
        transformOrigin: 'top left',
        pointerEvents: 'none',
        zIndex: 90,
      }}
    >
      {formatted.map((fm, mIdx) => {
        let curY = meldTop;
        meldTop += meldHeights[mIdx] + 16;
        let stackBaseY = curY;

        return (
          <React.Fragment key={mIdx}>
            {fm.tiles.map((tile, tIdx) => {
              if (tIdx === fm.stackedIndex) {
                return (
                  <TableTile
                    key={`stacked-${mIdx}-${tIdx}`}
                    tile={tile}
                    orient={0}
                    x={(87 - 62) / 2 + 16}
                    y={stackBaseY - 14}
                    lifted={true}
                  />
                );
              }

              const isRot = tIdx === fm.rotatedIndex;
              if (isRot) {
                stackBaseY = curY;
              }

              const tileEl = (
                <TableTile
                  key={`tile-${mIdx}-${tIdx}`}
                  tile={tile}
                  orient={isRot ? 0 : orient}
                  faceDown={fm.faceDown.includes(tIdx)}
                  x={isRot ? (87 - 62) / 2 : 0}
                  y={curY}
                />
              );

              curY += isRot ? 70 : 50;
              return tileEl;
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
};

