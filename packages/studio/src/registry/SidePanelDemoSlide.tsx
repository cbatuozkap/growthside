import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { DAY } from '../brand';
import { FONTS } from '../fonts';

type Props = {
  slide: Extract<DynamicSlide, { kind: 'side_panel_demo' }>;
  durationInFrames: number;
};

/**
 * Authentic YouTube Lecture + YKSide Chrome Side Panel demo:
 * Video keeps playing continuously while the YKSide side panel slides in,
 * answers a real YKS question, and tags it "TEKRARA EKLENDİ".
 */
export const SidePanelDemoSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterP = spring({ frame, fps, config: { damping: 18, stiffness: 125 } });
  const panelP = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: { damping: 16, stiffness: 120 },
  });
  const revealFrame = Math.floor(durationInFrames * 0.56);
  const answered = frame >= revealFrame;
  const answerPop = spring({
    frame: Math.max(0, frame - revealFrame),
    fps,
    config: { damping: 14, stiffness: 180 },
  });
  const exitOpacity = interpolate(
    frame,
    [Math.max(1, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  // Live ticking video timer & scrub bar proves "Video durmaz."
  const elapsedSec = Math.floor(frame / fps);
  const secDisplay = String(32 + elapsedSec).padStart(2, '0');
  const barPct = interpolate(frame, [0, durationInFrames], [44, 52], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const optStyle = (key: 'A' | 'B'): React.CSSProperties => {
    const isCorrect = slide.correct === key;
    const highlight = answered && isCorrect;
    return {
      padding: '24px 26px',
      borderRadius: 18,
      border: highlight ? '2px solid #0F8B65' : '1.5px solid rgba(12, 27, 68, 0.12)',
      backgroundColor: highlight ? 'rgba(15, 139, 101, 0.10)' : '#F8FAFC',
      color: highlight ? '#065F46' : '#0C1B44',
      fontFamily: FONTS.body,
      fontSize: 30,
      fontWeight: highlight ? 700 : 500,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      transform: highlight ? `scale(${1 + (1 - answerPop) * 0.04})` : 'scale(1)',
    };
  };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: '#ECEFF5',
        backgroundImage:
          'radial-gradient(70% 42% at 84% 6%, rgba(70, 93, 255, 0.12), transparent 68%), radial-gradient(circle, rgba(12, 27, 68, 0.13) 1.4px, transparent 1.4px)',
        backgroundSize: '100% 100%, 34px 34px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 64px',
        gap: 30,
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
            color: '#465DFF',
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
            lineHeight: 1.05,
            letterSpacing: '-0.035em',
            color: '#0C1B44',
          }}
        >
          {slide.headline}
        </div>
      </div>

      {/* Top: Continuous YouTube Lecture Window */}
      <div
        style={{
          borderRadius: 26,
          overflow: 'hidden',
          backgroundColor: '#0B1222',
          border: '1.5px solid rgba(12, 27, 68, 0.16)',
          boxShadow: '0 26px 70px rgba(12, 27, 68, 0.18)',
          padding: 32,
          opacity: enterP,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <span style={{ fontFamily: FONTS.mono, fontSize: 19, color: '#94A3B8', letterSpacing: '0.08em' }}>
            youtube.com/watch · {slide.videoSubtitle}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 14px',
              borderRadius: 999,
              backgroundColor: 'rgba(16, 185, 129, 0.16)',
              color: '#34D399',
              fontFamily: FONTS.mono,
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            <span style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: '#34D399' }} />
            VİDEO DEVAM EDİYOR
          </span>
        </div>

        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 40,
            fontWeight: 700,
            color: '#FFFFFF',
            lineHeight: 1.18,
            marginBottom: 28,
          }}
        >
          {slide.videoTitle}
        </div>

        {/* Live scrub bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              flex: 1,
              height: 7,
              borderRadius: 99,
              backgroundColor: 'rgba(255,255,255,0.14)',
              overflow: 'hidden',
            }}
          >
            <div style={{ width: `${barPct}%`, height: '100%', backgroundColor: '#465DFF' }} />
          </div>
          <span style={{ fontFamily: FONTS.mono, fontSize: 18, color: '#CBD5E1' }}>
            14:{secDisplay} / 32:10
          </span>
        </div>
      </div>

      {/* Bottom: YKSide Chrome Side Panel Card sliding in */}
      <div
        style={{
          borderRadius: 28,
          backgroundColor: '#FFFFFF',
          border: '1.5px solid rgba(12, 27, 68, 0.14)',
          boxShadow: '0 32px 84px rgba(12, 27, 68, 0.14)',
          padding: 36,
          opacity: panelP,
          transform: `translateX(${(1 - panelP) * 90}px)`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: '#0C1B44',
                color: '#FFFFFF',
                fontFamily: FONTS.display,
                fontWeight: 700,
                fontSize: 20,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              Y
            </div>
            <span style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 700, color: '#0C1B44' }}>
              YKSide<span style={{ color: '#465DFF' }}>.</span>
            </span>
          </div>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 17,
              fontWeight: 700,
              color: '#465DFF',
              backgroundColor: 'rgba(70, 93, 255, 0.10)',
              padding: '6px 14px',
              borderRadius: 999,
            }}
          >
            YAN PANEL
          </span>
        </div>

        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 38,
            fontWeight: 700,
            color: '#0C1B44',
            lineHeight: 1.2,
            marginBottom: 24,
          }}
        >
          {slide.question}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={optStyle('A')}>
            <span>
              <strong style={{ marginRight: 14, opacity: 0.5 }}>A</strong>
              {slide.optionA}
            </span>
            {answered && slide.correct === 'A' && <span>✓</span>}
          </div>
          <div style={optStyle('B')}>
            <span>
              <strong style={{ marginRight: 14, opacity: 0.5 }}>B</strong>
              {slide.optionB}
            </span>
            {answered && slide.correct === 'B' && <span>✓</span>}
          </div>
        </div>

        <div
          style={{
            marginTop: 22,
            paddingTop: 18,
            borderTop: '1px solid rgba(12, 27, 68, 0.08)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontFamily: FONTS.mono,
            fontSize: 18,
          }}
        >
          <span style={{ color: answered ? '#0F8B65' : DAY.muted, fontWeight: answered ? 700 : 500 }}>
            {answered ? slide.feedbackNote : 'Bir seçenek seç.'}
          </span>
          <span
            style={{
              padding: '6px 14px',
              borderRadius: 999,
              backgroundColor: answered ? '#0F8B65' : '#0C1B44',
              color: '#FFFFFF',
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            {answered ? '● TEKRARA EKLENDİ' : 'CANLI'}
          </span>
        </div>
      </div>
    </div>
  );
};
