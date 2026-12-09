import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { AudioMood, DynamicSlide } from '@growthside/core';
import { DAY, NIGHT } from '../brand';
import { FONTS } from '../fonts';
import { BrowserJourneySlide } from '../registry/BrowserJourneySlide';
import { CapsuleSwipeSlide } from '../registry/CapsuleSwipeSlide';
import { ChatHookSlide } from '../registry/ChatHookSlide';
import { FeatureCardSlide } from '../registry/FeatureCardSlide';
import { FreeformMemeSlide } from '../registry/FreeformMemeSlide';
import { OdakRoomSlide } from '../registry/OdakRoomSlide';
import { ProductSpotlightSlide } from '../registry/ProductSpotlightSlide';
import { SidePanelDemoSlide } from '../registry/SidePanelDemoSlide';
import { SplitContrastSlide } from '../registry/SplitContrastSlide';
import { WhiteboardSyncSlide } from '../registry/WhiteboardSyncSlide';

export type { DynamicSlide };

export type DynamicShortProps = {
  slides: DynamicSlide[];
  audioMood?: AudioMood;
  audioFile?: string;
  audioStartOffsetSec?: number;
};

const SlideCanvas: React.FC<{
  theme: 'day' | 'night';
  durationInFrames: number;
  children: React.ReactNode;
}> = ({ theme, durationInFrames, children }) => {
  const frame = useCurrentFrame();
  const exit = interpolate(
    frame,
    [Math.max(1, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  const isNight = theme === 'night';
  return (
    <AbsoluteFill
      style={{
        backgroundColor: isNight ? NIGHT.bg : DAY.bg,
        backgroundImage: isNight
          ? 'radial-gradient(65% 42% at 75% 18%, rgba(99, 102, 241, 0.20), transparent 65%), radial-gradient(circle, rgba(255, 255, 255, 0.08) 1.3px, transparent 1.3px)'
          : 'radial-gradient(70% 45% at 84% 6%, rgba(64, 83, 214, 0.12), transparent 68%), radial-gradient(circle, rgba(10, 30, 72, 0.14) 1.5px, transparent 1.5px)',
        backgroundSize: '100% 100%, 34px 34px',
        opacity: exit,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

const StatementView: React.FC<{
  slide: Extract<DynamicSlide, { kind: 'statement' }>;
  durationInFrames: number;
}> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isNight = slide.theme === 'night';

  const p = spring({ frame, fps, config: { damping: 18, stiffness: 130 } });
  const subP = spring({
    frame: Math.max(0, frame - 12),
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const renderHeadline = () => {
    if (!slide.accentWord || !slide.headline.includes(slide.accentWord)) {
      return slide.headline;
    }
    const parts = slide.headline.split(slide.accentWord);
    return (
      <>
        {parts[0]}
        <span style={{ color: isNight ? NIGHT.accentSoft : DAY.accent }}>
          {slide.accentWord}
        </span>
        {parts.slice(1).join(slide.accentWord)}
      </>
    );
  };

  return (
    <SlideCanvas theme={slide.theme} durationInFrames={durationInFrames}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 84px',
        }}
      >
        {slide.eyebrow && (
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: isNight ? NIGHT.warmGlow : DAY.accent,
              marginBottom: 28,
              opacity: p,
              transform: `translateY(${(1 - p) * 20}px)`,
            }}
          >
            {slide.eyebrow}
          </div>
        )}
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 76,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: '-0.035em',
            color: isNight ? NIGHT.ink : DAY.ink,
            opacity: p,
            transform: `translateY(${(1 - p) * 44}px)`,
          }}
        >
          {renderHeadline()}
        </div>
        {slide.subtext && (
          <div
            style={{
              marginTop: 34,
              fontFamily: FONTS.body,
              fontSize: 34,
              lineHeight: 1.38,
              color: isNight ? NIGHT.muted : DAY.muted,
              opacity: subP,
              transform: `translateY(${(1 - subP) * 24}px)`,
            }}
          >
            {slide.subtext}
          </div>
        )}
      </div>
    </SlideCanvas>
  );
};

const QuizView: React.FC<{
  slide: Extract<DynamicSlide, { kind: 'quiz' }>;
  durationInFrames: number;
}> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isNight = slide.theme === 'night';
  const revealFrame = Math.floor(durationInFrames * 0.55);
  const answered = frame >= revealFrame;

  const p = spring({ frame, fps, config: { damping: 18, stiffness: 130 } });
  const pop = spring({
    frame: Math.max(0, frame - revealFrame),
    fps,
    config: { damping: 14, stiffness: 180 },
  });

  const renderOption = (key: 'A' | 'B', label: string) => {
    const isCorrect = slide.correct === key;
    const active = answered && isCorrect;
    return (
      <div
        style={{
          flex: 1,
          padding: '34px 24px',
          borderRadius: 22,
          textAlign: 'center',
          backgroundColor: active
            ? DAY.emerald
            : isNight
              ? 'rgba(255,255,255,0.06)'
              : DAY.bgSoft,
          border: active
            ? `2px solid ${DAY.emerald}`
            : `1.5px solid ${isNight ? NIGHT.line : DAY.line}`,
          fontFamily: FONTS.display,
          fontSize: 38,
          fontWeight: 700,
          color: active ? '#FFF' : isNight ? '#FFF' : DAY.ink,
          opacity: answered && !isCorrect ? 0.45 : 1,
          transform: active ? `scale(${1 + (1 - pop) * 0.06})` : 'scale(1)',
        }}
      >
        {label} {active ? '✓' : ''}
      </div>
    );
  };

  return (
    <SlideCanvas theme={slide.theme} durationInFrames={durationInFrames}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 68px',
          opacity: p,
          transform: `translateY(${(1 - p) * 36}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 21,
            fontWeight: 600,
            letterSpacing: '0.15em',
            color: isNight ? NIGHT.accentSoft : DAY.accent,
            marginBottom: 26,
          }}
        >
          {slide.eyebrow}
        </div>
        <div
          style={{
            backgroundColor: isNight ? NIGHT.surface : DAY.surface,
            borderRadius: 34,
            padding: '54px 44px',
            border: `1.5px solid ${isNight ? NIGHT.line : DAY.line}`,
            boxShadow: isNight
              ? '0 32px 80px rgba(0, 0, 0, 0.5)'
              : '0 32px 80px rgba(10, 30, 72, 0.14)',
          }}
        >
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 54,
              fontWeight: 700,
              lineHeight: 1.12,
              color: isNight ? '#FFF' : DAY.ink,
              marginBottom: 42,
            }}
          >
            {slide.question}
          </div>
          <div style={{ display: 'flex', gap: 20 }}>
            {renderOption('A', slide.optionA)}
            {renderOption('B', slide.optionB)}
          </div>
        </div>
        <div style={{ marginTop: 40, display: 'flex', justifyContent: 'center' }}>
          <div
            style={{
              padding: '15px 30px',
              borderRadius: 999,
              backgroundColor: isNight ? '#FFF' : DAY.ink,
              color: isNight ? DAY.ink : '#FFF',
              fontFamily: FONTS.mono,
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            {slide.footerPill}
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
};

const StepsView: React.FC<{
  slide: Extract<DynamicSlide, { kind: 'steps' }>;
  durationInFrames: number;
}> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isNight = slide.theme === 'night';
  const headP = spring({ frame, fps, config: { damping: 18, stiffness: 130 } });

  return (
    <SlideCanvas theme={slide.theme} durationInFrames={durationInFrames}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 68px',
          gap: 36,
        }}
      >
        <div style={{ opacity: headP, transform: `translateY(${(1 - headP) * 28}px)` }}>
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 21,
              fontWeight: 600,
              letterSpacing: '0.16em',
              color: isNight ? NIGHT.warmGlow : DAY.accent,
              marginBottom: 14,
            }}
          >
            {slide.eyebrow}
          </div>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 62,
              fontWeight: 700,
              lineHeight: 1.08,
              color: isNight ? '#FFF' : DAY.ink,
            }}
          >
            {slide.title}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {slide.steps.map((st, idx) => {
            const sp = spring({
              frame: Math.max(0, frame - 8 - idx * 14),
              fps,
              config: { damping: 18, stiffness: 125 },
            });
            return (
              <div
                key={st.num}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 24,
                  padding: '30px 32px',
                  borderRadius: 26,
                  backgroundColor: isNight ? NIGHT.surface : DAY.surface,
                  border: `1.5px solid ${isNight ? NIGHT.line : DAY.line}`,
                  boxShadow: isNight
                    ? '0 22px 54px rgba(0,0,0,0.4)'
                    : '0 20px 50px rgba(10,30,72,0.09)',
                  opacity: sp,
                  transform: `translateY(${(1 - sp) * 36}px)`,
                }}
              >
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 24,
                    fontWeight: 700,
                    color: isNight ? NIGHT.accentSoft : DAY.accent,
                    paddingTop: 4,
                  }}
                >
                  {st.num}
                </div>
                <div>
                  <div
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 36,
                      fontWeight: 700,
                      color: isNight ? '#FFF' : DAY.ink,
                      marginBottom: 8,
                    }}
                  >
                    {st.label}
                  </div>
                  <div
                    style={{
                      fontFamily: FONTS.body,
                      fontSize: 25,
                      lineHeight: 1.35,
                      color: isNight ? NIGHT.muted : DAY.muted,
                    }}
                  >
                    {st.detail}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SlideCanvas>
  );
};

const ClosingView: React.FC<{
  slide: Extract<DynamicSlide, { kind: 'closing' }>;
  durationInFrames: number;
}> = ({ slide, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isNight = slide.theme === 'night';
  const p = spring({ frame, fps, config: { damping: 16, stiffness: 125 } });

  return (
    <SlideCanvas theme={slide.theme} durationInFrames={durationInFrames}>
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
          opacity: p,
          transform: `translateY(${(1 - p) * 32}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 22,
            letterSpacing: '0.18em',
            color: isNight ? NIGHT.accentSoft : DAY.accent,
            marginBottom: 20,
          }}
        >
          {slide.eyebrow}
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 132,
            fontWeight: 700,
            letterSpacing: '-0.045em',
            lineHeight: 1,
            color: isNight ? '#FFF' : DAY.ink,
          }}
        >
          YKSide<span style={{ color: isNight ? NIGHT.accent : DAY.accent }}>.</span>
        </div>
        <div
          style={{
            marginTop: 42,
            padding: '16px 38px',
            borderRadius: 999,
            backgroundColor: isNight ? '#FFF' : DAY.ink,
            color: isNight ? DAY.ink : '#FFF',
            fontFamily: FONTS.mono,
            fontSize: 28,
            fontWeight: 700,
          }}
        >
          ykside.com.tr
        </div>
        <div
          style={{
            marginTop: 22,
            fontFamily: FONTS.display,
            fontSize: 34,
            fontWeight: 500,
            color: isNight ? NIGHT.muted : DAY.muted,
          }}
        >
          {slide.cta}
        </div>
        {slide.platformsNote && (
          <div
            style={{
              marginTop: 32,
              fontFamily: FONTS.mono,
              fontSize: 19,
              color: isNight ? NIGHT.muted : DAY.muted,
            }}
          >
            {slide.platformsNote}
          </div>
        )}
      </div>
    </SlideCanvas>
  );
};

