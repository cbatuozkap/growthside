import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { DAY, NIGHT } from '../brand';
import { FONTS } from '../fonts';

type BrowserJourneyProps = {
  slide: Extract<DynamicSlide, { kind: 'browser_journey' }>;
  durationInFrames: number;
};

export const BrowserJourneySlide: React.FC<BrowserJourneyProps> = ({
  slide,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const tabs = slide.tabs;
  const perTab = Math.max(24, Math.floor(durationInFrames / tabs.length));
  const activeIdx = Math.min(tabs.length - 1, Math.floor(frame / perTab));
  const localFrame = frame - activeIdx * perTab;
  const activeTab = tabs[activeIdx];

  const enterP = spring({ frame, fps, config: { damping: 18, stiffness: 125 } });
  const exitOpacity = interpolate(
    frame,
    [Math.max(1, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  // Cursor animation: glides toward '+' button near end of each tab
  const cursorToPlus = interpolate(
    localFrame,
    [Math.max(1, perTab - 14), Math.max(2, perTab - 4)],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );
  const cursorX = interpolate(cursorToPlus, [0, 1], [540, 220 + (activeIdx + 1) * 145]);
  const cursorY = interpolate(cursorToPlus, [0, 1], [520, 48]);

  const tabEnter = spring({
    frame: localFrame,
    fps,
    config: { damping: 20, stiffness: 160 },
  });

  const isNetflix = activeTab.type === 'netflix';
  const isUrlFocus = activeTab.type === 'url_typing';
  const isNewTab = activeTab.type === 'ykside_newtab';

  const typedUrl = activeTab.typedUrl || 'ykside.com.tr/odak';
  const typedLen = Math.floor(
    interpolate(localFrame, [0, Math.floor(perTab * 0.45)], [0, typedUrl.length], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );

  const quizAnswered = isNewTab && localFrame >= Math.floor(perTab * 0.48);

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
        padding: '0 56px',
        opacity: enterP * exitOpacity,
      }}
    >
      {/* Persistent crisp headline */}
      <div style={{ marginBottom: 42 }}>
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
            fontSize: 66,
            fontWeight: 700,
            lineHeight: 1.06,
            letterSpacing: '-0.03em',
            color: DAY.ink,
          }}
        >
          {slide.headline}
        </div>
      </div>

      {/* Interactive Browser Window */}
      <div
        style={{
          position: 'relative',
          borderRadius: 30,
          overflow: 'hidden',
          backgroundColor: isNetflix || isUrlFocus ? '#09090B' : DAY.surface,
          border: `1.5px solid ${DAY.line}`,
          boxShadow: '0 36px 90px rgba(10, 30, 72, 0.2)',
        }}
      >
        {/* Tab Strip */}
        <div
          style={{
            height: 68,
            padding: '10px 18px 0',
            display: 'flex',
            alignItems: 'flex-end',
            gap: 8,
            backgroundColor: '#0F172A',
          }}
        >
          {tabs.slice(0, activeIdx + 1).map((t, i) => {
            const isActive = i === activeIdx;
            return (
              <div
                key={i}
                style={{
                  padding: '12px 22px',
                  borderRadius: '14px 14px 0 0',
                  backgroundColor: isActive
                    ? isNetflix || isUrlFocus
                      ? '#18181B'
                      : '#FFFFFF'
                    : 'rgba(255,255,255,0.08)',
                  color: isActive
                    ? isNetflix || isUrlFocus
                      ? '#FFFFFF'
                      : DAY.ink
                    : '#94A3B8',
                  fontFamily: FONTS.body,
                  fontSize: 19,
                  fontWeight: 600,
                  maxWidth: 210,
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                }}
              >
                {t.tabTitle}
              </div>
            );
          })}
          {/* '+' New Tab button */}
          <div
            style={{
              width: 42,
              height: 42,
              marginBottom: 8,
              borderRadius: 99,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: cursorToPlus > 0.85 ? DAY.accent : 'rgba(255,255,255,0.12)',
              color: '#FFFFFF',
              fontFamily: FONTS.mono,
              fontSize: 26,
              fontWeight: 700,
            }}
          >
            +
          </div>
        </div>

        {/* Address Bar */}
        <div
          style={{
            height: 58,
            padding: '0 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: isNetflix || isUrlFocus ? '#18181B' : '#F1F5F9',
            borderBottom: '1px solid rgba(148,163,184,0.18)',
          }}
        >
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 18,
              color: isNetflix || isUrlFocus ? '#E2E8F0' : DAY.muted,
            }}
          >
            {activeTab.type === 'youtube' && 'youtube.com/watch'}
            {activeTab.type === 'netflix' && 'netflix.com/browse'}
            {activeTab.type === 'ykside_newtab' && 'chrome://newtab'}
            {activeTab.type === 'url_typing' && typedUrl.slice(0, typedLen) + '|'}
          </span>
          <span
            style={{
              padding: '5px 14px',
              borderRadius: 999,
              backgroundColor: DAY.accent,
              color: '#FFF',
              fontFamily: FONTS.display,
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            Y
          </span>
        </div>

        {/* Viewport Content */}
        <div
          style={{
            height: 760,
            padding: 40,
            opacity: tabEnter,
            transform: `translateY(${(1 - tabEnter) * 18}px)`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            background: isNetflix
              ? 'radial-gradient(ellipse at 70% 20%, rgba(220, 38, 38, 0.32), transparent 58%), linear-gradient(180deg, #141414, #09090B)'
              : isUrlFocus
                ? `radial-gradient(ellipse at 30% 20%, rgba(246, 194, 112, 0.16), transparent 60%), ${NIGHT.bg}`
                : DAY.surface,
          }}
        >
          {activeTab.type === 'youtube' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
              <div
                style={{
                  height: 410,
                  borderRadius: 24,
                  background:
                    'radial-gradient(circle at 30% 30%, rgba(64,83,214,0.35), transparent 65%), #0B1120',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 20,
                  padding: 32,
                }}
              >
                <div
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: 99,
                    backgroundColor: '#EF4444',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <div
                    style={{
                      width: 0,
                      height: 0,
                      marginLeft: 7,
                      borderTop: '16px solid transparent',
                      borderBottom: '16px solid transparent',
                      borderLeft: '26px solid #FFF',
                    }}
                  />
                </div>
                <div
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 38,
                    fontWeight: 700,
                    color: '#FFF',
                    textAlign: 'center',
                  }}
                >
                  {activeTab.heading}
                </div>
                {activeTab.subtitle && (
                  <div style={{ fontFamily: FONTS.mono, fontSize: 20, color: '#94A3B8' }}>
                    {activeTab.subtitle}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 14 }}>
                <div style={{ flex: 2, height: 22, borderRadius: 99, backgroundColor: DAY.bgSoft }} />
                <div style={{ flex: 1, height: 22, borderRadius: 99, backgroundColor: DAY.bgSoft }} />
              </div>
            </div>
          )}

          {activeTab.type === 'netflix' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 46,
                    fontWeight: 700,
                    color: '#E50914',
                    letterSpacing: '-0.04em',
                  }}
                >
                  N
                </span>
                <span style={{ fontFamily: FONTS.body, fontSize: 21, color: '#D4D4D8' }}>
                  Diziler · Filmler · Yeni ve Popüler
                </span>
              </div>

              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 19,
                  letterSpacing: '0.16em',
                  color: '#E50914',
                }}
              >
                YENİ SEZON
              </div>

              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 82,
                  fontWeight: 700,
                  letterSpacing: '-0.03em',
                  color: '#FFFFFF',
                  lineHeight: 1,
                }}
              >
                {activeTab.heading}
              </div>

              {activeTab.quote && (
                <div
                  style={{
                    fontFamily: FONTS.body,
                    fontSize: 30,
                    lineHeight: 1.42,
                    color: '#E4E4E7',
                    maxWidth: 740,
                  }}
                >
                  &ldquo;{activeTab.quote}&rdquo;
                </div>
              )}

              <div style={{ display: 'flex', gap: 16, marginTop: 10 }}>
                <span
                  style={{
                    padding: '16px 34px',
                    borderRadius: 10,
                    backgroundColor: '#FFFFFF',
                    color: '#09090B',
                    fontFamily: FONTS.body,
                    fontSize: 23,
                    fontWeight: 700,
                  }}
                >
                  ▶ Oynat
                </span>
                <span
                  style={{
                    padding: '16px 30px',
                    borderRadius: 10,
                    backgroundColor: 'rgba(255,255,255,0.16)',
                    color: '#FFFFFF',
                    fontFamily: FONTS.body,
                    fontSize: 23,
                    fontWeight: 600,
                  }}
                >
                  Daha fazla bilgi
                </span>
              </div>
            </div>
          )}

          {activeTab.type === 'ykside_newtab' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 32,
                    fontWeight: 700,
                    color: DAY.ink,
                  }}
                >
                  YKSide<span style={{ color: DAY.accent }}>.</span>
                </span>
                <span
                  style={{
                    padding: '8px 18px',
                    borderRadius: 999,
                    backgroundColor: DAY.bgSoft,
                    fontFamily: FONTS.mono,
                    fontSize: 18,
                    fontWeight: 600,
                    color: DAY.accent,
                  }}
                >
                  {activeTab.heading}
                </span>
              </div>

              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 52,
                  fontWeight: 700,
                  lineHeight: 1.12,
                  color: DAY.ink,
                }}
              >
                {activeTab.quizQuestion || 'Hangisi doğru yazılır?'}
              </div>

              <div style={{ display: 'flex', gap: 20 }}>
                {(activeTab.quizOptions || ['herşey', 'her şey']).map((opt, idx) => {
                  const key = idx === 0 ? 'A' : 'B';
                  const isCorrect = (activeTab.quizCorrect || 'B') === key;
                  const active = quizAnswered && isCorrect;
                  return (
                    <div
                      key={opt}
                      style={{
                        flex: 1,
                        padding: '32px 24px',
                        borderRadius: 20,
                        textAlign: 'center',
                        backgroundColor: active ? DAY.emerald : DAY.bgSoft,
                        color: active ? '#FFF' : DAY.ink,
                        border: active ? `2px solid ${DAY.emerald}` : `1.5px solid ${DAY.line}`,
                        fontFamily: FONTS.display,
                        fontSize: 38,
                        fontWeight: 700,
                      }}
                    >
                      {opt} {active ? '✓' : ''}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab.type === 'url_typing' && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 24,
              }}
            >
              <span
                style={{
                  padding: '8px 20px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(16, 185, 129, 0.16)',
                  color: NIGHT.emerald,
                  fontFamily: FONTS.mono,
                  fontSize: 19,
                  fontWeight: 700,
                }}
              >
                ODAK MODU · CANLI
              </span>
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 136,
                  fontWeight: 700,
                  color: '#FFFFFF',
                  letterSpacing: '-0.04em',
                  lineHeight: 1,
                }}
              >
                {activeTab.heading}
              </div>
              {activeTab.subtitle && (
                <div style={{ fontFamily: FONTS.display, fontSize: 34, color: NIGHT.accentSoft }}>
                  {activeTab.subtitle}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Animated Cursor Pointer */}
        {activeIdx < tabs.length - 1 && (
          <svg
            width="44"
            height="44"
            viewBox="0 0 24 24"
            style={{
              position: 'absolute',
              left: cursorX,
              top: cursorY,
              filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.4))',
              pointerEvents: 'none',
            }}
          >
            <path
              d="M4 2 L4 20 L9 15 L13 22 L16 20.5 L12 13.5 L19 13.5 Z"
              fill="#FFFFFF"
              stroke="#0A1E48"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </div>
  );
};
