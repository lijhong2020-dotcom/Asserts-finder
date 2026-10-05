Local browser OCR assets for Asset Finder.

- `tesseract.min.js` and `worker.min.js`: Tesseract.js 7.0.0, Apache-2.0. The upstream license is in `LICENSE.md`.
- `core/`: tesseract.js-core 7.x LSTM WebAssembly loaders and binaries (non-SIMD, SIMD, and relaxed SIMD), Apache-2.0. The upstream license is in `LICENSE`. The app uses LSTM-only mode, so legacy-engine binaries are not included.
- `lang/eng.traineddata.gz` and `lang/chi_sim.traineddata.gz`: `@tesseract.js-data/eng` and `@tesseract.js-data/chi_sim` 1.0.0, MIT. These are the smaller `4.0.0_best_int` language files.

The application fetches these files from its own origin and performs OCR in a Web Worker on the user's device. It does not send selected source files to the OCR package maintainers.
