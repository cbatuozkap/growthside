/**
 * Generates a subtle, warm, copyright-free 18.5s lofi ambient + tasteful SFX
 * WAV track for the YKSide Ecosystem Showcase (44.1kHz, 16-bit stereo PCM).
 * Zero external assets, zero cost, zero irritating pop/cartoon effects.
 */
import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;
const DURATION_SEC = 18.6;
const NUM_SAMPLES = Math.floor(SAMPLE_RATE * DURATION_SEC);

const left = new Float32Array(NUM_SAMPLES);
const right = new Float32Array(NUM_SAMPLES);

// Warm lofi chord progression (Fmaj7 -> Em7 -> Dm9 -> Cmaj7 -> Am9)
const CHORDS: Array<{ start: number; end: number; freqs: number[] }> = [
  { start: 0.0, end: 3.7, freqs: [174.61, 220.0, 261.63, 329.63] },
  { start: 3.7, end: 7.4, freqs: [164.81, 196.0, 246.94, 293.66] },
  { start: 7.4, end: 10.2, freqs: [146.83, 220.0, 261.63, 329.63] },
  { start: 10.2, end: 14.8, freqs: [130.81, 196.0, 246.94, 329.63] },
  { start: 14.8, end: 18.6, freqs: [110.0, 164.81, 220.0, 246.94, 329.63] },
];

// 1) Soft warm Rhodes-style ambient pad
for (const chord of CHORDS) {
  const s0 = Math.floor(chord.start * SAMPLE_RATE);
  const s1 = Math.min(NUM_SAMPLES, Math.floor(chord.end * SAMPLE_RATE));
  const len = s1 - s0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const norm = i / len;
    const env = Math.min(1, t / 0.25) * Math.min(1, (1 - norm) / 0.16);
    let sampleL = 0;
    let sampleR = 0;
    chord.freqs.forEach((f, idx) => {
      const detune = (idx % 2 === 0 ? 1 : -1) * 0.35;
      const tone =
        0.78 * Math.sin(2 * Math.PI * f * t) +
        0.16 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t * 1.4);
      const toneR =
        0.78 * Math.sin(2 * Math.PI * (f + detune) * t) +
        0.16 * Math.sin(2 * Math.PI * (f + detune) * 2 * t) * Math.exp(-t * 1.4);
      sampleL += tone;
      sampleR += toneR;
    });
    const gain = 0.055 * env;
    left[s0 + i] += sampleL * gain;
    right[s0 + i] += sampleR * gain;
  }
}

// 2) Subtle muted lofi pulse (96 BPM -> 0.625s per beat)
const BEAT = 60 / 96;
for (let beatTime = 0.2; beatTime < 17.6; beatTime += BEAT) {
  const s0 = Math.floor(beatTime * SAMPLE_RATE);
  const beatIdx = Math.round(beatTime / BEAT);
  const isDownbeat = beatIdx % 2 === 0;
  const dur = Math.floor((isDownbeat ? 0.11 : 0.045) * SAMPLE_RATE);
  for (let i = 0; i < dur && s0 + i < NUM_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    if (isDownbeat) {
      // Soft muted warm kick
      const freq = 92 * Math.exp(-t * 28) + 42;
      const v = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 26) * 0.095;
      left[s0 + i] += v;
      right[s0 + i] += v;
    } else {
      // Very gentle brush tick
      const noise = (Math.random() * 2 - 1) * Math.exp(-t * 95) * 0.014;
      left[s0 + i] += noise;
      right[s0 + i] += noise;
    }
  }
}

// Helper: tasteful soft chime / UI confirmation
function addSoftChime(timeSec: number, freq: number, amp = 0.08, decay = 8) {
  const s0 = Math.floor(timeSec * SAMPLE_RATE);
  const dur = Math.floor(0.45 * SAMPLE_RATE);
  for (let i = 0; i < dur && s0 + i < NUM_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * decay);
    const v =
      (Math.sin(2 * Math.PI * freq * t) +
        0.25 * Math.sin(2 * Math.PI * freq * 1.5 * t)) *
      env *
      amp;
    left[s0 + i] += v;
    right[s0 + i] += v * 0.96;
  }
}

// Helper: ultra-subtle tactile card click
function addSoftClick(timeSec: number, amp = 0.045) {
  const s0 = Math.floor(timeSec * SAMPLE_RATE);
  const dur = Math.floor(0.03 * SAMPLE_RATE);
  for (let i = 0; i < dur && s0 + i < NUM_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    const v = Math.sin(2 * Math.PI * 620 * t) * Math.exp(-t * 140) * amp;
    left[s0 + i] += v;
    right[s0 + i] += v;
  }
}

// Purposeful micro-SFX aligned with visual beats
addSoftClick(2.85, 0.04); // Side panel opens
addSoftChime(5.26, 659.25, 0.065, 9); // "her şey ✓" selected
addSoftChime(5.36, 880.0, 0.055, 8);
addSoftClick(6.65, 0.04); // Kapsul card
addSoftClick(7.6, 0.04); // Progress map
addSoftClick(8.5, 0.04); // Mantar pano + Deneme
addSoftChime(10.1, 220.0, 0.07, 3.2); // Day -> Night calm swell
addSoftChime(11.73, 1046.5, 0.05, 11); // Gentle nudge tap on "deniz"
addSoftClick(13.2, 0.04); // Soru Tahtasi opens
addSoftChime(15.6, 523.25, 0.06, 4.5); // Ecosystem closing resolve

// Master fade-in (0.2s) & fade-out (0.8s) + soft limiter
for (let i = 0; i < NUM_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const fadeIn = Math.min(1, t / 0.2);
  const fadeOut = Math.min(1, (DURATION_SEC - t) / 0.8);
  const master = fadeIn * fadeOut;
  left[i] = Math.tanh(left[i] * master);
  right[i] = Math.tanh(right[i] * master);
}

