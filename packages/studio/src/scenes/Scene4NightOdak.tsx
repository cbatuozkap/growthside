import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { NIGHT } from '../brand';
import { FONTS } from '../fonts';

export const Scene4NightOdak: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Part A: 0..88 (Live Focus Room: shared timer, shared music, nudge bell)
  // Part B: 82..168 (Synced Soru Tahtasi: two pens drawing simultaneously)
  const enterA = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 115 },
  });

  const partAOpacity = interpolate(frame, [74, 81], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Live ticking countdown timer: 25:00 -> 24:59 -> 24:58 -> 24:57
  const elapsedSec = Math.floor(frame / 28);
  const totalSec = 25 * 60 - elapsedSec;
  const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');

  // Nudge bell highlight around frame 52
  const nudged = frame >= 52;
  const nudgePop = spring({
    frame: Math.max(0, frame - 52),
    fps,
    config: { damping: 12, stiffness: 200 },
  });

  // Part B: Synced Drawing Board
  const enterB = spring({
    frame: Math.max(0, frame - 82),
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const stroke1Len = interpolate(frame, [96, 134], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stroke2Len = interpolate(frame, [108, 146], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const exitOpacity = interpolate(frame, [152, 162], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity: exitOpacity,
      }}
    >
      {/* PART A: Live /odak Focus Room */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 64px',
          opacity: enterA * partAOpacity,
          transform: `translateY(${(1 - enterA) * 44}px)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 20,
          }}
        >
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 21,
              fontWeight: 600,
              letterSpacing: '0.16em',
              color: NIGHT.warmGlow,
            }}
          >
            YKSIDE.COM.TR/ODAK
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 18px',
              borderRadius: 999,
              backgroundColor: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              fontFamily: FONTS.mono,
              fontSize: 18,
              fontWeight: 600,
              color: NIGHT.emerald,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 99,
                backgroundColor: NIGHT.emerald,
              }}
            />
            CANLI MASA
          </span>
        </div>

        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 68,
            fontWeight: 700,
            lineHeight: 1.06,
            letterSpacing: '-0.03em',
            color: NIGHT.ink,
            marginBottom: 42,
          }}
        >
          Akşam olunca
          <br />
          <span style={{ color: NIGHT.accentSoft }}>aynı masada.</span>
        </div>

        {/* Focus Room Glass HUD */}
        <div
          style={{
            backgroundColor: 'rgba(14, 21, 36, 0.88)',
            borderRadius: 34,
            padding: '44px 42px',
            border: `1.5px solid ${NIGHT.line}`,
            boxShadow: '0 36px 90px rgba(0, 0, 0, 0.55)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 24,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 19,
                color: NIGHT.muted,
                letterSpacing: '0.12em',
              }}
            >
              GECECİ TAYFA · ORTAK SAYAÇ
            </span>
            <span
              style={{
                padding: '7px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.06)',
                fontFamily: FONTS.mono,
                fontSize: 16,
                color: NIGHT.muted,
              }}
            >
              Sohbet kilitli
            </span>
          </div>

          {/* Big Mono Timer */}
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 128,
              fontWeight: 700,
              letterSpacing: '-0.04em',
              color: '#FFFFFF',
              lineHeight: 1,
              textAlign: 'center',
              margin: '20px 0 30px',
            }}
          >
            {mins}:{secs}
          </div>

          {/* Shared Music Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '18px 24px',
              borderRadius: 18,
              backgroundColor: 'rgba(246, 194, 112, 0.08)',
              border: '1px solid rgba(246, 194, 112, 0.22)',
              marginBottom: 26,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {/* Animated equalizer bars */}
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 24 }}>
                {[0, 1, 2, 3].map((b) => {
                  const h = 8 + Math.abs(Math.sin((frame + b * 6) * 0.22)) * 16;
                  return (
                    <span
                      key={b}
                      style={{
                        width: 5,
                        height: h,
                        borderRadius: 99,
                        backgroundColor: NIGHT.warmGlow,
                      }}
                    />
                  );
                })}
              </div>
              <span
                style={{
                  fontFamily: FONTS.body,
                  fontSize: 23,
                  fontWeight: 500,
                  color: '#FDE68A',
                }}
              >
                Ortak müzik · Yağmur sesi çalıyor
              </span>
            </div>
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 17,
                color: NIGHT.muted,
              }}
            >
              SENKRON
            </span>
          </div>

          {/* Participants + Nudge */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '16px 22px',
                borderRadius: 16,
                backgroundColor: 'rgba(255,255,255,0.04)',
                border: `1px solid ${NIGHT.line}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 99,
                    backgroundColor: NIGHT.accent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    fontWeight: 700,
                    color: '#FFF',
                  }}
                >
                  BT
                </span>
                <div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 22, fontWeight: 600, color: '#FFF' }}>
                    batu <span style={{ color: NIGHT.muted, fontSize: 18 }}>· host</span>
                  </div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 18, color: NIGHT.emerald }}>
                    TYT Denemesi çözüyor
                  </div>
                </div>
              </div>
              <span style={{ fontFamily: FONTS.mono, fontSize: 18, color: NIGHT.muted }}>
                1s 42dk
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '16px 22px',
                borderRadius: 16,
                backgroundColor: nudged
                  ? 'rgba(99, 102, 241, 0.16)'
                  : 'rgba(255,255,255,0.04)',
                border: nudged
                  ? `1.5px solid ${NIGHT.accent}`
                  : `1px solid ${NIGHT.line}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 99,
                    backgroundColor: '#334155',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    fontWeight: 700,
                    color: '#FFF',
                  }}
                >
                  DN
                </span>
                <div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 22, fontWeight: 600, color: '#FFF' }}>
                    deniz
                  </div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 18, color: '#FBBF24' }}>
                    Sekme dışında
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: '10px 18px',
                  borderRadius: 999,
                  backgroundColor: nudged ? NIGHT.accent : 'rgba(255,255,255,0.08)',
                  color: '#FFF',
                  fontFamily: FONTS.mono,
                  fontSize: 17,
                  fontWeight: 600,
                  transform: nudged ? `scale(${1 + (1 - nudgePop) * 0.12})` : 'scale(1)',
                }}
              >
                {nudged ? 'DÜRTÜLDÜ' : 'DÜRT'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PART B: Synced Drawing Board (Soru Tahtasi) */}
      {frame >= 80 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '0 64px',
            opacity: enterB,
            transform: `translateY(${(1 - enterB) * 52}px)`,
          }}
        >
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 21,
              fontWeight: 600,
              letterSpacing: '0.16em',
              color: NIGHT.accentSoft,
              marginBottom: 18,
            }}
          >
            ORTAK VE SENKRON SORU TAHTASI
          </div>

          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 62,
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
              color: '#FFFFFF',
              marginBottom: 38,
            }}
          >
            Soruyu yapıştır,
            <br />
            <span style={{ color: NIGHT.warmGlow }}>birlikte çizerek çöz.</span>
          </div>

          {/* Drawing Canvas */}
          <div
            style={{
              position: 'relative',
              height: 760,
              borderRadius: 34,
              backgroundColor: '#0B1221',
              border: `1.5px solid ${NIGHT.line}`,
              backgroundImage:
                'radial-gradient(circle, rgba(255,255,255,0.12) 1.5px, transparent 1.5px)',
              backgroundSize: '34px 34px',
              boxShadow: '0 36px 90px rgba(0, 0, 0, 0.6)',
              overflow: 'hidden',
              padding: 36,
            }}
          >
            {/* Top toolbar */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 30,
              }}
            >
              <div style={{ display: 'flex', gap: 10 }}>
                {['Kalem', 'Silgi', 'Metin', 'Ctrl+V'].map((tool, i) => (
                  <span
                    key={tool}
                    style={{
                      padding: '10px 18px',
                      borderRadius: 12,
                      backgroundColor: i === 0 ? NIGHT.accent : 'rgba(255,255,255,0.07)',
                      color: '#FFF',
                      fontFamily: FONTS.mono,
                      fontSize: 17,
                      fontWeight: 600,
                    }}
                  >
                    {tool}
                  </span>
                ))}
              </div>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 20,
                  fontWeight: 700,
                  color: NIGHT.emerald,
                }}
              >
                24:56
              </span>
            </div>

            {/* SVG Geometry Board with 2 live synced cursors/strokes */}
            <svg
              viewBox="0 0 880 580"
              style={{ width: '100%', height: 580 }}
            >
              {/* Base triangle */}
              <polygon
                points="170,460 700,460 440,120"
                fill="rgba(255,255,255,0.03)"
                stroke="rgba(255,255,255,0.55)"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              {/* Vertex labels */}
              <text x="430" y="96" fill="#E2E8F0" fontSize="28" fontFamily="JetBrains Mono">
                A
              </text>
              <text x="132" y="476" fill="#E2E8F0" fontSize="28" fontFamily="JetBrains Mono">
                B
              </text>
              <text x="716" y="476" fill="#E2E8F0" fontSize="28" fontFamily="JetBrains Mono">
                C
              </text>

              {/* Batu's synced indigo altitude line */}
              <line
                x1="440"
                y1="120"
                x2="440"
                y2={120 + 340 * stroke1Len}
                stroke="#818CF8"
                strokeWidth="5"
                strokeDasharray="12 10"
                strokeLinecap="round"
              />
              {/* Right angle square */}
              {stroke1Len > 0.85 && (
                <path
                  d="M 440 432 L 468 432 L 468 460"
                  fill="none"
                  stroke="#818CF8"
                  strokeWidth="4"
                />
              )}

              {/* Deniz's synced warm-gold angle highlight arc + solution */}
              <path
                d="M 225 460 A 56 56 0 0 0 206 416"
                fill="none"
                stroke="#F6C270"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="120"
                strokeDashoffset={120 * (1 - stroke2Len)}
              />
              <text
                x="244"
                y="436"
                fill="#F6C270"
                fontSize="34"
                fontWeight="700"
                fontFamily="JetBrains Mono"
                opacity={stroke2Len}
              >
                α = 60°
              </text>

              {/* Live collaborator cursor badges */}
              <g transform={`translate(454, ${120 + 330 * stroke1Len - 16})`}>
                <rect x="0" y="0" width="96" height="36" rx="18" fill="#6366F1" />
                <text x="20" y="24" fill="#FFF" fontSize="18" fontFamily="Inter" fontWeight="600">
                  batu
                </text>
              </g>

              <g transform={`translate(${210 + 40 * stroke2Len}, ${380 - 20 * stroke2Len})`} opacity={Math.min(1, stroke2Len * 2)}>
                <rect x="0" y="0" width="106" height="36" rx="18" fill="#D97706" />
                <text x="18" y="24" fill="#FFF" fontSize="18" fontFamily="Inter" fontWeight="600">
                  deniz
                </text>
              </g>
            </svg>
          </div>
        </div>
      )}
    </div>
  );
};
