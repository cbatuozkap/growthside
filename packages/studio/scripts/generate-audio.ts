/**
 * Generates ONLY two ultra-clean, zero-noise UI micro-SFX files under public/sfx/:
 *  - ui-tap.wav   (35ms soft tactile wooden tap for slide transitions)
 *  - ui-chime.wav (220ms gentle harmonic chime for quiz/closing moments)
 *
 * Background music is NEVER synthesized here — real royalty-free MP3 tracks live
 * in packages/studio/public/audio/ (and videos can also be 'silent' or 'sfx_transitions').
 */
import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;

function writeMonoWav(outPath: string, samples: Float32Array) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), off);
    off += 2;
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

// 1) ui-tap.wav — crisp, soft Apple-style tactile pop (35ms, zero white noise)
const tapLen = Math.floor(SAMPLE_RATE * 0.035);
const tap = new Float32Array(tapLen);
for (let i = 0; i < tapLen; i++) {
  const t = i / SAMPLE_RATE;
  const freq = 520 * Math.exp(-t * 45) + 180;
  const env = Math.min(1, t / 0.002) * Math.exp(-t * 115);
  tap[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.35;
}

// 2) ui-chime.wav — gentle warm two-note harmonic resolve (240ms)
const chimeLen = Math.floor(SAMPLE_RATE * 0.24);
const chime = new Float32Array(chimeLen);
for (let i = 0; i < chimeLen; i++) {
  const t = i / SAMPLE_RATE;
  const env = Math.min(1, t / 0.006) * Math.exp(-t * 14);
  chime[i] =
    (0.7 * Math.sin(2 * Math.PI * 659.25 * t) + 0.3 * Math.sin(2 * Math.PI * 987.77 * t)) *
    env *
    0.25;
}

const sfxDir = path.resolve(process.cwd(), 'public', 'sfx');
writeMonoWav(path.join(sfxDir, 'ui-tap.wav'), tap);
writeMonoWav(path.join(sfxDir, 'ui-chime.wav'), chime);
console.log(`Generated clean UI micro-SFX in ${sfxDir}`);
