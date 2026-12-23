# Performance Audit

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](render-free-deployment.md) and [Firestore cutover](firestore-migration.md).

## Scope and architecture

The game is a React 19 and TypeScript single-page app built with Vite. Capacitor 8 packages the web app for Android, where the board is rendered in a WebView. Gameplay uses SVG paths and React-authoritative state, with transient effects updated directly in the SVG DOM; there is no native game engine, Canvas renderer, or WebGL renderer. The separate Express/Mongoose service handles account and progress sync, purchases, and catalog data.

Campaign boards use deterministic 15×15, 30×30, 45×45, and 60×60 grids. A local sample generated 30 arrows for level 1, 92 for level 2, 174 for level 5, and 258 for level 10. Custom-level decoding is limited to 12×12. The current game therefore generates boards with hundreds of arrows at most, rather than thousands.

## Confirmed performance risks

- **Synchronous level generation on the UI thread:** `generateFromSpec` can make up to 32 attempts for smaller boards and 40 for 45×45 or 60×60 boards. Before this change, the app called it synchronously from the prewarm timer, level starts, daily starts, and initial state setup. A local uncached-generation measurement took 80.30 ms for level 5 and 67.20 ms for level 10. Those durations exceed a 16.67 ms 60 FPS frame budget. The source path and local timing confirm a UI-thread blocking risk; no Android trace was available to quantify its contribution on a device.
- **Animation work while hidden:** the SVG effects loop requested animation frames while a move animation was active and had no visibility check. It now cancels its frame request while the document is hidden and restarts on return.
- **Unrelated React updates reaching the board:** the large app component owns many screen and commerce states. The board was not memoized, and its inline footer element changed on unrelated parent renders. The board and footer are now memoized so unrelated state changes can skip board work.
- **Per-frame SVG math remains:** active flying, recoil, and particle effects still calculate SVG paths and particle positions at the configured FPS cap. The overlay now applies those values directly without per-frame React updates. Geometry is cached, and the loop pauses while hidden, but device profiling is needed to determine whether this work still exceeds the frame budget.

## Existing protections found

- `buildArrowOccupancyGrid` uses a typed grid for board hit/status checks; gameplay does not scan every arrow for every cell on the exit ray.
- Arrow geometry is cached in a `WeakMap`; campaign and daily levels have bounded in-memory caches.
- Static arrow SVG items are memoized. Pan and shake updates use direct transforms instead of React state on every pointer/frame update.
- Cloud sync is debounced and asynchronous, retries use exponential backoff, and arrow moves do not make backend requests.
- Sound playback already pauses with app lifecycle changes. Ads and purchases use asynchronous plugin calls.

## Areas not established as bottlenecks

No source path was found that makes a network or MongoDB request for each arrow movement. No evidence from this audit establishes a GPU fill-rate issue, memory leak, database query bottleneck, advertisement SDK stall, or ANR. These require runtime traces and device tests; they are not claimed as measured findings.

## Phase 2 source audit

- The Phase 2 overlay removed per-frame React state updates and used one `requestAnimationFrame` loop for SVG effects. Phase 3 below supersedes the flight/recoil geometry and easing used at that stage.
- Phase 2 still recalculated the moving arrow path each frame. Phase 3 now keeps the cached path fixed and moves it with an SVG group transform; timestamps and particle attributes still update during motion. Direct DOM updates do not establish that SVG or GPU work is below the device frame budget. No Canvas migration is justified without representative traces; the renderer also supplies per-arrow interaction and accessibility semantics.
- Pan and pinch handlers now reuse one board rectangle measurement during a gesture instead of reading layout repeatedly from pointer-move events. Board transforms remain direct DOM writes, and `will-change` is applied only during active gestures.
- Campaign and daily generation share one module worker while the app is foregrounded. The worker announces readiness, same-key requests share work, results populate existing caches, and prewarm-only jobs are discarded when the document is hidden. App-level sequence guards reject stale results; synchronous generation already underway in a worker cannot be interrupted.
- Development diagnostics can report frame intervals, requested frame rate, >1.5-target-frame gaps, long tasks, App/ArrowBoard render counts, arrow input-to-next-frame time, animation duration, level-load duration, worker startup/compute/round-trip times, cache hit rate, and stale-result discards. They are opt-in and do not create a production overlay.
- Challenge, cosmetics, coin-store, and editor screens now load from a deferred feature-screen chunk. Profile, settings, statistics, achievements, splash, home, and levels remain in the shared `SubScreens.tsx` module and are not independently deferred.

