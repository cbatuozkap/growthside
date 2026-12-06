import React from 'react';
import {
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { FONTS } from '../fonts';

type Props = {
  slide: Extract<DynamicSlide, { kind: 'freeform_meme' }>;
  durationInFrames: number;
};

/**
 * Intentionally unbranded / raw meme-style layout:
 * Classic crisp top caption strip + centered high-contrast visual card +
 * optional delayed punchline + minimal understated YKSide sign-off.
 */
export const FreeformMemeSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterP = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const punchFrame = Math.floor(durationInFrames * 0.48);
  const punchP = spring({
    frame: Math.max(0, frame - punchFrame),
    fps,
    config: { damping: 15, stiffness: 180 },
  });
  const exitOpacity = interpolate(
    frame,
    [Math.max(1, durationInFrames - 6), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: '#0A0A0C',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 64px',
        gap: 28,
        opacity: enterP * exitOpacity,
      }}
    >
      {/* Classic crisp meme top caption box */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          color: '#0A0A0C',
          borderRadius: 24,
          padding: '40px 38px',
          fontFamily: FONTS.body,
          fontSize: 48,
          fontWeight: 700,
          lineHeight: 1.22,
          letterSpacing: '-0.02em',
          textAlign: 'center',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        }}
      >
        {slide.topCaption}
      </div>

      {/* Centered reaction / visual stage (supports real B-roll / meme video clips!) */}
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          height: 620,
          borderRadius: 24,
          background:
            'radial-gradient(circle at 50% 40%, rgba(255,255,255,0.08), transparent 65%), #141418',
          border: '1.5px solid rgba(255,255,255,0.12)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 44,
          textAlign: 'center',
          gap: 28,
        }}
      >
        {slide.backgroundClip && (
          <OffthreadVideo
            src={staticFile(`media/${slide.backgroundClip}`)}
            muted
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: 0.72,
            }}
          />
        )}
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            fontFamily: FONTS.display,
            fontSize: 52,
            fontWeight: 600,
            color: '#F4F4F5',
            lineHeight: 1.18,
            textShadow: slide.backgroundClip ? '0 4px 24px rgba(0,0,0,0.85)' : 'none',
          }}
        >
          {slide.visualLabel}
        </div>

        {slide.punchline && frame >= punchFrame && (
          <div
            style={{
              padding: '20px 32px',
              borderRadius: 16,
              backgroundColor: '#FFFFFF',
              color: '#0A0A0C',
              fontFamily: FONTS.display,
              fontSize: 40,
              fontWeight: 700,
              transform: `scale(${0.9 + punchP * 0.1})`,
              opacity: punchP,
            }}
          >
            {slide.punchline}
          </div>
        )}
      </div>

      {/* Minimal understated sign-off */}
      {slide.minimalSignoff && (
        <div
          style={{
            textAlign: 'center',
            fontFamily: FONTS.mono,
            fontSize: 24,
            color: 'rgba(255,255,255,0.55)',
            letterSpacing: '0.06em',
          }}
        >
          {slide.minimalSignoff}
        </div>
      )}
    </div>
  );
};
