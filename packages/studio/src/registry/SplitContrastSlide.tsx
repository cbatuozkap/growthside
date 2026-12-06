import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { DAY, NIGHT } from '../brand';
import { FONTS } from '../fonts';

type Props = {
  slide: Extract<DynamicSlide, { kind: 'split_contrast' }>;
  durationInFrames: number;
};

export const SplitContrastSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isNight = slide.theme === 'night';

  const headP = spring({ frame, fps, config: { damping: 18, stiffness: 130 } });
  const badP = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 18, stiffness: 130 } });
  const goodP = spring({
    frame: Math.max(0, frame - 26),
    fps,
    config: { damping: 16, stiffness: 140 },
  });
  const exit = interpolate(
    frame,
    [Math.max(1, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: isNight ? NIGHT.bg : DAY.bg,
        backgroundImage: isNight
          ? 'radial-gradient(circle, rgba(255,255,255,0.07) 1.3px, transparent 1.3px)'
          : 'radial-gradient(circle, rgba(10,30,72,0.13) 1.5px, transparent 1.5px)',
        backgroundSize: '34px 34px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 68px',
        gap: 34,
        opacity: exit,
      }}
    >
      <div
        style={{
          fontFamily: FONTS.display,
          fontSize: 64,
          fontWeight: 700,
          lineHeight: 1.08,
          letterSpacing: '-0.03em',
          color: isNight ? '#FFF' : DAY.ink,
          opacity: headP,
          transform: `translateY(${(1 - headP) * 28}px)`,
        }}
      >
        {slide.headline}
      </div>

      {/* Bad / Old Way */}
      <div
        style={{
          padding: '42px 40px',
          borderRadius: 28,
          backgroundColor: isNight ? 'rgba(239, 68, 68, 0.10)' : 'rgba(163, 33, 56, 0.08)',
          border: `1.5px solid ${isNight ? 'rgba(239, 68, 68, 0.35)' : 'rgba(163, 33, 56, 0.25)'}`,
          opacity: badP,
          transform: `translateY(${(1 - badP) * 34}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 20,
            fontWeight: 700,
            color: DAY.red,
            marginBottom: 14,
          }}
        >
          ✕ OLMUYOR
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 44,
            fontWeight: 700,
            color: isNight ? '#FFF' : DAY.ink,
            marginBottom: 10,
          }}
        >
          {slide.badLabel}
        </div>
        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: 28,
            fontStyle: 'italic',
            color: isNight ? NIGHT.muted : DAY.muted,
          }}
        >
          {slide.badSubtext}
        </div>
      </div>

      {/* Good / YKSide Way */}
      <div
        style={{
          padding: '42px 40px',
          borderRadius: 28,
          backgroundColor: isNight ? 'rgba(16, 185, 129, 0.12)' : DAY.surface,
          border: `2px solid ${DAY.emerald}`,
          boxShadow: '0 24px 60px rgba(15, 139, 101, 0.14)',
          opacity: goodP,
          transform: `translateY(${(1 - goodP) * 38}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 20,
            fontWeight: 700,
            color: DAY.emerald,
            marginBottom: 14,
          }}
        >
          ✓ YKSIDE İLE
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 44,
            fontWeight: 700,
            color: isNight ? '#FFF' : DAY.ink,
            marginBottom: 10,
          }}
        >
          {slide.goodLabel}
        </div>
        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: 28,
            color: isNight ? NIGHT.accentSoft : DAY.accent,
            fontWeight: 600,
          }}
        >
          {slide.goodSubtext}
        </div>
      </div>
    </div>
  );
};
