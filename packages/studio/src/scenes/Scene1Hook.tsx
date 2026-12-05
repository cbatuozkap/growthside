import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DAY } from '../brand';
import { FONTS } from '../fonts';

const TOPICS = ['Yazım Kuralları', 'TYT Sosyal', 'İnce Ezberler', 'Sınav Provası'];

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const eyebrowProgress = spring({
    frame,
    fps,
    config: { damping: 20, stiffness: 160 },
  });

  const line1 = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 18, stiffness: 130 },
  });

  const line2 = spring({
    frame: Math.max(0, frame - 16),
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const highlightWidth = interpolate(frame, [24, 44], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const subProgress = spring({
    frame: Math.max(0, frame - 34),
    fps,
    config: { damping: 20, stiffness: 110 },
  });

  const exitOpacity = interpolate(frame, [66, 78], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const exitY = interpolate(frame, [66, 78], [0, -36], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 84px',
        opacity: exitOpacity,
        transform: `translateY(${exitY}px)`,
      }}
    >
      {/* Top editorial tag */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 12,
          marginBottom: 42,
          opacity: eyebrowProgress,
          transform: `translateY(${(1 - eyebrowProgress) * 18}px)`,
        }}
      >
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: 999,
            backgroundColor: DAY.accent,
          }}
        />
        <span
          style={{
            fontFamily: FONTS.mono,
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: DAY.muted,
          }}
        >
          evet, biliyoruz.
        </span>
      </div>

      {/* Main editorial hook */}
      <div style={{ overflow: 'hidden', paddingBottom: 8 }}>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 76,
            fontWeight: 600,
            lineHeight: 1.08,
            letterSpacing: '-0.035em',
            color: DAY.ink,
            opacity: line1,
            transform: `translateY(${(1 - line1) * 70}px)`,
          }}
        >
          Matematik, fizik,
          <br />
          edebiyat derken
        </div>
      </div>

      <div style={{ overflow: 'hidden', marginTop: 18, paddingBottom: 14 }}>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 80,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: '-0.035em',
            color: DAY.ink,
            opacity: line2,
            transform: `translateY(${(1 - line2) * 75}px)`,
          }}
        >
          <span style={{ position: 'relative', display: 'inline-block' }}>
            <span
              style={{
                position: 'absolute',
                left: -6,
                right: -6,
                bottom: 6,
                height: 24,
                backgroundColor: 'rgba(64, 83, 214, 0.22)',
                borderRadius: 6,
                width: `${highlightWidth}%`,
                zIndex: 0,
              }}
            />
            <span style={{ position: 'relative', zIndex: 1, color: DAY.accent }}>
              ince ezberlere
            </span>
          </span>
          <br />
          vakit kalmıyor.
        </div>
      </div>

      {/* Subtle topic pills */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 14,
          marginTop: 56,
          opacity: subProgress,
          transform: `translateY(${(1 - subProgress) * 26}px)`,
        }}
      >
        {TOPICS.map((topic, idx) => {
          const itemP = spring({
            frame: Math.max(0, frame - 36 - idx * 4),
            fps,
            config: { damping: 18, stiffness: 140 },
          });
          return (
            <div
              key={topic}
              style={{
                padding: '14px 24px',
                borderRadius: 999,
                backgroundColor: DAY.surface,
                border: `1.5px solid ${DAY.line}`,
                fontFamily: FONTS.body,
                fontSize: 25,
                fontWeight: 500,
                color: DAY.ink,
                boxShadow: '0 8px 24px rgba(10, 30, 72, 0.06)',
                opacity: itemP,
                transform: `translateY(${(1 - itemP) * 16}px)`,
              }}
            >
              {topic}
            </div>
          );
        })}
      </div>
    </div>
  );
};
