export interface PluckOptions {
  rate?: number;
  seconds?: number;
  /** Inharmonicity coefficient. */
  B?: number;
  noiseDb?: number;
  gain?: number;
  /** Relative level of partial n. */
  partial?: (n: number) => number;
  seed?: number;
}

function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Decaying stiff string. `hz` is the frequency of the first partial. */
export function pluck(hz: number, o: PluckOptions = {}): Float32Array {
  const { rate = 48000, seconds = 1.2, B = 1e-4, noiseDb = -45, gain = 0.1, seed = 1 } = o;
  const partial = o.partial ?? ((n) => Math.abs(Math.sin(n * Math.PI * 0.18)) / n);
  const rnd = random(seed);
  const out = new Float32Array(Math.round(rate * seconds));
  const f0 = hz / Math.sqrt(1 + B);
  for (let n = 1; n <= 25; n++) {
    const f = n * f0 * Math.sqrt(1 + B * n * n);
    if (f > rate / 2.2) break;
    const phase = rnd() * 2 * Math.PI;
    const decay = 1.2 + 0.5 * n;
    // Damped rotating phasor: much faster than calling exp and sin per sample.
    const w = (2 * Math.PI * f) / rate;
    const damp = Math.exp(-decay / rate);
    const cos = damp * Math.cos(w), sin = damp * Math.sin(w);
    let c = gain * partial(n) * Math.cos(phase), s = gain * partial(n) * Math.sin(phase);
    for (let i = 0; i < out.length; i++) {
      out[i] += s;
      const next = c * cos - s * sin;
      s = s * cos + c * sin;
      c = next;
    }
  }
  const noise = gain * 10 ** (noiseDb / 20) * Math.sqrt(12);
  for (let i = 0; i < out.length; i++) out[i] += (rnd() - 0.5) * noise;
  return out;
}
