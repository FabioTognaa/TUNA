export interface GuitarString {
  /** Note name without octave, e.g. "E" or "Bb". */
  name: string;
  midi: number;
  hz: number;
}

export interface Tuning {
  /** Key of the tuning = name of the lowest string. */
  key: string;
  /** Semitones from standard E. */
  offset: number;
  /** From string 6 (lowest) to string 1 (highest). */
  strings: GuitarString[];
}

const E_STANDARD = [40, 45, 50, 55, 59, 64];
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Offsets whose notes are conventionally spelled with sharps. */
const SHARP_OFFSETS = new Set([2, -3]);

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export const centsBetween = (hz: number, reference: number): number =>
  1200 * Math.log2(hz / reference);

function makeTuning(offset: number): Tuning {
  const names = SHARP_OFFSETS.has(offset) ? SHARP : FLAT;
  const strings = E_STANDARD.map((base) => {
    const midi = base + offset;
    return { name: names[midi % 12], midi, hz: midiToHz(midi) };
  });
  return { key: strings[0].name, offset, strings };
}

/** Every standard tuning in semitone steps: one per key, from F# down to low G. */
export const TUNINGS: Tuning[] = [2, 1, 0, -1, -2, -3, -4, -5, -6, -7, -8, -9].map(makeTuning);

export const DEFAULT_TUNING = TUNINGS.find((t) => t.offset === 0)!;
