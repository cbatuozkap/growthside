import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { NIGHT } from '../brand';
import { FONTS } from '../fonts';

type Props = {
  slide: Extract<DynamicSlide, { kind: 'odak_room' }>;
  durationInFrames: number;
};

export const OdakRoomSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterP = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const exit = interpolate(
    frame,
    [Math.max(1, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  const elapsedSec = Math.floor(frame / 28);
  const totalSec = 25 * 60 - elapsedSec;
  const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');

  const nudgeFrame = Math.floor(durationInFrames * 0.52);
  const nudged = slide.nudgeAction && frame >= nudgeFrame;
  const nudgePop = spring({
    frame: Math.max(0, frame - nudgeFrame),
    fps,
    config: { damping: 12, stiffness: 200 },
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: NIGHT.bg,
        backgroundImage:
          'radial-gradient(ellipse 68% 42% at 22% 18%, rgba(246, 194, 112, 0.16), transparent 68%), radial-gradient(circle, rgba(255, 255, 255, 0.07) 1.3px, transparent 1.3px)',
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
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 18,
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
            style={{ width: 10, height: 10, borderRadius: 99, backgroundColor: NIGHT.emerald }}
          />
          CANLI
        </span>
      </div>

      <div
        style={{
          fontFamily: FONTS.display,
          fontSize: 64,
          fontWeight: 700,
          lineHeight: 1.08,
          letterSpacing: '-0.03em',
          color: '#FFFFFF',
          marginBottom: 38,
        }}
      >
        {slide.headline}
      </div>

      <div
        style={{
          backgroundColor: 'rgba(14, 21, 36, 0.9)',
          borderRadius: 34,
          padding: '42px 40px',
          border: `1.5px solid ${NIGHT.line}`,
          boxShadow: '0 36px 90px rgba(0, 0, 0, 0.55)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 22,
          }}
        >
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 19,
              color: NIGHT.muted,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
            }}
          >
            {slide.roomName} · ORTAK SAYAÇ
          </span>
          <span
            style={{
              padding: '6px 14px',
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

        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 124,
            fontWeight: 700,
            letterSpacing: '-0.04em',
            color: '#FFFFFF',
            lineHeight: 1,
            textAlign: 'center',
            margin: '18px 0 28px',
          }}
        >
          {mins}:{secs}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 22px',
            borderRadius: 18,
            backgroundColor: 'rgba(246, 194, 112, 0.08)',
            border: '1px solid rgba(246, 194, 112, 0.22)',
            marginBottom: 24,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 22 }}>
              {[0, 1, 2, 3].map((b) => (
                <span
                  key={b}
                  style={{
                    width: 5,
                    height: 8 + Math.abs(Math.sin((frame + b * 6) * 0.22)) * 14,
                    borderRadius: 99,
                    backgroundColor: NIGHT.warmGlow,
                  }}
                />
              ))}
            </div>
            <span style={{ fontFamily: FONTS.body, fontSize: 22, color: '#FDE68A' }}>
              {slide.ambientLabel}
            </span>
          </div>
          <span style={{ fontFamily: FONTS.mono, fontSize: 16, color: NIGHT.muted }}>
            SENKRON
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '15px 20px',
              borderRadius: 16,
              backgroundColor: 'rgba(255,255,255,0.04)',
              border: `1px solid ${NIGHT.line}`,
            }}
          >
            <div>
              <div style={{ fontFamily: FONTS.body, fontSize: 22, fontWeight: 600, color: '#FFF' }}>
                {slide.hostName} <span style={{ color: NIGHT.muted, fontSize: 18 }}>· host</span>
              </div>
              <div style={{ fontFamily: FONTS.body, fontSize: 18, color: NIGHT.emerald }}>
                {slide.hostTask}
              </div>
            </div>
            <span style={{ fontFamily: FONTS.mono, fontSize: 18, color: NIGHT.muted }}>1s 35dk</span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '15px 20px',
              borderRadius: 16,
              backgroundColor: nudged ? 'rgba(99, 102, 241, 0.16)' : 'rgba(255,255,255,0.04)',
              border: nudged ? `1.5px solid ${NIGHT.accent}` : `1px solid ${NIGHT.line}`,
            }}
          >
            <div>
              <div style={{ fontFamily: FONTS.body, fontSize: 22, fontWeight: 600, color: '#FFF' }}>
                {slide.friendName}
              </div>
              <div style={{ fontFamily: FONTS.body, fontSize: 18, color: '#FBBF24' }}>
                Sekme dışında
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
  );
};
