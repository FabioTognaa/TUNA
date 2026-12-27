/**
 * Monophonic pitch detector for guitar strings.
 *
 * 1. Coarse: normalised square difference function (McLeod Pitch Method).
 *    Robust against octave errors, works even if the microphone removes the
 *    fundamental of the low strings.
 * 2. Fine: the phase advance of the first partials between two consecutive
 *    windows gives the exact frequency of each one. Fitting the stiff string
 *    model f_n = n f0 sqrt(1 + B n^2) removes the sharp bias that string
 *    inharmonicity causes in autocorrelation methods.
 *
 * See docs/RICERCA.md.
 */

export interface Pitch {
  hz: number;
  /** NSDF peak height, 0..1: how periodic the signal is. */
  clarity: number;
}

/** A maximum of the NSDF, interpolated between samples. */
interface Peak {
  lag: number;
  height: number;
}

const MIN_HZ = 44;
const MAX_HZ = 700;
const TARGET_RATE = 24000;
const WINDOW = 4096; // ~170 ms at 24 kHz: 8 periods of the lowest G (49 Hz)
const LOWPASS_HZ = 2000;
const HIGHPASS_HZ = 30;

const PEAK_RATIO = 0.92;
// A real period repeats at least as well as its multiples. When the 2nd or 3rd
// partial dominates, the wrong period leaves a residue that its multiple does not.
const RESIDUE_RATIO = 1.5;
const RESIDUE_FLOOR = 0.0002; // interpolation error on nearly perfect signals
const MIN_CLARITY = 0.85;
const MIN_RMS = 0.0004; // about -68 dBFS

const PARTIALS = 6;
const MAX_REFINE_CENTS = 30;

class Biquad {
  private z1 = 0;
  private z2 = 0;
  private constructor(
    private b0: number, private b1: number, private b2: number,
    private a1: number, private a2: number,
  ) {}

  static make(type: 'low' | 'high', hz: number, q: number, rate: number): Biquad {
    const w = (2 * Math.PI * hz) / rate;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    const b1 = type === 'low' ? 1 - cos : -(1 + cos);
    const b0 = Math.abs(b1) / 2;
    return new Biquad(b0 / a0, b1 / a0, b0 / a0, (-2 * cos) / a0, (1 - alpha) / a0);
  }

