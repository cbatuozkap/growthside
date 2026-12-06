import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { DynamicSlide } from '@growthside/core';
import { DAY, NIGHT } from '../brand';
import { FONTS } from '../fonts';

type Props = {
  slide: Extract<DynamicSlide, { kind: 'chat_hook' }>;
  durationInFrames: number;
};

export const ChatHookSlide: React.FC<Props> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isNight = slide.theme === 'night';

  const exit = interpolate(
    frame,
    [Math.max(1, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: isNight ? NIGHT.bg : DAY.bg,
        backgroundImage: isNight
          ? 'radial-gradient(circle, rgba(255,255,255,0.07) 1.3px, transparent 1.3px)'
          : 'radial-gradient(circle, rgba(10,30,72,0.13) 1.5px, transparent 1.5px)',
        backgroundSize: '34px 34px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 68px',
        opacity: exit,
      }}
    >
      <div
        style={{
          backgroundColor: isNight ? NIGHT.surface : DAY.surface,
          borderRadius: 34,
          border: `1.5px solid ${isNight ? NIGHT.line : DAY.line}`,
          boxShadow: isNight
            ? '0 36px 90px rgba(0,0,0,0.55)'
            : '0 32px 80px rgba(10,30,72,0.14)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '24px 32px',
            borderBottom: `1px solid ${isNight ? NIGHT.line : DAY.line}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 99,
                backgroundColor: isNight ? NIGHT.accent : DAY.accent,
                color: '#FFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: FONTS.mono,
                fontSize: 20,
                fontWeight: 700,
              }}
            >
              {slide.senderName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 28,
                  fontWeight: 700,
                  color: isNight ? '#FFF' : DAY.ink,
                }}
              >
                {slide.senderName}
              </div>
              <div style={{ fontFamily: FONTS.mono, fontSize: 16, color: NIGHT.emerald }}>
                çevrimiçi
              </div>
            </div>
          </div>
          <span style={{ fontFamily: FONTS.mono, fontSize: 18, color: NIGHT.muted }}>22:14</span>
        </div>

        <div style={{ padding: '38px 32px', display: 'flex', flexDirection: 'column', gap: 22 }}>
          {slide.messages.map((msg, idx) => {
            const p = spring({
              frame: Math.max(0, frame - idx * 20),
              fps,
              config: { damping: 16, stiffness: 150 },
            });
            const isMe = msg.from === 'me';
            return (
              <div
                key={idx}
                style={{
                  alignSelf: isMe ? 'flex-end' : 'flex-start',
                  maxWidth: '86%',
                  padding: '24px 30px',
                  borderRadius: isMe ? '26px 26px 6px 26px' : '26px 26px 26px 6px',
                  backgroundColor: isMe
                    ? isNight
                      ? NIGHT.accent
                      : DAY.ink
                    : isNight
                      ? 'rgba(255,255,255,0.08)'
                      : DAY.bgSoft,
                  color: isMe ? '#FFFFFF' : isNight ? '#F8FAFC' : DAY.ink,
                  fontFamily: FONTS.body,
                  fontSize: 36,
                  fontWeight: 500,
                  lineHeight: 1.32,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 24}px)`,
                }}
              >
                {msg.text}
              </div>
            );
          })}
        </div>
      </div>

      {slide.bottomTag && (
        <div style={{ marginTop: 40, textAlign: 'center' }}>
          <span
            style={{
              display: 'inline-block',
              padding: '14px 28px',
              borderRadius: 999,
              backgroundColor: isNight ? 'rgba(255,255,255,0.08)' : DAY.ink,
              color: '#FFFFFF',
              fontFamily: FONTS.mono,
              fontSize: 22,
              fontWeight: 600,
            }}
          >
            {slide.bottomTag}
          </span>
        </div>
      )}
    </div>
  );
};
