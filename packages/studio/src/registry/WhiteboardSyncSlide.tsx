import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { NIGHT } from '../brand';
import { FONTS } from '../fonts';

type Props = {
  slide: Extract<DynamicSlide, { kind: 'whiteboard_sync' }>;
  durationInFrames: number;
};

export const WhiteboardSyncSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterP = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const exit = interpolate(
    frame,
    [Math.max(1, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  const stroke1 = interpolate(frame, [10, Math.floor(durationInFrames * 0.52)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const stroke2 = interpolate(frame, [24, Math.floor(durationInFrames * 0.72)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: NIGHT.bg,
        backgroundImage:
          'radial-gradient(65% 42% at 75% 18%, rgba(99, 102, 241, 0.18), transparent 65%), radial-gradient(circle, rgba(255, 255, 255, 0.08) 1.3px, transparent 1.3px)',
        backgroundSize: '100% 100%, 34px 34px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 64px',
        opacity: enterP * exit,
        transform: `translateY(${(1 - enterP) * 36}px)`,
      }}
    >
      <div
        style={{
          fontFamily: FONTS.mono,
          fontSize: 21,
          fontWeight: 600,
          letterSpacing: '0.16em',
          color: NIGHT.accentSoft,
          marginBottom: 16,
        }}
      >
        {slide.eyebrow}
      </div>
      <div
        style={{
          fontFamily: FONTS.display,
          fontSize: 62,
          fontWeight: 700,
          lineHeight: 1.08,
          letterSpacing: '-0.03em',
          color: '#FFFFFF',
          marginBottom: 36,
        }}
      >
        {slide.headline}
      </div>

      <div
        style={{
          height: 760,
          borderRadius: 34,
          backgroundColor: '#0B1221',
          border: `1.5px solid ${NIGHT.line}`,
          backgroundImage:
            'radial-gradient(circle, rgba(255,255,255,0.12) 1.5px, transparent 1.5px)',
          backgroundSize: '34px 34px',
          boxShadow: '0 36px 90px rgba(0, 0, 0, 0.6)',
          padding: 34,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 26,
          }}
        >
          <div style={{ display: 'flex', gap: 10 }}>
            {['Kalem', 'Silgi', 'Metin', 'Ctrl+V'].map((t, i) => (
              <span
                key={t}
                style={{
                  padding: '9px 16px',
                  borderRadius: 12,
                  backgroundColor: i === 0 ? NIGHT.accent : 'rgba(255,255,255,0.07)',
                  color: '#FFF',
                  fontFamily: FONTS.mono,
                  fontSize: 17,
                  fontWeight: 600,
                }}
              >
                {t}
              </span>
            ))}
          </div>
          <span style={{ fontFamily: FONTS.mono, fontSize: 19, color: NIGHT.emerald }}>
            SENKRON
          </span>
        </div>

        <svg viewBox="0 0 880 580" style={{ width: '100%', height: 580 }}>
          <polygon
            points="170,460 700,460 440,120"
            fill="rgba(255,255,255,0.03)"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <text x="430" y="96" fill="#E2E8F0" fontSize="28" fontFamily="JetBrains Mono">
            A
          </text>
          <text x="132" y="476" fill="#E2E8F0" fontSize="28" fontFamily="JetBrains Mono">
            B
          </text>
          <text x="716" y="476" fill="#E2E8F0" fontSize="28" fontFamily="JetBrains Mono">
            C
          </text>

          <line
            x1="440"
            y1="120"
            x2="440"
            y2={120 + 340 * stroke1}
            stroke="#818CF8"
            strokeWidth="5"
            strokeDasharray="12 10"
            strokeLinecap="round"
          />
          {stroke1 > 0.85 && (
            <path d="M 440 432 L 468 432 L 468 460" fill="none" stroke="#818CF8" strokeWidth="4" />
          )}

          <path
            d="M 225 460 A 56 56 0 0 0 206 416"
            fill="none"
            stroke="#F6C270"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray="120"
            strokeDashoffset={120 * (1 - stroke2)}
          />
          <text
            x="244"
            y="436"
            fill="#F6C270"
            fontSize="34"
            fontWeight="700"
            fontFamily="JetBrains Mono"
            opacity={stroke2}
          >
            {slide.annotationText}
          </text>

          <g transform={`translate(454, ${120 + 330 * stroke1 - 16})`}>
            <rect x="0" y="0" width="110" height="36" rx="18" fill="#6366F1" />
            <text x="20" y="24" fill="#FFF" fontSize="18" fontFamily="Inter" fontWeight="600">
              {slide.userA}
            </text>
          </g>

          <g
            transform={`translate(${210 + 40 * stroke2}, ${380 - 20 * stroke2})`}
            opacity={Math.min(1, stroke2 * 2)}
          >
            <rect x="0" y="0" width="114" height="36" rx="18" fill="#D97706" />
            <text x="18" y="24" fill="#FFF" fontSize="18" fontFamily="Inter" fontWeight="600">
              {slide.userB}
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
};
