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

function resolveMediaSrc(clip: string): string {
  if (/^https?:\/\//i.test(clip)) return clip;
  return staticFile(`media/${clip}`);
}

/**
 * Supports two clean modes:
 * 1) rawFullScreen=true: plays the user's exact uploaded MP4 full-screen (1080x1920)
 *    with its own audio and ONLY optional minimal caption overlay (zero YKSide template design).
 * 2) Standard meme layout with a real backgroundClip video (never renders empty placeholder text boxes).
 */
export const FreeformMemeSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterP = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const punchFrame = Math.floor(durationInFrames * 0.45);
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

  // RAW FULL-SCREEN USER VIDEO MODE (zero YKSide branding/template)
  if (slide.rawFullScreen && slide.backgroundClip) {
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: '#000000',
          overflow: 'hidden',
        }}
      >
        <OffthreadVideo
          src={resolveMediaSrc(slide.backgroundClip)}
          muted={!slide.keepOriginalAudio}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
        {slide.topCaption && (
          <div
            style={{
              position: 'absolute',
              top: 150,
              left: 56,
              right: 56,
              backgroundColor: 'rgba(255, 255, 255, 0.94)',
              color: '#0A0A0C',
              borderRadius: 22,
              padding: '32px 36px',
              fontFamily: FONTS.body,
              fontSize: 44,
              fontWeight: 700,
              lineHeight: 1.24,
              textAlign: 'center',
              boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
              opacity: enterP,
            }}
          >
            {slide.topCaption}
          </div>
        )}
        {slide.punchline && (
          <div
            style={{
              position: 'absolute',
              bottom: 240,
              left: 64,
              right: 64,
              backgroundColor: 'rgba(10, 10, 14, 0.82)',
              color: '#FFFFFF',
              borderRadius: 18,
              padding: '22px 30px',
              fontFamily: FONTS.body,
              fontSize: 38,
              fontWeight: 600,
              lineHeight: 1.28,
              textAlign: 'center',
              opacity: punchP,
            }}
          >
            {slide.punchline}
          </div>
        )}
      </div>
    );
  }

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
      {slide.topCaption && (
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
      )}

      {slide.backgroundClip && (
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            height: 760,
            borderRadius: 24,
            backgroundColor: '#000000',
            border: '1.5px solid rgba(255,255,255,0.12)',
          }}
        >
          <OffthreadVideo
            src={resolveMediaSrc(slide.backgroundClip)}
            muted={!slide.keepOriginalAudio}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
          {slide.punchline && (
            <div
              style={{
                position: 'absolute',
                bottom: 32,
                left: 32,
                right: 32,
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                color: '#0A0A0C',
                borderRadius: 16,
                padding: '18px 26px',
                fontFamily: FONTS.body,
                fontSize: 34,
                fontWeight: 700,
                textAlign: 'center',
                opacity: punchP,
              }}
            >
              {slide.punchline}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
