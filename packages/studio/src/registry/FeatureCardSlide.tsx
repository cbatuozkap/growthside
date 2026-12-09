import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { DAY, NIGHT } from '../brand';
import { FONTS } from '../fonts';

type Props = {
  slide: Extract<DynamicSlide, { kind: 'feature_card' }>;
  durationInFrames: number;
};

/**
 * Purpose-built YKSide editorial UI cards for extension features:
 * - mantar_pano (ruled notebook / pinned formula board)
 * - deneme_arsivi (TYT/AYT net progression chart + AI analysis)
 * - zincir (28-day study streak heatmap + journal note)
 * - progress_map (Isınma → Gelişim → Sınav Provası 3-stage rail)
 */
export const FeatureCardSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isNight = slide.theme === 'night';

  const enterP = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const exitOpacity = interpolate(
    frame,
    [Math.max(1, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  const renderVisualBody = () => {
    if (slide.featureVariant === 'mantar_pano') {
      return (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 20,
          }}
        >
          {slide.items.slice(0, 4).map((item, idx) => {
            const sp = spring({
              frame: Math.max(0, frame - 8 - idx * 6),
              fps,
              config: { damping: 16, stiffness: 140 },
            });
            const tilt = idx % 2 === 0 ? -1.4 : 1.4;
            return (
              <div
                key={idx}
                style={{
                  backgroundColor: idx === 0 ? '#FEF9E7' : '#FFFFFF',
                  backgroundImage:
                    'repeating-linear-gradient(transparent, transparent 34px, rgba(12, 27, 68, 0.06) 35px)',
                  borderRadius: 22,
                  padding: '28px 26px',
                  border: '1.5px solid rgba(12, 27, 68, 0.12)',
                  boxShadow: '0 18px 44px rgba(12, 27, 68, 0.10)',
                  transform: `translateY(${(1 - sp) * 32}px) rotate(${tilt}deg)`,
                  opacity: sp,
                }}
              >
                <div
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 99,
                    backgroundColor: idx === 0 ? '#465DFF' : '#0C1B44',
                    marginBottom: 18,
                  }}
                />
                <div
                  style={{
                    fontFamily: FONTS.body,
                    fontSize: 28,
                    fontWeight: 600,
                    color: '#0C1B44',
                    lineHeight: 1.32,
                  }}
                >
                  {item}
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    if (slide.featureVariant === 'deneme_arsivi') {
      const bars = [
        { label: 'D1', val: 64 },
        { label: 'D2', val: 71 },
        { label: 'D3', val: 69 },
        { label: 'D4', val: 78 },
        { label: 'D5', val: 84 },
        { label: 'D6', val: 89 },
      ];
      return (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 28,
            padding: 38,
            border: '1.5px solid rgba(12, 27, 68, 0.12)',
            boxShadow: '0 26px 70px rgba(12, 27, 68, 0.12)',
            display: 'flex',
            flexDirection: 'column',
            gap: 28,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: FONTS.mono, fontSize: 19, fontWeight: 700, color: '#465DFF' }}>
              NET GELİŞİM ÇİZGİN
            </span>
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 18,
                fontWeight: 700,
                padding: '6px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(15, 139, 101, 0.12)',
                color: '#0F8B65',
              }}
            >
              +25 NET TREND
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 18, height: 220, paddingTop: 12 }}>
            {bars.map((b, idx) => {
              const p = spring({
                frame: Math.max(0, frame - 6 - idx * 4),
                fps,
                config: { damping: 16, stiffness: 120 },
              });
              const isLast = idx === bars.length - 1;
              return (
                <div key={b.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontFamily: FONTS.mono, fontSize: 18, fontWeight: 700, color: isLast ? '#465DFF' : DAY.muted }}>
                    {b.val}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      height: Math.round((b.val / 100) * 170 * p),
                      borderRadius: 14,
                      backgroundColor: isLast ? '#465DFF' : 'rgba(12, 27, 68, 0.14)',
                    }}
                  />
                  <span style={{ fontFamily: FONTS.mono, fontSize: 16, color: DAY.muted }}>{b.label}</span>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {slide.items.slice(0, 3).map((item, idx) => (
              <div
                key={idx}
                style={{
                  padding: '16px 20px',
                  borderRadius: 16,
                  backgroundColor: '#F8FAFC',
                  border: '1px solid rgba(12, 27, 68, 0.08)',
                  fontFamily: FONTS.body,
                  fontSize: 24,
                  fontWeight: 500,
                  color: '#0C1B44',
                }}
              >
                {item}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (slide.featureVariant === 'zincir') {
      const cells = Array.from({ length: 28 }, (_, i) => i);
      return (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 28,
            padding: 38,
            border: '1.5px solid rgba(12, 27, 68, 0.12)',
            boxShadow: '0 26px 70px rgba(12, 27, 68, 0.12)',
            display: 'flex',
            flexDirection: 'column',
            gap: 28,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: FONTS.mono, fontSize: 19, fontWeight: 700, color: '#0C1B44' }}>
              SON 28 GÜN · ZİNCİR
            </span>
            <span style={{ fontFamily: FONTS.mono, fontSize: 20, fontWeight: 700, color: '#465DFF' }}>
              {slide.highlightBadge}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 12 }}>
            {cells.map((c) => {
              const active = c % 9 !== 4;
              const lit = frame >= 6 + c * 1.4;
              const intensity = c % 3 === 0 ? 1 : c % 2 === 0 ? 0.65 : 0.35;
              return (
                <div
                  key={c}
                  style={{
                    height: 62,
                    borderRadius: 14,
                    backgroundColor: !active
                      ? '#F1F5F9'
                      : lit
                        ? `rgba(70, 93, 255, ${intensity})`
                        : '#E2E8F0',
                    border: c === 27 ? '2.5px solid #0C1B44' : '1px solid rgba(12,27,68,0.06)',
                  }}
                />
              );
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {slide.items.slice(0, 3).map((item, idx) => (
              <div
                key={idx}
                style={{
                  padding: '16px 22px',
                  borderRadius: 16,
                  backgroundColor: '#F8FAFC',
                  borderLeft: '4px solid #465DFF',
                  fontFamily: FONTS.body,
                  fontSize: 24,
                  fontWeight: 500,
                  color: '#0C1B44',
                }}
              >
                {item}
              </div>
            ))}
          </div>
        </div>
      );
    }

    // progress_map
    const stages = [
      { name: 'Isınma Turu', sub: '90 MEB temel soru', pct: 38, active: true },
      { name: 'Gelişim Turu', sub: '60 analitik soru', pct: 0, active: false },
      { name: 'Sınav Provası', sub: '100 ÖSYM düzeyi', pct: 0, active: false },
    ];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {stages.map((st, idx) => {
          const sp = spring({
            frame: Math.max(0, frame - 8 - idx * 8),
            fps,
            config: { damping: 16, stiffness: 130 },
          });
          return (
            <div
              key={st.name}
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 24,
                padding: '28px 32px',
                border: st.active ? '2px solid #465DFF' : '1.5px solid rgba(12, 27, 68, 0.10)',
                boxShadow: st.active ? '0 22px 58px rgba(70, 93, 255, 0.14)' : 'none',
                opacity: sp,
                transform: `translateY(${(1 - sp) * 28}px)`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontFamily: FONTS.display, fontSize: 34, fontWeight: 700, color: '#0C1B44' }}>
                    {idx + 1}. {st.name}
                  </div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 22, color: DAY.muted, marginTop: 4 }}>
                    {slide.items[idx] || st.sub}
                  </div>
                </div>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 24,
                    fontWeight: 700,
                    color: st.active ? '#465DFF' : DAY.muted,
                  }}
                >
                  {st.active ? `%${st.pct}` : 'Kilitli'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: isNight ? NIGHT.bg : '#ECEFF5',
        backgroundImage: isNight
          ? 'radial-gradient(circle, rgba(255,255,255,0.07) 1.3px, transparent 1.3px)'
          : 'radial-gradient(70% 40% at 85% 8%, rgba(70, 93, 255, 0.12), transparent 65%), radial-gradient(circle, rgba(12, 27, 68, 0.13) 1.4px, transparent 1.4px)',
        backgroundSize: isNight ? '34px 34px' : '100% 100%, 34px 34px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 64px',
        gap: 32,
        opacity: exitOpacity,
      }}
    >
      <div style={{ opacity: enterP, transform: `translateY(${(1 - enterP) * 24}px)` }}>
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: '0.18em',
            color: isNight ? '#818CF8' : '#465DFF',
            marginBottom: 12,
          }}
        >
          {slide.eyebrow}
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.06,
            letterSpacing: '-0.035em',
            color: isNight ? '#F8FAFC' : '#0C1B44',
          }}
        >
          {slide.headline}
        </div>
        <div
          style={{
            marginTop: 14,
            fontFamily: FONTS.body,
            fontSize: 28,
            lineHeight: 1.35,
            color: isNight ? NIGHT.muted : DAY.muted,
          }}
        >
          {slide.subtext}
        </div>
      </div>

      {renderVisualBody()}
    </div>
  );
};
