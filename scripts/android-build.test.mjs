import assert from 'node:assert/strict';
import test from 'node:test';
import { ANDROID_BUILD_MODES, getAndroidBuildMode, getGradleInvocation } from './android-build.mjs';

test('Android debug builds always use Google sample test ads', () => {
  assert.deepEqual(getAndroidBuildMode('debug'), {
    gradleTask: 'assembleDebug',
    admobTesting: 'true',
  });
});

test('Android release APK and bundle builds always select production ad units', () => {
  assert.deepEqual(getAndroidBuildMode('release'), {
    gradleTask: 'assembleRelease',
    admobTesting: 'false',
  });
  assert.deepEqual(getAndroidBuildMode('bundle'), {
    gradleTask: 'bundleRelease',
    admobTesting: 'false',
  });
});

test('Android build mode is restricted to the supported tasks', () => {
  assert.deepEqual(Object.keys(ANDROID_BUILD_MODES).sort(), ['bundle', 'debug', 'release']);
  assert.throws(() => getAndroidBuildMode('unsigned'), /Unknown Android build mode/);
});

test('Windows Gradle wrapper runs through cmd without shell interpolation', () => {
  assert.deepEqual(getGradleInvocation('debug', 'win32', 'cmd.exe'), {
    executable: 'cmd.exe',
    args: ['/d', '/c', 'call', 'gradlew.bat', 'assembleDebug', '--console=plain'],
  });
});
