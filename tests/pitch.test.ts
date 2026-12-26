import { describe, expect, it } from 'vitest';
import { PitchDetector } from '../src/dsp/pitch';
import { pluck } from './synth';

describe('rejection', () => {
  it('ignores silence and noise', () => {
    const d = new PitchDetector(48000);
    d.push(new Float32Array(16384));
    expect(d.analyze()).toBeNull();
    d.push(pluck(100, { partial: () => 0, noiseDb: 0, seconds: 0.5 }));
    expect(d.analyze()).toBeNull();
  });
});

it('is fast enough for real time', () => {
  const d = new PitchDetector(48000);
  d.push(pluck(82.4, { seconds: 0.5 }));
  const start = performance.now();
  for (let i = 0; i < 100; i++) d.analyze();
  const ms = (performance.now() - start) / 100;
  console.log(`analyze: ${ms.toFixed(2)} ms`);
  expect(ms).toBeLessThan(15);
});
