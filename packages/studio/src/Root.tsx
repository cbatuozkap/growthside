import React from 'react';
import { Composition } from 'remotion';
import './fonts';
import {
  DynamicShort,
  type DynamicShortProps,
} from './compositions/DynamicShort';
import { YksideEcosystemShowcase } from './compositions/YksideEcosystemShowcase';

const DEFAULT_DYNAMIC_PROPS: DynamicShortProps = {
  slides: [
    {
      kind: 'statement',
      durationSec: 3,
      theme: 'day',
      eyebrow: 'YKSIDE',
      headline: 'Yeni sekme açarken 3 saniyede yazım tekrarı.',
      accentWord: '3 saniyede',
    },
    {
      kind: 'closing',
      durationSec: 3,
      theme: 'night',
      eyebrow: 'TEK HESAP · TAM YANINDA',
      cta: 'Denemelisin.',
      platformsNote: 'Chrome Eklentisi · Web Odaları · Mobil Yolda',
    },
  ],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="YksideEcosystemShowcase"
        component={YksideEcosystemShowcase}
        durationInFrames={555}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="DynamicShort"
        component={DynamicShort}
        durationInFrames={360}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={DEFAULT_DYNAMIC_PROPS}
        calculateMetadata={({ props }) => {
          const fps = 30;
          const slides = (props as DynamicShortProps).slides || [];
          const totalFrames = slides.reduce(
            (sum, s) => sum + Math.max(30, Math.round((s.durationSec || 3) * fps)),
            0,
          );
          return {
            durationInFrames: Math.max(90, totalFrames),
          };
        }}
      />
    </>
  );
};
