# Performance Benchmarks

## Local puzzle-generation timing

The following measurements use Node.js 26.13.0 and Vite's SSR loader on the development host. Each level was generated uncached once per run. Times are JavaScript generation time, not Android frame time.

| Level | Grid | Sample arrows | Before worker change | After worker change |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 15×15 | 30 | 3.62 ms | 5.42 ms |
| 2 | 30×30 | 92 | 5.42 ms | 5.34 ms |
| 5 | 45×45 | 174 | 80.30 ms | 82.23 ms |
| 10 | 60×60 | 258 | 67.20 ms | 75.39 ms |

The generation algorithm itself was not changed, so these timings are expected to remain similar. The optimization moves normal level loading and prewarming to a worker, keeping that CPU work off the UI thread when workers are available. The before/after variation is host timing noise; it is not a claim that generation became faster. Phase 2 added development measurements for worker startup, postMessage duration, execution, round trip, cache rate, and end-to-end level-open time, but no browser/Android runtime sample was available.

## Production bundle size

| Artifact | Before | After |
| --- | ---: | ---: |
| Main JavaScript | 562.23 kB (152.73 kB gzip) | 565.04 kB (153.62 kB gzip) |
| CSS | 102.43 kB (14.42 kB gzip) | 102.47 kB (14.44 kB gzip) |
| Puzzle worker | — | 8.95 kB |

The worker is emitted as a separate asset and runs only when generation is requested. Vite still warns that the main minified JavaScript chunk exceeds 500 kB.

## Phase 2 production bundle size

The Phase 2 production build measured the main JavaScript chunk at 533.02 kB (148.64 kB gzip), down from 565.04 kB (153.62 kB gzip) after Phase 1. The 38.80 kB feature-screen chunk (8.61 kB gzip) now loads only when Challenge, Cosmetics, Coin Store, or Editor opens. CSS is 102.47 kB (14.44 kB gzip); the puzzle worker is 9.08 kB. Vite still warns because the main minified chunk exceeds 500 kB.

## Phase 2 runtime instrumentation

No browser or Android worker trace was available, so worker initialization, postMessage time, generation time, response round trip, approximate response overhead, cache hit rate, level-open time, FPS, frame percentiles, and input-to-frame latency have no measured values yet. The app records these in development when launched with `?perf=1`; instrumentation is not evidence of an improvement by itself. Response overhead is an estimate (`round trip - worker compute`) and includes scheduling and serialization; browser APIs do not expose exact structured-clone time for this object.

## Android runtime metrics

FPS, frame-time percentiles, dropped frames, touch latency, CPU/GPU utilization, memory, battery, thermal behavior, and ANRs were not measured. No Android device, Android SDK, or `adb` executable was available. Capacitor asset sync passed, but the Gradle wrapper could not fetch Gradle 8.14.3 because network access is denied. Do not treat local JavaScript timings or bundle sizes as Android runtime performance results.

## Phase 3 animation build and regression results

The final production build after the SVG animation updates emitted a 533.10 kB main JavaScript chunk (148.53 kB gzip), 38.80 kB feature-screen chunk (8.61 kB gzip), 102.54 kB CSS (14.45 kB gzip), and 9.08 kB puzzle worker. Vite continues to warn about the main chunk exceeding 500 kB.

The frontend regression run passed all 7 tests, including new checks for easing endpoints/monotonicity and bounded blocked-arrow recoil, plus the 5 existing puzzle and worker tests. TypeScript lint and the production build also passed. These are host checks; they do not measure Android frame pacing or visual smoothness.

No representative Android device was available for a 60/90/120 Hz trace. FPS, frame-time percentiles, touch latency, CPU/GPU use, and memory are therefore still unmeasured. See `PERFORMANCE_TESTING.md` for the remaining device matrix.
