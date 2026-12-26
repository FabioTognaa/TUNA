import { expect, it } from 'vitest';
import { PitchDetector } from '../src/dsp/pitch';
import { centsBetween, TUNINGS } from '../src/tunings';
import { pluck, type PluckOptions } from './synth';

const BLOCK = 1024;

/** Error in cents of every analysed frame. Missing detections are NaN. */
function errors(hz: number, o: PluckOptions = {}): number[] {
  const detector = new PitchDetector(o.rate ?? 48000);
  const signal = pluck(hz, o);
  const out: number[] = [];
  for (let i = 0; i + BLOCK <= signal.length; i += BLOCK) {
    detector.push(signal.subarray(i, i + BLOCK));
    if (i < 9 * BLOCK) continue; // window not full yet
    const p = detector.analyze();
    out.push(p ? centsBetween(p.hz, hz) : NaN);
  }
  return out;
}

const worst = (e: number[]) => Math.max(...e.map((x) => (Number.isNaN(x) ? Infinity : Math.abs(x))));

/** Every string of every tuning, slightly out of tune in different ways. */
function sweep(o: PluckOptions): { max: number; where: string } {
  let max = 0;
  let where = '';
  for (const t of TUNINGS) {
    t.strings.forEach((s, i) => {
      const detune = ((i * 37 + t.offset * 11) % 45);
      const w = worst(errors(s.hz * 2 ** (detune / 1200), { seconds: 0.7, seed: i + 1, ...o }));
      if (w > max) { max = w; where = `${t.key}/${s.name} ${s.hz.toFixed(1)} Hz`; }
    });
  }
  return { max, where };
}

export const report = (name: string, o: PluckOptions, limit: number) =>
  it(`${name}: every frame within ${limit} cents`, () => {
    const r = sweep(o);
    console.log(`${name}: worst ${r.max.toFixed(3)} cents at ${r.where}`);
    expect(r.max).toBeLessThan(limit);
  }, 60_000);
