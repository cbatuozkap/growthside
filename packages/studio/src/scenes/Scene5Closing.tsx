import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { NIGHT } from '../brand';
import { FONTS } from '../fonts';

const PLATFORMS = [
  { label: 'Chrome Eklentisi', status: 'AKTİF', live: true },
  { label: 'Web Çalışma Odaları', status: 'AKTİF', live: true },
  { label: 'Mobil Uygulama', status: 'YOLDA', live: false },
];

export const Scene5Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const brandP = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  const ctaP = spring({
    frame: Math.max(0, frame - 34),
    fps,
    config: { damping: 18, stiffness: 110 },
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0 72px',
        textAlign: 'center',
      }}
    >
      {/* Platform unification pills */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          width: '100%',
          maxWidth: 740,
          marginBottom: 88,
        }}
      >
        {PLATFORMS.map((item, idx) => {
          const p = spring({
            frame: Math.max(0, frame - idx * 6),
            fps,
            config: { damping: 18, stiffness: 140 },
          });
          return (
            <div
              key={item.label}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '22px 32px',
                borderRadius: 20,
                backgroundColor: item.live
                  ? 'rgba(255,255,255,0.06)'
                  : 'rgba(255,255,255,0.025)',
                border: item.live
                  ? '1.5px solid rgba(165, 180, 252, 0.25)'
                  : `1px solid ${NIGHT.line}`,
                opacity: p,
                transform: `translateY(${(1 - p) * 26}px)`,
              }}
            >
              <span
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 32,
                  fontWeight: 600,
                  color: item.live ? '#FFFFFF' : NIGHT.muted,
                }}
              >
                {item.label}
              </span>
              <span
                style={{
                  padding: '6px 16px',
                  borderRadius: 999,
                  backgroundColor: item.live
                    ? 'rgba(16, 185, 129, 0.16)'
                    : 'rgba(255,255,255,0.06)',
                  color: item.live ? NIGHT.emerald : NIGHT.muted,
                  fontFamily: FONTS.mono,
                  fontSize: 17,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                }}
              >
                {item.status}
              </span>
            </div>
          );
        })}
      </div>

      {/* Main Brand Wordmark */}
      <div
        style={{
          opacity: brandP,
          transform: `translateY(${(1 - brandP) * 34}px) scale(${0.94 + brandP * 0.06})`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 22,
            letterSpacing: '0.18em',
            color: NIGHT.accentSoft,
            marginBottom: 18,
          }}
        >
          TEK HESAP · TAM YANINDA
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 132,
            fontWeight: 700,
            letterSpacing: '-0.045em',
            lineHeight: 1,
            color: '#FFFFFF',
          }}
        >
          YKSide<span style={{ color: NIGHT.accent }}>.</span>
        </div>
      </div>

      {/* URL + understated closing */}
      <div
        style={{
          marginTop: 46,
          opacity: ctaP,
          transform: `translateY(${(1 - ctaP) * 20}px)`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18,
        }}
      >
        <div
          style={{
            padding: '16px 38px',
            borderRadius: 999,
            backgroundColor: '#FFFFFF',
            color: '#0A1E48',
            fontFamily: FONTS.mono,
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: '0.02em',
          }}
        >
          ykside.com.tr
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 34,
            fontWeight: 500,
            color: NIGHT.muted,
          }}
        >
          Denemelisin.
        </div>
      </div>
    </div>
  );
};
