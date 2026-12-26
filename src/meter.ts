import type { Reading } from './dsp/tracker';

/** One canvas pixel is one cent, from -50 to +50. */
const RANGE = 50;
const WIDTH = 2 * RANGE + 1;
const HEIGHT = 26;
const TRACK_TOP = 5;
const TRACK_BOTTOM = 20;

export class Meter {
  private ctx: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.ctx = canvas.getContext('2d')!;
    addEventListener('resize', () => this.fit());
    this.fit();
  }

  /** Integer scale only, so that every pixel is the same size. */
  private fit(): void {
    const room = Math.min(this.canvas.parentElement!.clientWidth, 640);
    const scale = Math.max(1, Math.floor(room / WIDTH));
    this.canvas.style.width = `${WIDTH * scale}px`;
    this.canvas.style.height = `${HEIGHT * scale}px`;
  }

  draw(reading: Reading | null): void {
    const { ctx } = this;
    const css = getComputedStyle(this.canvas);
    const dim = css.getPropertyValue('--dim');
    const color = css.color;
    const box = (x: number, y: number, w: number, h: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
    };
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    for (let c = -RANGE; c <= RANGE; c += 10) {
      const long = c % 50 === 0;
      box(RANGE + c, long ? TRACK_BOTTOM - 3 : TRACK_BOTTOM - 1, 1, long ? 6 : 3, dim);
    }
    // The gate to hit: two posts around zero.
    box(RANGE - 4, 0, 1, HEIGHT, dim);
    box(RANGE + 4, 0, 1, HEIGHT, dim);
    if (!reading) return;

    const cents = Math.round(Math.max(-RANGE, Math.min(RANGE, reading.cents)));
    const x = RANGE + cents;
    // Distance still to go.
    const from = Math.min(x, RANGE);
    for (let i = from; i <= Math.max(x, RANGE); i += 2) box(i, 12, 1, 2, color);

    if (Math.abs(reading.cents) > RANGE) {
      // Off the scale: a chevron pointing outwards.
      const dir = Math.sign(cents);
      for (let i = 0; i < 8; i++) {
        const reach = 7 - i;
        box(x - dir * reach, 12 - i, 1, 2, color);
        box(x - dir * reach, 12 + i, 1, 2, color);
      }
      return;
    }
    const left = Math.max(0, Math.min(WIDTH - 5, x - 2));
    box(left, TRACK_TOP, 5, TRACK_BOTTOM - TRACK_TOP - 1, color);
  }
}
