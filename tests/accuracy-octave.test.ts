// Split in several files so that vitest runs them in parallel.
import { report } from './sweep';

// Levels measured on a real low Eb: odd partials 20-40 dB below the 2nd.
const LEVELS = [0.025, 1, 0.08, 0.04, 0.015, 0.02];
report('2nd partial 30 dB over the fundamental', { partial: (n) => LEVELS[n - 1] ?? 0.002 }, 3);