export const DynamicShort: React.FC<DynamicShortProps> = ({
  slides,
  audioFile,
  audioStartOffsetSec = 0,
}) => {
  const { fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();

  let cursor = 0;
  const segments = slides.map((slide) => {
    const dur = Math.max(30, Math.round(slide.durationSec * fps));
    const from = cursor;
    cursor += dur;
    return { slide, from, dur };
  });

  const progress = interpolate(frame, [0, durationInFrames], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isRawVideo = slides.some((s) => s.kind === 'freeform_meme' && s.rawFullScreen);
  const isSilent = isRawVideo || !audioFile || audioFile === 'silent' || audioFile === 'none';
  const isSfxOnly = !isRawVideo && audioFile === 'sfx_transitions';
  const hasMusicTrack = !isSilent && !isSfxOnly;
  const startFromFrame = Math.max(0, Math.round(audioStartOffsetSec * fps));

  const fadeInFrames = Math.round(fps * 0.5);
  const fadeOutFrames = Math.round(fps * 1.0);

  return (
    <AbsoluteFill style={{ backgroundColor: DAY.bg, overflow: 'hidden' }}>
      {hasMusicTrack && (
        <Audio
          src={staticFile(`audio/${audioFile}`)}
          startFrom={startFromFrame}
          volume={(f) => {
            const fadeIn = interpolate(f, [0, fadeInFrames], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const fadeOut = interpolate(
              f,
              [Math.max(fadeInFrames + 1, durationInFrames - fadeOutFrames), durationInFrames],
              [1, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
            );
            return 0.26 * fadeIn * fadeOut;
          }}
        />
      )}
      {isSfxOnly &&
        segments.map(({ slide, from }, idx) => (
          <Sequence key={`sfx-${idx}`} from={from} durationInFrames={15}>
            <Audio
              src={staticFile(
                slide.kind === 'closing' || slide.kind === 'quiz'
                  ? 'sfx/ui-chime.wav'
                  : 'sfx/ui-tap.wav',
              )}
              volume={0.45}
            />
          </Sequence>
        ))}
      {segments.map(({ slide, from, dur }, idx) => (
        <Sequence key={idx} from={from} durationInFrames={dur}>
          {slide.kind === 'statement' && (
            <StatementView slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'quiz' && <QuizView slide={slide} durationInFrames={dur} />}
          {slide.kind === 'steps' && <StepsView slide={slide} durationInFrames={dur} />}
          {slide.kind === 'browser_journey' && (
            <BrowserJourneySlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'odak_room' && (
            <OdakRoomSlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'whiteboard_sync' && (
            <WhiteboardSyncSlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'chat_hook' && (
            <ChatHookSlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'split_contrast' && (
            <SplitContrastSlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'capsule_swipe' && (
            <CapsuleSwipeSlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'product_spotlight' && (
            <ProductSpotlightSlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'side_panel_demo' && (
            <SidePanelDemoSlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'feature_card' && (
            <FeatureCardSlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'freeform_meme' && (
            <FreeformMemeSlide slide={slide} durationInFrames={dur} />
          )}
          {slide.kind === 'closing' && (
            <ClosingView slide={slide} durationInFrames={dur} />
          )}
        </Sequence>
      ))}
      {!isRawVideo && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            height: 6,
            width: `${progress}%`,
            backgroundColor: DAY.accent,
            opacity: 0.85,
          }}
        />
      )}
    </AbsoluteFill>
  );
};
