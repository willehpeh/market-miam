import { writeFileSync } from 'node:fs';

const RATE = 22050;
const NOTES = [
  { hertz: 880, from: 0, seconds: 0.45 },
  { hertz: 1174.66, from: 0.22, seconds: 0.7 },
];
const SECONDS = 0.95;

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
