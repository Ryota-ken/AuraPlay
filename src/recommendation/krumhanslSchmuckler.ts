/**
 * Krumhansl–Schmuckler key estimation from a 12-bin chroma vector.
 * Profiles from Krumhansl & Kessler (1982), widely used in MIR.
 */

export const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
export const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

export function rotateProfile(arr: number[], steps: number): number[] {
  const s = ((steps % arr.length) + arr.length) % arr.length;
  return arr.slice(s).concat(arr.slice(0, s));
}

function correlation(a: number[], b: number[]): number {
  const n = a.length;
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < n; i += 1) {
    meanA += a[i];
    meanB += b[i];
  }
  meanA /= n;
  meanB /= n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i += 1) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  if (denA === 0 || denB === 0) return 0;
  return num / Math.sqrt(denA * denB);
}

function normalizeChroma(chroma: number[]): number[] {
  const sum = chroma.reduce((s, v) => s + v, 0);
  if (sum <= 1e-9) return chroma.map(() => 1 / 12);
  return chroma.map((v) => v / sum);
}

/**
 * @param chroma — length-12 pitch-class energies (any order C..B)
 * @returns key string like "D minor" or "Gb major"
 */
export function estimateKeyFromChroma(chroma: number[]): string {
  const c = normalizeChroma(chroma);
  let bestR = -Infinity;
  let bestLabel = "C major";

  for (let tonic = 0; tonic < 12; tonic += 1) {
    const majProf = rotateProfile(MAJOR_PROFILE, tonic);
    const minProf = rotateProfile(MINOR_PROFILE, tonic);
    const rMaj = correlation(c, majProf);
    const rMin = correlation(c, minProf);
    if (rMaj > bestR) {
      bestR = rMaj;
      bestLabel = `${NOTE_NAMES[tonic]} major`;
    }
    if (rMin > bestR) {
      bestR = rMin;
      bestLabel = `${NOTE_NAMES[tonic]} minor`;
    }
  }
  return bestLabel;
}