// Write 16-bit stereo WAV
const numChannels = 2;
const bitsPerSample = 16;
const blockAlign = (numChannels * bitsPerSample) / 8;
const byteRate = SAMPLE_RATE * blockAlign;
const dataSize = NUM_SAMPLES * blockAlign;
const buffer = Buffer.alloc(44 + dataSize);

buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(numChannels, 22);
buffer.writeUInt32LE(SAMPLE_RATE, 24);
buffer.writeUInt32LE(byteRate, 28);
buffer.writeUInt16LE(blockAlign, 32);
buffer.writeUInt16LE(bitsPerSample, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(dataSize, 40);

let offset = 44;
for (let i = 0; i < NUM_SAMPLES; i++) {
  const l = Math.max(-1, Math.min(1, left[i]));
  const r = Math.max(-1, Math.min(1, right[i]));
  buffer.writeInt16LE(Math.round(l * 32767), offset);
  buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
  offset += 4;
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'showcase-audio.wav');
fs.writeFileSync(outPath, buffer);
console.log(`Generated audio: ${outPath} (${(buffer.length / 1024).toFixed(1)} KB)`);

// Also generate 6 distinct mood tracks under public/audio/ so DynamicShort has immediate variety
// (Any custom .mp3/.wav files you drop into public/audio/ are automatically picked up too!)
const audioDir = path.join(outDir, 'audio');
fs.mkdirSync(audioDir, { recursive: true });

function writeMoodWav(
  fileName: string,
  durationSec: number,
  renderSample: (t: number) => [number, number],
) {
  const total = Math.floor(SAMPLE_RATE * durationSec);
  const dataBytes = total * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let off = 44;
  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    const fade = Math.min(1, t / 0.25) * Math.min(1, (durationSec - t) / 0.6);
    const [l, r] = renderSample(t);
    buf.writeInt16LE(Math.round(Math.tanh(l * fade) * 32767), off);
    buf.writeInt16LE(Math.round(Math.tanh(r * fade) * 32767), off + 2);
    off += 4;
  }
  fs.writeFileSync(path.join(audioDir, fileName), buf);
}

// 1) lofi_night.wav (reuses showcase)
fs.copyFileSync(outPath, path.join(audioDir, 'lofi_night.wav'));

// 2) rain_ambient.wav — calm brownian-ish rain texture + subtle soft clock tick
let rainStateL = 0;
let rainStateR = 0;
writeMoodWav('rain_ambient.wav', 32, (t) => {
  rainStateL = rainStateL * 0.94 + (Math.random() * 2 - 1) * 0.06;
  rainStateR = rainStateR * 0.94 + (Math.random() * 2 - 1) * 0.06;
  const secFrac = t % 1;
  const tick = secFrac < 0.015 ? Math.sin(2 * Math.PI * 820 * secFrac) * Math.exp(-secFrac * 180) * 0.04 : 0;
  return [rainStateL * 0.14 + tick, rainStateR * 0.14 + tick];
});

// 3) minimal_pulse.wav — clean modern sub-pulse at 112 BPM
writeMoodWav('minimal_pulse.wav', 32, (t) => {
  const b = 60 / 112;
  const pos = t % b;
  const kick = pos < 0.09 ? Math.sin(2 * Math.PI * (76 * Math.exp(-pos * 22) + 38) * pos) * Math.exp(-pos * 24) * 0.1 : 0;
  const pad = Math.sin(2 * Math.PI * 196 * t) * 0.035 + Math.sin(2 * Math.PI * 293.66 * t) * 0.025;
  return [kick + pad, kick + pad * 0.96];
});

// 4) piano_calm.wav — sparse minimalist piano notes
const PIANO_NOTES = [261.63, 329.63, 392.0, 493.88, 329.63, 293.66, 220.0, 261.63];
writeMoodWav('piano_calm.wav', 32, (t) => {
  const step = Math.floor(t / 1.6);
  const local = t - step * 1.6;
  const f = PIANO_NOTES[step % PIANO_NOTES.length];
  const env = Math.min(1, local / 0.015) * Math.exp(-local * 2.1);
  const v = (Math.sin(2 * Math.PI * f * local) + 0.25 * Math.sin(2 * Math.PI * f * 2 * local)) * env * 0.09;
  return [v, v * 0.95];
});

// 5) upbeat_short.wav — brighter 120 BPM rhythmic short pulse
writeMoodWav('upbeat_short.wav', 32, (t) => {
  const b = 0.5;
  const pos = t % b;
  const beatIdx = Math.floor(t / b);
  const kick = pos < 0.08 ? Math.sin(2 * Math.PI * (105 * Math.exp(-pos * 30) + 46) * pos) * Math.exp(-pos * 28) * 0.1 : 0;
  const chordFreq = beatIdx % 8 < 4 ? 261.63 : 293.66;
  const pluck = pos < 0.14 ? Math.sin(2 * Math.PI * chordFreq * 2 * pos) * Math.exp(-pos * 18) * 0.045 : 0;
  return [kick + pluck, kick + pluck];
});

// 6) sfx_only.wav — near-silent bed with crisp subtle tactile clicks every 2.5s
writeMoodWav('sfx_only.wav', 32, (t) => {
  const pos = t % 2.5;
  const click = pos < 0.025 ? Math.sin(2 * Math.PI * 680 * pos) * Math.exp(-pos * 150) * 0.05 : 0;
  return [click, click];
});

console.log(`Generated 6 audio mood tracks in ${audioDir}`);
