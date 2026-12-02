# Performance Optimizations

## Changes

- Added a Vite module worker for campaign and daily puzzle generation. Level starts, restarts, daily challenges, and campaign prewarming use the worker and place the returned deterministic level into the existing bounded cache.
- Kept a synchronous fallback for browsers where workers cannot be created or where worker generation fails. The fallback preserves the previous behavior and puzzle output.
- The initial splash state now creates level 1, a small puzzle, instead of generating the player's potentially large unlocked level before the app can render.
- Added a request sequence guard so an older asynchronous level load cannot replace a newer selection.
- Reused one module worker for campaign and daily generation while foregrounded; added a ready handshake, same-key request deduplication, worker startup/compute/round-trip timing, cache hit/miss counters, and hidden-page prewarm cleanup.
- Removed per-frame React state updates from the animated SVG overlay. One frame loop mutates existing SVG group, path, and circle attributes for flight, recoil, trails, blocker rings, and sparks; Phase 3 then replaced the flight/recoil path math with cached geometry and eased group transforms.
- Memoized the animated overlay, board, and footer. Unrelated app state can skip board work when board props are unchanged.
- Cached board bounds during zoom/pan gestures to avoid repeated layout reads on pointer movement; only promotes the pan layer during active gestures.
- Added opt-in development diagnostics. Open a development build with `?perf=1` to log ten-second samples for FPS/frame-time percentiles, target-rate gaps, long tasks, App/ArrowBoard render counts, arrow input-to-frame latency, animation duration, level-load time, worker timings, cache rate, and stale-result discards.
- Deferred Challenge, Cosmetics, Coin Store, and Editor screens into one route-loaded `FeatureScreens` chunk.
- Added regression tests for occupancy/blocker checks, deterministic solution order, campaign/daily cache handoff, eased motion progress, and bounded blocked-arrow recoil.
- Removed the declared `motion` package after confirming the app does not import it.

## Backend merge fix

`mergeProgressSnapshot` used `>=` when comparing client timestamps, so an incoming offline snapshot with the exact same millisecond timestamp as the stored snapshot overwrote the stored hint balance and settings. It now requires a strictly newer timestamp. The failing test fixture used equal timestamps and expected the stored value to win; the test now explicitly covers that tie case. Progress aggregation, server wallet behavior, purchases, and entitlements are unchanged.

## Compatibility

The puzzle-generation algorithm, seeds, level dimensions, solution order, progress schema, puzzle rules, and API contracts are unchanged. No Canvas renderer, unsupported WebView flag, visual design, or monetization flow was introduced. The worker remains responsible only for generating levels; the main thread owns gameplay state. Existing synchronous fallback remains for worker creation or execution failure.

## Remaining work

The animated SVG has not been profiled on a device. Arrow path geometry is now reused during flight and recoil; transforms, opacity, and particle coordinates are still updated each active frame. The Vite main chunk remains above its 500 kB warning threshold. Profile, settings, statistics, achievements, splash, home, and levels remain in the shared `SubScreens.tsx` module. Stale in-flight worker generation cannot be interrupted because the generator is synchronous inside the worker; its result is rejected by the app sequence guard and counted in development diagnostics. Do not migrate to Canvas or change Android graphics configuration until representative hardware traces and visual regression checks support the change. Release shrinking/minification remains unchanged because Android builds are blocked by missing SDK/Gradle artifacts.

## Gameplay animation polish

- Escaping arrows retain their cached shaft and arrowhead SVG paths and move as a rigid group along the arrow's facing direction. This prevents path slicing from changing their shape and removes per-frame rounded-path construction.
- Both successful travel and blocked recoil use bounded, timestamp-based easing curves. Recoil remains independent per arrow, and cleanup is keyed to the recoil instance so a quick repeat tap does not cancel its replacement.
- The existing SVG RAF loop updates animated nodes directly, obeys the selected frame cap, cancels while the document is hidden, and avoids per-frame React updates. Static geometry and trail samples are computed once per animation. The level-complete confetti loop also updates its existing SVG nodes directly.
- Particle paths retain their existing colors/counts and add a small gravity arc. Level completion begins 320 ms after the final move; its content enters with the existing screen fade/raise motion. Touch feedback is immediate, hint/tutorial loops respond to changes in reduced-motion settings, and zoom/pan uses a tuned 180 ms settle.
- Reduced-motion mode retains short arrow movement and collision feedback but omits trails, sparks, board shake, and continuous hint/tutorial motion. Screen transitions follow the existing CSS reduced-motion rule.
- The current game has no gameplay undo action; editor undo is separate. No new gameplay control or rule was added. The visual reverse-flight behavior therefore remains inapplicable until a gameplay undo action exists.
- No Android device profile was available. These source changes improve SVG work and motion behavior, but they do not establish measured 60/90/120 Hz performance. Canvas remains unevaluated pending representative traces.
