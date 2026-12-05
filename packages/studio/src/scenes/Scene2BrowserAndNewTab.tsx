import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { DAY, NIGHT } from '../brand';
import { FONTS } from '../fonts';

export const Scene2BrowserAndNewTab: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Part A: 0..64 (Browser + Side Panel)
  // Part B: 60..126 (New Tab micro-quiz)
  const enterA = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const panelSlide = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: { damping: 17, stiffness: 110 },
  });

  const progressPct = interpolate(frame, [0, 65], [44, 62], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const partAOpacity = interpolate(frame, [52, 60], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const partAScale = interpolate(frame, [52, 60], [1, 0.95], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Part B: New Tab (starts cleanly after Part A fades out)
  const enterB = spring({
    frame: Math.max(0, frame - 61),
    fps,
    config: { damping: 18, stiffness: 135 },
  });

  const answered = frame >= 86;
  const answerPop = spring({
    frame: Math.max(0, frame - 86),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  const exitOpacity = interpolate(frame, [114, 126], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const tiltY = interpolate(frame, [0, 60], [-5, 3], {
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
      {/* PART A: Chrome Side Panel */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 60px',
          opacity: enterA * partAOpacity,
          transform: `translateY(${(1 - enterA) * 44}px) scale(${partAScale})`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 21,
            fontWeight: 600,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: DAY.accent,
            marginBottom: 20,
          }}
        >
          CHROME YAN PANELİ
        </div>

        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 68,
            fontWeight: 700,
            lineHeight: 1.06,
            letterSpacing: '-0.03em',
            color: DAY.ink,
            marginBottom: 52,
          }}
        >
          Video durmaz.
          <br />
          <span style={{ color: DAY.accent }}>Soru yan panelde açılır.</span>
        </div>

        {/* 3D tilted Browser Frame */}
        <div style={{ perspective: 1400 }}>
          <div
            style={{
              borderRadius: 28,
              overflow: 'hidden',
              backgroundColor: NIGHT.surface,
              border: '1.5px solid rgba(10, 30, 72, 0.2)',
              boxShadow: '0 40px 90px rgba(10, 30, 72, 0.22)',
              transform: `rotateY(${tiltY}deg) rotateX(2deg)`,
            }}
          >
            {/* Browser Top Bar */}
            <div
              style={{
                height: 60,
                padding: '0 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#0B1120',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <div style={{ display: 'flex', gap: 9 }}>
                <span style={{ width: 13, height: 13, borderRadius: 99, background: '#EF4444' }} />
                <span style={{ width: 13, height: 13, borderRadius: 99, background: '#F59E0B' }} />
                <span style={{ width: 13, height: 13, borderRadius: 99, background: '#10B981' }} />
              </div>
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 18,
                  color: '#94A3B8',
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  padding: '6px 20px',
                  borderRadius: 999,
                }}
              >
                youtube.com/watch
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 14px',
                  borderRadius: 999,
                  backgroundColor: DAY.accent,
                  color: '#FFF',
                  fontFamily: FONTS.display,
                  fontSize: 17,
                  fontWeight: 700,
                }}
              >
                YKSide
              </div>
            </div>

            {/* Browser Body: Video Left + YKSide Side Panel Right */}
            <div style={{ display: 'flex', height: 620 }}>
              {/* Left YouTube Lecture */}
              <div
                style={{
                  flex: 1,
                  padding: 28,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  background:
                    'radial-gradient(circle at 30% 25%, rgba(64,83,214,0.28), transparent 60%), #080D1A',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    color: '#94A3B8',
                  }}
                >
                  <span>Türkçe Kampı</span>
                  <span>12. Bölüm</span>
                </div>

                <div>
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 999,
                      backgroundColor: 'rgba(255,255,255,0.12)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 24,
                    }}
                  >
                    <div
                      style={{
                        width: 0,
                        height: 0,
                        marginLeft: 5,
                        borderTop: '12px solid transparent',
                        borderBottom: '12px solid transparent',
                        borderLeft: '20px solid #FFF',
                      }}
                    />
                  </div>
                  <div
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 34,
                      fontWeight: 600,
                      lineHeight: 1.18,
                      color: '#F8FAFC',
                    }}
                  >
                    Video bi yana,
                    <br />
                    <span style={{ color: '#A5B4FC' }}>YKSide bi yana.</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div
                    style={{
                      height: 6,
                      borderRadius: 99,
                      backgroundColor: 'rgba(255,255,255,0.14)',
                      overflow: 'hidden',
                      marginBottom: 10,
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${progressPct}%`,
                        backgroundColor: '#6366F1',
                        borderRadius: 99,
                      }}
                    />
                  </div>
                  <div
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 16,
                      color: '#94A3B8',
                    }}
                  >
                    14:32 / 32:10
                  </div>
                </div>
              </div>

              {/* Right Side Panel (Slides open) */}
              <div
                style={{
                  width: 430,
                  backgroundColor: DAY.surface,
                  borderLeft: `1.5px solid ${DAY.line}`,
                  padding: 26,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  transform: `translateX(${(1 - panelSlide) * 430}px)`,
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingBottom: 16,
                      borderBottom: `1px solid ${DAY.line}`,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: FONTS.display,
                        fontSize: 22,
                        fontWeight: 700,
                        color: DAY.ink,
                      }}
                    >
                      YKSide.
                    </span>
                    <span
                      style={{
                        fontFamily: FONTS.mono,
                        fontSize: 16,
                        color: DAY.muted,
                      }}
                    >
                      04 / 12
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'inline-block',
                      marginTop: 22,
                      padding: '6px 14px',
                      borderRadius: 999,
                      backgroundColor: DAY.bgSoft,
                      fontFamily: FONTS.mono,
                      fontSize: 15,
                      fontWeight: 600,
                      color: DAY.accent,
                    }}
                  >
                    TÜRKÇE · YAZIM
                  </div>

                  <div
                    style={{
                      marginTop: 18,
                      fontFamily: FONTS.body,
                      fontSize: 25,
                      fontWeight: 600,
                      lineHeight: 1.35,
                      color: DAY.ink,
                    }}
                  >
                    Hangisinde yazım yanlışı vardır?
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 22 }}>
                    {[
                      { k: 'A', t: 'birçok öğrenci', ok: false },
                      { k: 'B', t: 'pekçok sözcük', ok: true },
                      { k: 'C', t: 'yine de devam', ok: false },
                    ].map((opt) => {
                      const highlight = opt.ok && frame >= 36;
                      return (
                        <div
                          key={opt.k}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 14,
                            padding: '15px 18px',
                            borderRadius: 14,
                            backgroundColor: highlight ? 'rgba(15, 139, 101, 0.12)' : DAY.bgSoft,
                            border: highlight
                              ? `2px solid ${DAY.emerald}`
                              : `1px solid ${DAY.line}`,
                            fontFamily: FONTS.body,
                            fontSize: 22,
                            fontWeight: highlight ? 600 : 500,
                            color: DAY.ink,
                          }}
                        >
                          <span
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 8,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: highlight ? DAY.emerald : '#FFF',
                              color: highlight ? '#FFF' : DAY.ink,
                              fontFamily: FONTS.mono,
                              fontSize: 16,
                              fontWeight: 700,
                            }}
                          >
                            {opt.k}
                          </span>
                          <span>{opt.t}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 15,
                    color: DAY.muted,
                  }}
                >
                  Doğrusu: &ldquo;pek çok&rdquo; ayrı yazılır.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PART B: New Tab Micro-Quiz */}
      {frame >= 61 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '0 68px',
            opacity: enterB,
            transform: `translateY(${(1 - enterB) * 56}px)`,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 28,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 21,
                fontWeight: 600,
                letterSpacing: '0.15em',
                color: DAY.accent,
              }}
            >
              CHROME://NEWTAB
            </span>
            <span
              style={{
                padding: '10px 20px',
                borderRadius: 999,
                backgroundColor: DAY.surface,
                border: `1.5px solid ${DAY.line}`,
                fontFamily: FONTS.mono,
                fontSize: 20,
                fontWeight: 600,
                color: DAY.ink,
              }}
            >
              SERİ: {answered ? 13 : 12}
            </span>
          </div>

          <div
            style={{
              backgroundColor: DAY.surface,
              borderRadius: 34,
              padding: '54px 48px',
              border: `1.5px solid ${DAY.line}`,
              boxShadow: '0 32px 80px rgba(10, 30, 72, 0.14)',
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 19,
                fontWeight: 600,
                letterSpacing: '0.14em',
                color: DAY.muted,
                marginBottom: 18,
              }}
            >
              HER 3 YENİ SEKMEDE · 3 SANİYE
            </div>

            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 58,
                fontWeight: 700,
                lineHeight: 1.1,
                letterSpacing: '-0.03em',
                color: DAY.ink,
                marginBottom: 42,
              }}
            >
              Hangisi doğru yazılır?
            </div>

            <div style={{ display: 'flex', gap: 22 }}>
              <div
                style={{
                  flex: 1,
                  padding: '34px 24px',
                  borderRadius: 22,
                  textAlign: 'center',
                  backgroundColor: DAY.bgSoft,
                  border: `1.5px solid ${DAY.line}`,
                  fontFamily: FONTS.display,
                  fontSize: 40,
                  fontWeight: 600,
                  color: answered ? DAY.muted : DAY.ink,
                  opacity: answered ? 0.5 : 1,
                }}
              >
                herşey
              </div>

              <div
                style={{
                  flex: 1,
                  padding: '34px 24px',
                  borderRadius: 22,
                  textAlign: 'center',
                  backgroundColor: answered ? DAY.emerald : DAY.bgSoft,
                  border: answered ? `2px solid ${DAY.emerald}` : `1.5px solid ${DAY.line}`,
                  fontFamily: FONTS.display,
                  fontSize: 40,
                  fontWeight: 700,
                  color: answered ? '#FFFFFF' : DAY.ink,
                  transform: answered ? `scale(${1 + (1 - answerPop) * 0.06})` : 'scale(1)',
                  boxShadow: answered ? '0 18px 40px rgba(15, 139, 101, 0.28)' : 'none',
                }}
              >
                her şey {answered ? '✓' : ''}
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 42,
              display: 'flex',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                padding: '16px 32px',
                borderRadius: 999,
                backgroundColor: DAY.ink,
                color: '#FFFFFF',
                fontFamily: FONTS.mono,
                fontSize: 24,
                fontWeight: 600,
                letterSpacing: '0.08em',
              }}
            >
              AYRI VAKİT: 0 DK
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
