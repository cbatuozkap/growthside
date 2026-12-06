import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { DAY } from '../brand';
import { FONTS } from '../fonts';

type Props = {
  slide: Extract<DynamicSlide, { kind: 'capsule_swipe' }>;
  durationInFrames: number;
};

export const CapsuleSwipeSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterP = spring({ frame, fps, config: { damping: 18, stiffness: 130 } });
  const swipeStart = Math.floor(durationInFrames * 0.42);
  const swipeEnd = Math.floor(durationInFrames * 0.72);
  const dir = slide.swipeDirection === 'right' ? 1 : -1;
  const swipeX = interpolate(frame, [swipeStart, swipeEnd], [0, dir * 130], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const swipeRot = interpolate(frame, [swipeStart, swipeEnd], [0, dir * 6], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const barFill = interpolate(frame, [10, Math.floor(durationInFrames * 0.65)], [0, slide.progressPct], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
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
        backgroundColor: DAY.bg,
        backgroundImage:
          'radial-gradient(70% 45% at 84% 6%, rgba(64, 83, 214, 0.12), transparent 68%), radial-gradient(circle, rgba(10, 30, 72, 0.14) 1.5px, transparent 1.5px)',
        backgroundSize: '100% 100%, 34px 34px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 68px',
        gap: 38,
        opacity: enterP * exit,
      }}
    >
      <div>
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 21,
            fontWeight: 600,
            letterSpacing: '0.16em',
            color: DAY.accent,
            marginBottom: 14,
          }}
        >
          {slide.eyebrow}
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.08,
            color: DAY.ink,
          }}
        >
          {slide.headline}
        </div>
      </div>

      {/* Swipeable Capsule Card */}
      <div
        style={{
          backgroundColor: DAY.surface,
          borderRadius: 34,
          padding: '48px 42px',
          border: `1.5px solid ${DAY.line}`,
          boxShadow: '0 32px 80px rgba(10, 30, 72, 0.14)',
          transform: `translateX(${swipeX}px) rotate(${swipeRot}deg)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 22,
          }}
        >
          <span
            style={{
              padding: '7px 16px',
              borderRadius: 999,
              backgroundColor: DAY.bgSoft,
              fontFamily: FONTS.mono,
              fontSize: 17,
              fontWeight: 600,
              color: DAY.accent,
            }}
          >
            {slide.cardTopic}
          </span>
          {frame >= swipeStart + 6 && (
            <span
              style={{
                padding: '7px 16px',
                borderRadius: 999,
                backgroundColor:
                  slide.swipeDirection === 'right'
                    ? 'rgba(15, 139, 101, 0.14)'
                    : 'rgba(163, 33, 56, 0.12)',
                color: slide.swipeDirection === 'right' ? DAY.emerald : DAY.red,
                fontFamily: FONTS.mono,
                fontSize: 17,
                fontWeight: 700,
              }}
            >
              {slide.swipeDirection === 'right' ? 'BİLİYORUM ✓' : 'TEKRAR ET'}
            </span>
          )}
        </div>

        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 44,
            fontWeight: 700,
            lineHeight: 1.2,
            color: DAY.ink,
          }}
        >
          {slide.cardQuestion}
        </div>
      </div>

      {/* Progress Map Bar */}
      <div
        style={{
          backgroundColor: DAY.surface,
          borderRadius: 24,
          padding: '28px 32px',
          border: `1.5px solid ${DAY.line}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: 14,
            fontFamily: FONTS.mono,
            fontSize: 19,
            fontWeight: 600,
            color: DAY.ink,
          }}
        >
          <span>{slide.progressStage}</span>
          <span>%{Math.round(barFill)}</span>
        </div>
        <div style={{ height: 12, borderRadius: 99, backgroundColor: DAY.bgSoft, overflow: 'hidden' }}>
          <div
            style={{
              height: '100%',
              width: `${barFill}%`,
              backgroundColor: DAY.accent,
              borderRadius: 99,
            }}
          />
        </div>
      </div>
    </div>
  );
};
