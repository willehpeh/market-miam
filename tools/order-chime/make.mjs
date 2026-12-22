import { writeFileSync } from 'node:fs';

const RATE = 22050;
const A = 880;
const above = (semitones) => A * 2 ** (semitones / 12);

const SOUNDS = {
  'order-chime': {
    seconds: 1.15,
    notes: [
      { hertz: A, from: 0, seconds: 0.4 },
      { hertz: above(5), from: 0.18, seconds: 0.4 },
      { hertz: above(7), from: 0.36, seconds: 0.75 },
    ],
  },
  'code-confirmed': {
    seconds: 0.6,
    notes: [
      { hertz: A, from: 0, seconds: 0.2 },
      { hertz: above(4), from: 0.07, seconds: 0.2 },
      { hertz: above(7), from: 0.14, seconds: 0.45 },
    ],
  },
  'code-refused': {
    seconds: 0.62,
    notes: [
      { hertz: A, from: 0, seconds: 0.22 },
      { hertz: above(-6), from: 0.11, seconds: 0.5 },
    ],
  },
};

function wave({ seconds, notes }) {
  const samples = new Int16Array(Math.round(RATE * seconds));
  for (let index = 0; index < samples.length; index += 1) {
    const at = index / RATE;
    const level = notes.reduce((sum, { hertz, from, seconds: length }) => {
      const into = at - from;
      if (into < 0 || into > length) {
        return sum;
      }
      const envelope = Math.min(1, into / 0.008) * Math.exp(-4.5 * (into / length));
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
  return Buffer.concat([header, Buffer.from(samples.buffer)]);
}

for (const [name, sound] of Object.entries(SOUNDS)) {
  writeFileSync(new URL(`../../apps/vendor-frontend/src/assets/${name}.wav`, import.meta.url), wave(sound));
}
