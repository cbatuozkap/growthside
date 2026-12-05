import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { DAY, NIGHT } from '../brand';
import { Scene1Hook } from '../scenes/Scene1Hook';
import { Scene2BrowserAndNewTab } from '../scenes/Scene2BrowserAndNewTab';
import { Scene3ExtensionDepth } from '../scenes/Scene3ExtensionDepth';
import { Scene4NightOdak } from '../scenes/Scene4NightOdak';
import { Scene5Closing } from '../scenes/Scene5Closing';

export const YksideEcosystemShowcase: React.FC = () => {
  const frame = useCurrentFrame();

  // Smooth Day -> Night transition around frame 294..314
  const nightMix = interpolate(frame, [294, 314], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Warm study-lamp radial glow during /odak night section
  const lampGlowOpacity = interpolate(frame, [306, 330, 460, 480], [0, 1, 1, 0.45], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Subtle progress bar at very top
  const totalProgress = interpolate(frame, [0, 555], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ backgroundColor: DAY.bg, overflow: 'hidden' }}>
      {/* Audio track (generated locally, 0$ copyright-free) */}
      <Audio src={staticFile('showcase-audio.wav')} volume={0.85} />

      {/* Day dotted-grid paper canvas */}
      <AbsoluteFill
        style={{
          backgroundColor: DAY.bg,
          backgroundImage:
            'radial-gradient(70% 45% at 84% 6%, rgba(64, 83, 214, 0.12), transparent 68%), radial-gradient(circle, rgba(10, 30, 72, 0.14) 1.5px, transparent 1.5px)',
          backgroundSize: '100% 100%, 34px 34px',
        }}
      />

      {/* Night deep-navy canvas fading in smoothly */}
      <AbsoluteFill
        style={{
          opacity: nightMix,
          backgroundColor: NIGHT.bg,
          backgroundImage:
            'radial-gradient(65% 42% at 75% 18%, rgba(99, 102, 241, 0.20), transparent 65%), radial-gradient(circle, rgba(255, 255, 255, 0.08) 1.3px, transparent 1.3px)',
          backgroundSize: '100% 100%, 34px 34px',
        }}
      />

      {/* Warm desk lamp glow in Night Mode */}
      <AbsoluteFill
        style={{
          opacity: lampGlowOpacity,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse 68% 42% at 22% 18%, rgba(246, 194, 112, 0.18), transparent 70%)',
        }}
      />

      {/* Scene 1: Instant Editorial Hook (0.0s - 2.6s) */}
      <Sequence from={0} durationInFrames={78}>
        <Scene1Hook />
      </Sequence>

      {/* Scene 2: Chrome Side Panel + New Tab (2.6s - 6.8s) */}
      <Sequence from={78} durationInFrames={126}>
        <Scene2BrowserAndNewTab />
      </Sequence>

      {/* Scene 3: Extension Depth (6.8s - 10.2s) */}
      <Sequence from={204} durationInFrames={102}>
        <Scene3ExtensionDepth />
      </Sequence>

      {/* Scene 4: Night /odak + Synced Soru Tahtasi (10.2s - 15.6s) */}
      <Sequence from={306} durationInFrames={162}>
        <Scene4NightOdak />
      </Sequence>

      {/* Scene 5: Ecosystem Closing (15.6s - 18.5s) */}
      <Sequence from={468} durationInFrames={87}>
        <Scene5Closing />
      </Sequence>

      {/* Subtle top progress hairline */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          height: 6,
          width: `${totalProgress}%`,
          backgroundColor: nightMix > 0.5 ? NIGHT.accentSoft : DAY.accent,
          opacity: 0.85,
        }}
      />
    </AbsoluteFill>
  );
};
