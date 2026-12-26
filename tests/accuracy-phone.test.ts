// Split in several files so that vitest runs them in parallel.
import { report } from './sweep';

report('quiet', { gain: 0.003, noiseDb: -35 }, 1);
report('phone mic, weak fundamental', { partial: (n) => (n === 1 ? 0.03 : 1 / n) }, 1);
