import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DAY } from '../brand';
import { FONTS } from '../fonts';

export const Scene3ExtensionDepth: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerP = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 130 },
  });

  const card1P = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const swipeX = interpolate(frame, [26, 48], [0, 74], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const swipeRot = interpolate(frame, [26, 48], [0, 3.5], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const card2P = spring({
    frame: Math.max(0, frame - 34),
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const barFill = interpolate(frame, [44, 72], [0, 38], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const card3P = spring({
    frame: Math.max(0, frame - 60),
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const exitOpacity = interpolate(frame, [92, 102], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        padding: '0 64px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 48,
        opacity: exitOpacity,
      }}
    >
      {/* Header */}
      <div
        style={{
          opacity: headerP,
          transform: `translateY(${(1 - headerP) * 32}px)`,
        }}
      >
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
          TEK EKLENTİDE HEPSİ
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.06,
            letterSpacing: '-0.03em',
            color: DAY.ink,
          }}
        >
          Yanlışın kaybolmaz.
        </div>
      </div>

      {/* Stacked editorial feature modules */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        {/* Module 1: Kapsul */}
        <div
          style={{
            position: 'relative',
            backgroundColor: DAY.surface,
            borderRadius: 28,
            padding: '34px 36px',
            border: `1.5px solid ${DAY.line}`,
            boxShadow: '0 22px 54px rgba(10, 30, 72, 0.10)',
            opacity: card1P,
            transform: `translateY(${(1 - card1P) * 40}px) translateX(${swipeX}px) rotate(${swipeRot}deg)`,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 18,
                fontWeight: 600,
                letterSpacing: '0.14em',
                color: DAY.accent,
              }}
            >
              01 · KAPSÜL DESTESİ
            </span>
            <span
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(15, 139, 101, 0.12)',
                color: DAY.emerald,
                fontFamily: FONTS.mono,
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              BUGÜNÜN DESTESİ · 04/10
            </span>
          </div>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 38,
              fontWeight: 700,
              color: DAY.ink,
              marginBottom: 8,
            }}
          >
            Eksiklerine göre oluşan tekrar kartları
          </div>
          <div
            style={{
              fontFamily: FONTS.body,
              fontSize: 24,
              color: DAY.muted,
            }}
          >
            Yaptığın yanlışları toplar, unutmadan önüne geri getirir.
          </div>
        </div>

        {/* Module 2: Progress Map */}
        <div
          style={{
            backgroundColor: DAY.surface,
            borderRadius: 28,
            padding: '34px 36px',
            border: `1.5px solid ${DAY.line}`,
            boxShadow: '0 22px 54px rgba(10, 30, 72, 0.10)',
            opacity: card2P,
            transform: `translateY(${(1 - card2P) * 44}px)`,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 18,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 18,
                fontWeight: 600,
                letterSpacing: '0.14em',
                color: DAY.accent,
              }}
            >
              02 · İLERLEME HARİTASI
            </span>
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 20,
                fontWeight: 700,
                color: DAY.ink,
              }}
            >
              %{Math.round(barFill)}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
            {['Isınma Turu', 'Gelişim Turu', 'Sınav Provası'].map((stage, i) => (
              <div
                key={stage}
                style={{
                  flex: 1,
                  padding: '14px 16px',
                  borderRadius: 16,
                  backgroundColor: i === 0 ? DAY.ink : DAY.bgSoft,
                  color: i === 0 ? '#FFF' : DAY.muted,
                  fontFamily: FONTS.body,
                  fontSize: 21,
                  fontWeight: 600,
                  textAlign: 'center',
                }}
              >
                {stage}
              </div>
            ))}
          </div>

          <div
            style={{
              height: 12,
              borderRadius: 99,
              backgroundColor: DAY.bgSoft,
              overflow: 'hidden',
            }}
          >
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

        {/* Module 3: Mantar Pano + Deneme Arsivi */}
        <div
          style={{
            display: 'flex',
            gap: 22,
            opacity: card3P,
            transform: `translateY(${(1 - card3P) * 44}px)`,
          }}
        >
          <div
            style={{
              flex: 1,
              backgroundColor: DAY.surface,
              borderRadius: 26,
              padding: '30px 28px',
              border: `1.5px solid ${DAY.line}`,
              boxShadow: '0 18px 46px rgba(10, 30, 72, 0.08)',
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 17,
                fontWeight: 600,
                color: DAY.accent,
                marginBottom: 12,
              }}
            >
              03 · MANTAR PANO
            </div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 32,
                fontWeight: 700,
                lineHeight: 1.15,
                color: DAY.ink,
              }}
            >
              Önemli sorular tek yerde
            </div>
          </div>

          <div
            style={{
              flex: 1,
              backgroundColor: DAY.surface,
              borderRadius: 26,
              padding: '30px 28px',
              border: `1.5px solid ${DAY.line}`,
              boxShadow: '0 18px 46px rgba(10, 30, 72, 0.08)',
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 17,
                fontWeight: 600,
                color: DAY.emerald,
                marginBottom: 12,
              }}
            >
              04 · DENEME ARŞİVİ
            </div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 32,
                fontWeight: 700,
                lineHeight: 1.15,
                color: DAY.ink,
              }}
            >
              Netlerini takip et
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