## WebView and Android configuration review

- The app targets Android API 36, and its manifest does not disable hardware acceleration. Android enables it by default for target API 14 and later; no WebView flags or graphics configuration were added. Actual WebView/GPU utilization still requires device profiling. [Android hardware-acceleration guidance](https://developer.android.com/topic/performance/hardware-accel?hl=en)
- The existing native frame-rate plugin requests 30, 60, 90, or 120 Hz according to the selected game cap. It picks a supported display mode on Android versions before 14; the effective refresh rate and frame pacing were not measurable here.
- The local project uses Android Gradle Plugin 8.13.0, Gradle 8.14.3, JDK 21, and compile SDK 36. This matches the AGP 8.13 minimum Gradle 8.13/JDK 17 and Capacitor 8's Java 21 recommendation. Capacitor's current Android documentation says API 26+ is supported, while this app still declares minSdk 24. That compatibility gap is documented and left unchanged to avoid silently dropping Android 7 devices. [AGP 8.13 compatibility](https://developer.android.com/build/releases/agp-8-13-0-release-notes?hl=en), [Capacitor 8 Android setup](https://capacitorjs.com/docs/v8/getting-started/environment-setup), [Capacitor 8 Java recommendation](https://capacitorjs.com/docs/v8/updating/plugins/8-0)

## Environment limits

No Android SDK or `adb` executable was available. Capacitor web assets synchronized successfully, but the Gradle wrapper could not download Gradle 8.14.3 in the network-restricted environment, and no local SDK exists at the configured path. The source audit and bundle measurements are not substitutes for Android Studio Profiler, Perfetto, GPU Inspector, or sustained device testing. See `PERFORMANCE_BENCHMARKS.md` and `PERFORMANCE_TESTING.md`.

## Phase 3 animation and SVG review

- Successful exits now translate the complete cached arrow path as one SVG group along its facing direction. The shaft, bends, and arrowhead remain the same shape and orientation while it travels. A cubic ease-in/ease-out curve starts and settles at rest; the exit duration remains 260 ms.
- Recoil uses the same original SVG geometry and a short damped spring translation, with the existing red impact feedback and a smoothly expanding impact ring. A repeated tap replaces that arrow's recoil; an earlier cleanup timer can no longer terminate the newer recoil.
- The timestamp-driven SVG scheduler writes transforms, opacity, and particle coordinates directly. Flight and recoil no longer slice the arrow path or rebuild its SVG `d` string on every frame. Trail points are prepared when an animation starts; particles use a small gravity term and eased fade.
- Level-complete confetti keeps its 36 SVG elements stable and updates their attributes directly, instead of updating React state every animation frame. The completion handoff now follows the final arrow's 260 ms movement with a 320 ms total settle time. Confetti supplies the next visual beat.
- Touch-down has immediate opacity feedback. Hint and tutorial SVG loops follow the live reduced-motion preference; reduced-motion mode keeps short arrow movement and impact feedback, while suppressing continuous trails, sparks, board shake, and hint/tutorial pulsing. Zoom and pan settle with a 180 ms easing curve (near-instant under reduced motion). Existing CSS screen-entry transitions already honor the global reduced-motion rule.
- No gameplay undo action exists in the current UI; undo is only present in the puzzle editor. No gameplay rule or new undo feature was introduced, so there is no gameplay reverse-flight path to tune.
- No Canvas migration was made. Device profiling has not demonstrated an SVG limitation, and the current SVG work now reuses static arrow geometry during movement. FPS, frame-time percentiles, touch-to-frame latency, CPU/GPU use, and memory behavior remain unmeasured on representative Android hardware.
