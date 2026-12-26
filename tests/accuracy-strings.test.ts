// Split in several files so that vitest runs them in parallel.
import { report } from './sweep';

report('stiff strings', { B: 3e-4 }, 1);
report('strong 2nd partial', { partial: (n) => (n === 2 ? 1 : 0.3 / n) }, 1);
