import { centsBetween, type Tuning } from '../tunings';

export interface Reading {
  /** Index in tuning.strings, 0 = string 6 (lowest). */
  string: number;
  /** Smoothed distance from the target, in cents. Positive = too sharp. */
  cents: number;
  hz: number;
  inTune: boolean;
}

const HISTORY = 5;
const JUMP_CENTS = 60;
// No two open strings are an octave apart: such a jump is more likely the 2nd
// partial outliving the fundamental, so it must last longer to be believed.
const OCTAVE_FRAMES = 24; // ~0.5 s
const HOLD_MS = 1500;
const ENTER_CENTS = 2; // to become "in tune"...
const EXIT_CENTS = 4; // ...and to stop being so
const SETTLE_MS = 250;
const SWITCH_MARGIN_CENTS = 60;

const median = (values: number[]): number => {
  const v = [...values].sort((a, b) => a - b);
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
};

/** Turns raw pitches into a steady reading against the selected tuning. */
export class Tracker {
  private history: number[] = []; // log2(hz)
  private outliers: number[] = [];
  private smooth: number | null = null;
  private string: number | null = null;
  private lastSeen = -Infinity;
  private goodSince: number | null = null;
  private inTune = false;

  /** selected: string index, or null for automatic detection. */
  constructor(private tuning: Tuning, private selected: number | null = null) {}

  configure(tuning: Tuning, selected: number | null): void {
    this.tuning = tuning;
    this.selected = selected;
    this.reset();
  }

  reset(): void {
    this.history = [];
    this.outliers = [];
    this.smooth = null;
    this.string = null;
    this.goodSince = null;
    this.inTune = false;
    this.lastSeen = -Infinity;
  }

  update(hz: number | null, now: number): Reading | null {
    if (hz === null) {
      if (now - this.lastSeen > HOLD_MS) this.reset();
      this.goodSince = null;
      return this.reading();
    }
    this.lastSeen = now;
    if (!this.accept(Math.log2(hz))) return this.reading();

    const target = median(this.history);
    const diff = this.smooth === null ? Infinity : Math.abs(target - this.smooth) * 1200;
    // Follow the tuning peg immediately, calm down when the pitch is still.
    const alpha = diff > 15 ? 1 : diff > 4 ? 0.6 : 0.25;
    this.smooth = this.smooth === null ? target : this.smooth + alpha * (target - this.smooth);

    const f = 2 ** this.smooth;
    this.string = this.selected ?? this.nearest(f);
    this.settle(Math.abs(centsBetween(f, this.tuning.strings[this.string].hz)), now);
    return this.reading();
  }

  /** A jump must be confirmed by a second frame, or by many if it is an octave up. */
  private accept(value: number): boolean {
    const far = (a: number, b: number) => Math.abs(a - b) * 1200 > JUMP_CENTS;
    if (this.history.length > 0 && far(value, median(this.history))) {
      if (this.outliers.length === 0 || far(value, this.outliers[0])) {
        this.outliers = [value];
        return false;
      }
      if (!far(value - 1, median(this.history)) && this.outliers.length < OCTAVE_FRAMES) {
        this.outliers.push(value);
        return false;
      }
      this.history = [this.outliers[0]];
      this.smooth = null;
      this.goodSince = null;
      this.inTune = false;
    }
    this.outliers = [];
    this.history.push(value);
    if (this.history.length > HISTORY) this.history.shift();
    return true;
  }

  private nearest(hz: number): number {
    const distance = (i: number) => Math.abs(centsBetween(hz, this.tuning.strings[i].hz));
    let best = 0;
    for (let i = 1; i < this.tuning.strings.length; i++) {
      if (distance(i) < distance(best)) best = i;
    }
    // Hysteresis: do not flicker between two strings half way.
    if (this.string !== null && distance(this.string) < distance(best) + SWITCH_MARGIN_CENTS) {
      return this.string;
    }
    return best;
  }

  private settle(error: number, now: number): void {
    if (error > EXIT_CENTS) {
      this.inTune = false;
      this.goodSince = null;
    } else if (error <= ENTER_CENTS) {
      this.goodSince ??= now;
      if (now - this.goodSince >= SETTLE_MS) this.inTune = true;
    } else if (!this.inTune) {
      this.goodSince = null;
    }
  }

  private reading(): Reading | null {
    if (this.smooth === null || this.string === null) return null;
    const hz = 2 ** this.smooth;
    const cents = centsBetween(hz, this.tuning.strings[this.string].hz);
    return { string: this.string, cents, hz, inTune: this.inTune };
  }
}
