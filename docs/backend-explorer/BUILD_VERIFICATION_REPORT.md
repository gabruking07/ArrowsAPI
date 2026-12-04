# Build verification report

Snapshot: 2026-12-04.

| Check | Result | Evidence |
|---|---|---|
| Root TypeScript check | PASS | npm.cmd run lint, tsc --noEmit |
| Server TypeScript check | PASS | tsc --noEmit from server |
| Frontend build | PASS with warning | npm.cmd run build:client -- --outDir .codex-verify-client; 1,754 modules; main JS 563.15 kB minified and 156.93 kB gzip |
| Default frontend output | BLOCKED | Vite could not clear ignored dist/assets; EPERM |
| Backend TypeScript emit | PASS to alternate output | tsc -p server/tsconfig.json --outDir .codex-verify-server |
| Default backend output | BLOCKED | npm.cmd run build:server could not write server/dist; EPERM |
| Admin contract | PASS | 43 operations, 7 artifacts |
| Android assembleDebug | NOT RUN | SDK path absent; adb and sdkmanager unavailable |
| APK artifact | NOT GENERATED | No current APK was created |

The Java 17 installation and Gradle wrapper exist, but Android SDK/platform/build tools are missing. Do not distribute any pre-existing APK as the output of this source state. The temporary web and server outputs were verification artifacts.

~~~mermaid
flowchart TD
Lint[TypeScript checks pass] --> Web[Alternate frontend build passes]
Lint --> Server[Alternate backend emit passes]
Web --> Warn[Main chunk exceeds 500 kB]
Server --> Default[Default ignored dist output has EPERM]
Web --> Android{Android SDK present?}
Android -->|No| NoApk[No APK generated]
~~~
