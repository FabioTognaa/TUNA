// Split in several files so that vitest runs them in parallel.
import { report } from './sweep';

report('noisy room', { noiseDb: -25 }, 2);