  run(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

export class PitchDetector {
  private readonly rate: number;
  private readonly decimation: number;
  private readonly filters: Biquad[];
  private readonly ring = new Float32Array(WINDOW);
  private readonly frame = new Float32Array(WINDOW);
  private readonly nsdf: Float32Array;
  private readonly hann = new Float32Array(WINDOW / 2);
  private readonly minLag: number;
  private readonly maxLag: number;
  private write = 0;
  private filled = 0;
  private phase = 0;

  constructor(sampleRate: number) {
    this.decimation = Math.max(1, Math.round(sampleRate / TARGET_RATE));
    this.rate = sampleRate / this.decimation;
    this.filters = [
      Biquad.make('high', HIGHPASS_HZ, Math.SQRT1_2, sampleRate),
      // 4th order Butterworth, also the anti-aliasing filter
      Biquad.make('low', LOWPASS_HZ, 0.5412, sampleRate),
      Biquad.make('low', LOWPASS_HZ, 1.3066, sampleRate),
    ];
    this.minLag = Math.floor(this.rate / MAX_HZ);
    this.maxLag = Math.ceil(this.rate / MIN_HZ);
    this.nsdf = new Float32Array(this.maxLag + 2);
    for (let i = 0; i < this.hann.length; i++) {
      this.hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / this.hann.length);
    }
  }

  push(samples: Float32Array): void {
    const [hp, lp1, lp2] = this.filters;
    for (let i = 0; i < samples.length; i++) {
      const y = lp2.run(lp1.run(hp.run(samples[i])));
      if (++this.phase >= this.decimation) {
        this.phase = 0;
        this.ring[this.write] = y;
        this.write = (this.write + 1) % WINDOW;
        if (this.filled < WINDOW) this.filled++;
      }
    }
  }

  /** Pitch of the most recent window, or null when there is no clear note. */
  analyze(): Pitch | null {
    if (this.filled < WINDOW) return null;
    this.frame.set(this.ring.subarray(this.write));
    this.frame.set(this.ring.subarray(0, this.write), WINDOW - this.write);

    let energy = 0;
    for (let i = 0; i < WINDOW; i++) energy += this.frame[i] ** 2;
    if (Math.sqrt(energy / WINDOW) < MIN_RMS) return null;

    const coarse = this.coarse(energy);
    if (!coarse || coarse.clarity < MIN_CLARITY) return null;
    return { hz: this.refine(coarse.hz), clarity: coarse.clarity };
  }

  private coarse(energy: number): Pitch | null {
    const x = this.frame;
    const n = this.nsdf;
    let m = 2 * energy;
    n[0] = 1;
    for (let lag = 1; lag < n.length; lag++) {
      m -= x[lag - 1] ** 2 + x[WINDOW - lag] ** 2;
      let r = 0;
      for (let j = 0, end = WINDOW - lag; j < end; j++) r += x[j] * x[j + lag];
      n[lag] = m > 0 ? (2 * r) / m : 0;
    }

    // One maximum for every positive lobe after the one around lag zero.
    const peaks: number[] = [];
    let lag = 1;
    while (lag < this.maxLag && n[lag] > 0) lag++;
    let best = -1;
    for (; lag <= this.maxLag; lag++) {
      if (n[lag] > 0) {
        const isPeak = n[lag] > n[lag - 1] && n[lag] >= n[lag + 1];
        if (isPeak && lag >= this.minLag && (best < 0 || n[lag] > n[best])) best = lag;
      } else if (best >= 0) {
        peaks.push(best);
        best = -1;
      }
    }
    if (best >= 0) peaks.push(best);

    let highest = 0;
    for (const p of peaks) highest = Math.max(highest, n[p]);
    const p = peaks.find((q) => n[q] >= PEAK_RATIO * highest);
    if (p === undefined) return null;

    let period = this.peak(p);
    for (let longer = this.longer(period); longer; longer = this.longer(period)) period = longer;
    return { hz: this.rate / period.lag, clarity: Math.min(1, period.height) };
  }

  /** Vertex of the parabola through the NSDF maximum at p. */
  private peak(p: number): Peak {
    const [a, b, c] = [this.nsdf[p - 1], this.nsdf[p], this.nsdf[p + 1]];
    const curve = a - 2 * b + c;
    const shift = curve < 0 ? (0.5 * (a - c)) / curve : 0;
    return { lag: p + shift, height: b - 0.25 * (a - c) * shift };
  }

  /** The multiple of this period that explains the signal clearly better, if any. */
  private longer({ lag, height }: Peak): Peak | null {
    let best: Peak | null = null;
    for (const k of [2, 3]) {
      const reach = Math.max(2, Math.round(0.02 * k * lag));
      const from = Math.round(k * lag) - reach;
      const to = from + 2 * reach;
      if (to > this.maxLag) break;
      let p = from;
      for (let i = from; i <= to; i++) if (this.nsdf[i] > this.nsdf[p]) p = i;
      if (p === from || p === to) continue; // a slope, not a peak
      const candidate = this.peak(p);
      if (
        1 - height > RESIDUE_RATIO * (1 - candidate.height) + RESIDUE_FLOOR &&
        (!best || candidate.height > best.height)
      ) best = candidate;
    }
    return best;
  }

  private refine(hz: number): number {
    const hop = WINDOW - this.hann.length;
    const partials: { n: number; ratio: number; amp: number }[] = [];
    for (let n = 1; n <= PARTIALS && n * hz < LOWPASS_HZ; n++) {
      const w = (2 * Math.PI * n * hz) / this.rate;
      const a = this.bin(0, w);
      const b = this.bin(hop, w);
      // Measured phase advance minus the expected one, wrapped to +-pi.
      let d = Math.atan2(b.im * a.re - b.re * a.im, b.re * a.re + b.im * a.im) - w * hop;
      d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
      const freq = n * hz + (d * this.rate) / (2 * Math.PI * hop);
      partials.push({ n, ratio: freq / n, amp: Math.hypot(b.re, b.im) });
    }

    const loudest = Math.max(...partials.map((h) => h.amp));
    const good = partials.filter(
      (h) => h.amp > 0.03 * loudest && Math.abs(1200 * Math.log2(h.ratio / hz)) < MAX_REFINE_CENTS,
    );
    if (good.length === 0) return hz;

    // Weighted least squares of (f_n / n)^2 = f0^2 + (f0^2 B) n^2.
    // The error on f_n / n goes as 1 / (amp * n).
    let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const { n, ratio, amp } of good) {
      const w = (amp * n) ** 2;
      const x = n * n;
      const y = ratio * ratio;
      sw += w; sx += w * x; sy += w * y; sxx += w * x * x; sxy += w * x * y;
    }
    const det = sw * sxx - sx * sx;
    const slope = good.length >= 3 && det > 0 ? (sw * sxy - sx * sy) / det : 0;
    const maxSlope = 6e-4 * hz * hz; // upper bound for B, so that noise cannot bend the fit
    const clamped = Math.min(maxSlope, Math.max(0, slope));
    // Evaluated at n = 1: the frequency of the real first partial.
    return Math.sqrt(sy / sw + clamped * (1 - sx / sw));
  }

  /** Hann-windowed DFT at a single frequency, by rotating a phasor. */
  private bin(start: number, w: number): { re: number; im: number } {
    const cos = Math.cos(w);
    const sin = Math.sin(w);
    let c = 1, s = 0, re = 0, im = 0;
    for (let i = 0; i < this.hann.length; i++) {
      const v = this.frame[start + i] * this.hann[i];
      re += v * c;
      im -= v * s;
      const next = c * cos - s * sin;
      s = s * cos + c * sin;
      c = next;
    }
    return { re, im };
  }
}
