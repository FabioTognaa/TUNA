import { canAutoStart, mic } from './audio/mic';
import { PitchDetector } from './dsp/pitch';
import { Tracker, type Reading } from './dsp/tracker';
import { Meter } from './meter';
import { DEFAULT_TUNING, TUNINGS } from './tunings';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const app = $('app');
const picker = $<HTMLDialogElement>('picker');
const startButton = $<HTMLButtonElement>('start');
const meter = new Meter($<HTMLCanvasElement>('meter'));

let tuning = DEFAULT_TUNING;
let selected: number | null = null;
let running = false;
let message = '';
const tracker = new Tracker(tuning, selected);

const setText = (el: HTMLElement, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};
const button = (label: string, onClick: () => void): HTMLButtonElement => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
};

// --- Controls -------------------------------------------------------------

function select(string: number | null): void {
  selected = string;
  tracker.configure(tuning, selected);
  renderControls();
}

const keyButtons = TUNINGS.map((t) => {
  const b = button(`${t.key} standard`, () => {
    tuning = t;
    picker.close();
    select(selected);
  });
  const offset = document.createElement('small');
  offset.textContent = t.offset > 0 ? `+${t.offset}` : `${t.offset}`;
  b.append(t.key, offset);
  $('keys').append(b);
  return b;
});

const stringButtons = tuning.strings.map((_, i) => {
  // Tapping the selected string again goes back to automatic.
  const b = button('', () => select(selected === i ? null : i));
  const gauge = document.createElement('i');
  gauge.style.height = `${6 - i}px`;
  b.append(document.createElement('span'), gauge);
  $('strings').append(b);
  return b;
});

function renderControls(): void {
  setText($('key-name'), tuning.key);
  keyButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(TUNINGS[i] === tuning)));
  stringButtons.forEach((b, i) => {
    const { name } = tuning.strings[i];
    b.firstElementChild!.textContent = name;
    b.setAttribute('aria-label', `Corda ${6 - i}, ${name}`);
    b.setAttribute('aria-pressed', String(selected === i));
  });
  $('auto').setAttribute('aria-pressed', String(selected === null));
  render(null);
}

$('key').addEventListener('click', () => picker.showModal());
$('auto').addEventListener('click', () => select(null));
picker.addEventListener('click', (e) => {
  if (e.target === picker) picker.close();
});

// --- Display --------------------------------------------------------------

function render(reading: Reading | null): void {
  const string = reading?.string ?? selected;
  const target = string === null ? null : tuning.strings[string];
  const cents = reading ? Math.round(reading.cents) : 0;

  app.dataset.state = !reading ? 'idle' : reading.inTune ? 'good' : 'off';
  app.classList.toggle('held', reading !== null && !reading.live);

  const note = $('note');
  const name = target?.name ?? '-';
  if (note.dataset.name !== name) {
    note.dataset.name = name;
    note.replaceChildren(name[0]);
    if (name[1]) {
      const accidental = document.createElement('small');
      accidental.textContent = name[1];
      note.append(accidental);
    }
  }
  setText($('which'), string === null ? '' : `CORDA ${6 - string}`);

  const centsEl = $('cents');
  const value = reading ? `${cents > 0 ? '+' : ''}${cents}` : '';
  if (centsEl.dataset.value !== value) {
    centsEl.dataset.value = value;
    centsEl.replaceChildren(value);
    if (value) {
      const unit = document.createElement('small');
      unit.textContent = ' CENT';
      centsEl.append(unit);
    }
  }
  setText($('hint'), message || hint(reading));
  stringButtons.forEach((b, i) => b.classList.toggle('heard', reading?.string === i));
  meter.draw(reading);
}

function hint(reading: Reading | null): string {
  if (!reading) return running ? 'SUONA UNA CORDA' : '';
  if (reading.inTune) return 'ACCORDATA!';
  if (Math.abs(reading.cents) <= 4) return 'QUASI...';
  return reading.cents < 0 ? 'TENDI' : 'ALLENTA';
}

// --- Microphone -----------------------------------------------------------

let queue: Promise<void> = Promise.resolve();
/** Start and stop never overlap, however fast the app is paused and resumed. */
const enqueue = (job: () => Promise<void>) => (queue = queue.then(job, job));

async function start(): Promise<void> {
  if (running || document.hidden) return;
  startButton.hidden = true;
  let detector: PitchDetector | null = null;
  let rate = 0;
  try {
    await mic.start((samples, sampleRate) => {
      if (!detector || sampleRate !== rate) {
        rate = sampleRate;
        detector = new PitchDetector(rate);
      }
      detector.push(samples);
      render(tracker.update(detector.analyze()?.hz ?? null, performance.now()));
    });
    running = true;
    message = '';
  } catch (error) {
    console.error(error);
    message = 'MICROFONO NON DISPONIBILE. CONTROLLA I PERMESSI';
    startButton.hidden = false;
  }
  render(null);
}

async function stop(): Promise<void> {
  if (!running) return;
  running = false;
  await mic.stop();
  tracker.reset();
}

let wanted = canAutoStart;
startButton.addEventListener('click', () => {
  wanted = true;
  enqueue(start);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) enqueue(stop);
  else if (wanted) enqueue(start);
});

renderControls();
if (canAutoStart) enqueue(start);
else startButton.hidden = false;
