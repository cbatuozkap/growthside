import React from 'react';
import {
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { DAY, NIGHT } from '../brand';
import { FONTS } from '../fonts';

type Props = {
  slide: Extract<DynamicSlide, { kind: 'product_spotlight' }>;
  durationInFrames: number;
};

/**
 * Showcases a REAL captured screenshot from live ykside.com.tr or /odak
 * inside a crisp kinetic frame matching YKSide's authentic dot-grid editorial identity.
 */
export const ProductSpotlightSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isNight = slide.theme === 'night';

  const enterP = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const cardP = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 17, stiffness: 110 },
  });
  const exitOpacity = interpolate(
    frame,
    [Math.max(1, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );
  // Subtle Ken Burns motion on the real product image
  const imgScale = interpolate(frame, [0, durationInFrames], [1.0, 1.06], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: isNight ? NIGHT.bg : '#ECEFF5',
        backgroundImage: isNight
          ? 'radial-gradient(65% 42% at 75% 18%, rgba(99, 102, 241, 0.22), transparent 65%), radial-gradient(circle, rgba(255, 255, 255, 0.08) 1.3px, transparent 1.3px)'
          : 'radial-gradient(70% 40% at 85% 8%, rgba(70, 93, 255, 0.12), transparent 65%), radial-gradient(circle, rgba(12, 27, 68, 0.13) 1.4px, transparent 1.4px)',
        backgroundSize: '100% 100%, 34px 34px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 64px',
        gap: 34,
        opacity: exitOpacity,
      }}
    >
      {/* Editorial Header */}
      <div
        style={{
          opacity: enterP,
          transform: `translateY(${(1 - enterP) * 28}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: '0.18em',
            color: isNight ? '#818CF8' : '#465DFF',
            marginBottom: 14,
            textTransform: 'uppercase',
          }}
        >
          {slide.eyebrow}
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 66,
            fontWeight: 700,
            lineHeight: 1.06,
            letterSpacing: '-0.035em',
            color: isNight ? '#F8FAFC' : '#0C1B44',
          }}
        >
          {slide.headline}
        </div>
        {slide.subtext && (
          <div
            style={{
              marginTop: 16,
              fontFamily: FONTS.body,
              fontSize: 30,
              lineHeight: 1.35,
              color: isNight ? NIGHT.muted : DAY.muted,
            }}
          >
            {slide.subtext}
          </div>
        )}
      </div>

      {/* Real Captured YKSide Product Frame */}
      <div
        style={{
          position: 'relative',
          borderRadius: 28,
          overflow: 'hidden',
          border: isNight
            ? '1.5px solid rgba(255, 255, 255, 0.14)'
            : '1.5px solid rgba(12, 27, 68, 0.14)',
          boxShadow: isNight
            ? '0 36px 90px rgba(0, 0, 0, 0.65)'
            : '0 32px 84px rgba(12, 27, 68, 0.16)',
          backgroundColor: isNight ? '#0B0E17' : '#FFFFFF',
          opacity: cardP,
          transform: `translateY(${(1 - cardP) * 44}px) scale(${0.96 + cardP * 0.04})`,
        }}
      >
        {/* Minimal macOS/Browser chrome strip */}
        <div
          style={{
            height: 44,
            padding: '0 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: isNight ? '#111827' : '#F8FAFC',
            borderBottom: isNight
              ? '1px solid rgba(255,255,255,0.08)'
              : '1px solid rgba(12,27,68,0.08)',
          }}
        >
          <div style={{ display: 'flex', gap: 8 }}>
            <span style={{ width: 11, height: 11, borderRadius: 99, backgroundColor: '#EF4444', opacity: 0.75 }} />
            <span style={{ width: 11, height: 11, borderRadius: 99, backgroundColor: '#F59E0B', opacity: 0.75 }} />
            <span style={{ width: 11, height: 11, borderRadius: 99, backgroundColor: '#10B981', opacity: 0.75 }} />
          </div>
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 16,
              color: isNight ? NIGHT.muted : DAY.muted,
            }}
          >
            {slide.assetFile.includes('odak') ? 'ykside.com.tr/odak' : 'ykside.com.tr'}
          </div>
          <div style={{ width: 42 }} />
        </div>

        <div
          style={{
            width: '100%',
            height: 560,
            overflow: 'hidden',
            position: 'relative',
            backgroundColor: isNight ? '#0B0E17' : '#ECEFF5',
          }}
        >
          <Img
            src={staticFile(`product/${slide.assetFile}`)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              objectPosition: 'center center',
              transform: `scale(${imgScale})`,
            }}
          />
        </div>
      </div>

      {/* Subtle Bottom Callout Pill */}
      {slide.calloutPill && (
        <div style={{ display: 'flex', justifyContent: 'center', opacity: cardP }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              padding: '14px 28px',
              borderRadius: 999,
              backgroundColor: isNight ? 'rgba(99, 102, 241, 0.16)' : '#0C1B44',
              border: isNight ? '1px solid rgba(129, 140, 248, 0.35)' : 'none',
              color: '#FFFFFF',
              fontFamily: FONTS.mono,
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: '0.04em',
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 99,
                backgroundColor: isNight ? '#34D399' : '#6F87FF',
              }}
            />
            {slide.calloutPill}
          </div>
        </div>
      )}
    </div>
  );
};
