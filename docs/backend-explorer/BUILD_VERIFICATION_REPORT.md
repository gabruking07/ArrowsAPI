# Build verification report

| Check | Result | Evidence/notes |
|---|---|---|
| npm run lint | PASS | TypeScript noEmit completed. |
| npm run build | PASS | Vite 8.4.0 transformed 1,753 modules. Entry bundle 542.19 kB minified, 151.60 kB gzip; Vite emitted >500 kB warning. |
| npm run build:server | PASS | tsc -p server/tsconfig.json completed after permission retry. |
| npm run contract:test | PASS | 21 operations, 7 contract artifacts. |
| Android assembleDebug | BLOCKED / not run | ANDROID_HOME points to a missing directory; APK build not supported in current local environment. |

Initial default-sandbox build attempts could not clear/write generated dist directories (EPERM). Retrying the requested frontend/backend builds with approved workspace build-output access succeeded. Generated outputs are build artifacts, not source edits.

Android was not attempted through Capacitor sync because the SDK is absent; sync would also rewrite generated Android integration files. Existing APK files, if any, are not evidence of this source state and were not refreshed.

~~~mermaid
flowchart TD
Lint[TypeScript noEmit] --> Pass[PASS]
Frontend[Vite production build] --> Pass
Server[Backend TypeScript build] --> Pass
Contract[Admin contract check] --> Pass
SDK{ANDROID_HOME exists?}
SDK -->|no| Android[APK build not run]
Frontend --> Warning[Large entry chunk warning]
~~~
