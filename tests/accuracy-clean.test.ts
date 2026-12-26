// Split in several files so that vitest runs them in parallel.
import { report } from './sweep';

report('clean', { noiseDb: -60 }, 0.5);
report('44.1 kHz', { rate: 44100 }, 1);
