import { writeFileSync } from 'node:fs';

const RATE = 22050;
const ROOT = 880;
const MAJOR_THIRD = ROOT * 2 ** (4 / 12);
const HALF_STEP_ABOVE = ROOT * 2 ** (5 / 12);
const NOTES = [
  { hertz: ROOT, from: 0, seconds: 0.4 },
  { hertz: MAJOR_THIRD, from: 0.18, seconds: 0.4 },
  { hertz: HALF_STEP_ABOVE, from: 0.36, seconds: 0.75 },
];
const SECONDS = 1.15;

const samples = new Int16Array(Math.round(RATE * SECONDS));
for (let index = 0; index < samples.length; index += 1) {
  const at = index / RATE;
  const level = NOTES.reduce((sum, { hertz, from, seconds }) => {
    const into = at - from;
    if (into < 0 || into > seconds) {
      return sum;
    }
    const envelope = Math.min(1, into / 0.008) * Math.exp(-4.5 * (into / seconds));
    return sum + envelope * (Math.sin(2 * Math.PI * hertz * into) + 0.35 * Math.sin(4 * Math.PI * hertz * into));
  }, 0);
  samples[index] = Math.max(-1, Math.min(1, level * 0.6)) * 32767;
}

const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + samples.byteLength, 4);
header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(samples.byteLength, 40);

writeFileSync(new URL('../../apps/vendor-frontend/src/assets/order-chime.wav', import.meta.url), Buffer.concat([header, Buffer.from(samples.buffer)]));
