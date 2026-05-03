declare module "essentia.js" {
  export class Essentia {
    public constructor(wasm: unknown);
    public PercivalBpmEstimator(vector: unknown): { bpm: number };
  }

  /** Factory that loads the WASM runtime; shape varies by build — treat as callable. */
  export const EssentiaWASM: unknown;

  const _default: unknown;
  export default _default;
}
