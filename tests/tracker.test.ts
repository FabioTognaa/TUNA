import { describe, expect, it } from 'vitest';
import { Tracker } from '../src/dsp/tracker';
import { DEFAULT_TUNING, TUNINGS } from '../src/tunings';

const shift = (hz: number, cents: number) => hz * 2 ** (cents / 1200);
const feed = (t: Tracker, hz: number | null, frames: number, from = 0) => {
  let r = null;
  for (let i = 0; i < frames; i++) r = t.update(hz, from + i * 21);
  return r;
};

describe('tunings', () => {
  it('defaults to E standard', () => {
    expect(DEFAULT_TUNING.strings.map((s) => s.name)).toEqual(['E', 'A', 'D', 'G', 'B', 'E']);
    expect(DEFAULT_TUNING.strings[0].hz).toBeCloseTo(82.407, 2);
    expect(DEFAULT_TUNING.strings[5].hz).toBeCloseTo(329.628, 2);
  });
  it('covers the 12 keys once, a semitone apart', () => {
    expect(new Set(TUNINGS.map((t) => t.key)).size).toBe(12);
    TUNINGS.slice(1).forEach((t, i) => expect(TUNINGS[i].offset - t.offset).toBe(1));
  });
  it('spells the notes as guitarists do', () => {
    const names = (key: string) => TUNINGS.find((t) => t.key === key)!.strings.map((s) => s.name).join(' ');
    expect(names('Eb')).toBe('Eb Ab Db Gb Bb Eb');
    expect(names('D')).toBe('D G C F A D');
    expect(names('C#')).toBe('C# F# B E G# C#');
  });
});

describe('tracker', () => {
  it('finds the string automatically', () => {
    DEFAULT_TUNING.strings.forEach((s, i) => {
      const r = feed(new Tracker(DEFAULT_TUNING), shift(s.hz, -30), 10)!;
      expect(r.string).toBe(i);
      expect(r.cents).toBeCloseTo(-30, 1);
    });
  });
  it('measures against the selected string even if another is nearer', () => {
    const r = feed(new Tracker(DEFAULT_TUNING, 0), 110, 10)!;
    expect(r.string).toBe(0);
    expect(r.cents).toBeCloseTo(500, 0);
  });
  it('needs a steady pitch to say in tune, then leaves when it drifts', () => {
    const t = new Tracker(DEFAULT_TUNING);
    expect(feed(t, 110, 3)!.inTune).toBe(false);
    expect(feed(t, 110, 15, 63)!.inTune).toBe(true);
    expect(feed(t, shift(110, 8), 20, 400)!.inTune).toBe(false);
  });
  it('ignores a single octave glitch but follows a new note', () => {
    const t = new Tracker(DEFAULT_TUNING);
    feed(t, 110, 10);
    expect(t.update(220, 220)!.cents).toBeCloseTo(0, 1);
    feed(t, 110, 3, 240);
    expect(feed(t, 196, 3, 320)!.string).toBe(3);
  });
  it('does not mistake a lingering octave for another string', () => {
    const eb = TUNINGS.find((t) => t.key === 'Eb')!;
    const t = new Tracker(eb);
    feed(t, eb.strings[0].hz, 10);
    expect(feed(t, 2 * eb.strings[0].hz, 15, 210)!).toMatchObject({ string: 0 });
    expect(feed(t, 2 * eb.strings[0].hz, 30, 525)!.cents).toBeGreaterThan(100); // real after all
  });
  it('holds the last value briefly, then clears', () => {
    const t = new Tracker(DEFAULT_TUNING);
    feed(t, 110, 10);
    expect(t.update(null, 500)).toMatchObject({ string: 1 });
    expect(t.update(null, 2500)).toBeNull();
  });
});
