import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ANDROID_BUILD_MODES = Object.freeze({
  debug: Object.freeze({ gradleTask: 'assembleDebug', admobTesting: 'true' }),
  release: Object.freeze({ gradleTask: 'assembleRelease', admobTesting: 'false' }),
  bundle: Object.freeze({ gradleTask: 'bundleRelease', admobTesting: 'false' }),
});

export function getAndroidBuildMode(value) {
  const mode = ANDROID_BUILD_MODES[value];
  if (!mode) {
    throw new Error(`Unknown Android build mode "${value}". Use debug, release, or bundle.`);
  }
  return mode;
}

export function getGradleInvocation(modeName, platform = process.platform, commandProcessor = process.env.ComSpec || 'cmd.exe') {
  const mode = getAndroidBuildMode(modeName);
  if (platform === 'win32') {
    return {
      executable: commandProcessor,
      args: ['/d', '/c', 'call', 'gradlew.bat', mode.gradleTask, '--console=plain'],
    };
  }
  return { executable: './gradlew', args: [mode.gradleTask, '--console=plain'] };
}

function run(executable, args, { cwd, env, shell = false }) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(executable, args, { cwd, env, shell, stdio: 'inherit' });
    child.once('error', rejectRun);
    child.once('close', (code, signal) => {
      if (code === 0) resolveRun();
      else rejectRun(new Error(`${executable} exited with ${signal ? `signal ${signal}` : `code ${code}`}.`));
    });
  });
}

export async function buildAndroid(modeName) {
  const mode = getAndroidBuildMode(modeName);
  const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const androidRoot = resolve(projectRoot, 'android');
  const gradleUserHome = process.env.GRADLE_USER_HOME?.trim()
    || resolve(projectRoot, '../.gradle-apk-home');
  const env = {
    ...process.env,
    GRADLE_USER_HOME: gradleUserHome,
    VITE_ADMOB_TESTING: mode.admobTesting,
  };
  const localModules = resolve(projectRoot, 'node_modules');
  const workspaceModules = resolve(projectRoot, '../node_modules');
  const modules = existsSync(resolve(localModules, 'vite/bin/vite.js')) ? localModules : workspaceModules;
  const viteCli = resolve(modules, 'vite/bin/vite.js');
  const capacitorCli = resolve(modules, '@capacitor/cli/bin/capacitor');
  const gradleInvocation = getGradleInvocation(modeName);

  await run(gradleInvocation.executable, gradleInvocation.args.map((arg) =>
    arg === mode.gradleTask ? ':app:generateArrowsNativeLegalNotices' : arg), {
    cwd: androidRoot,
    env,
  });
  await run(process.execPath, [viteCli, 'build', '--configLoader', 'native'], {
    cwd: projectRoot,
    env,
  });
  await run(process.execPath, [capacitorCli, 'sync', 'android'], {
    cwd: projectRoot,
    env,
  });
  await run(gradleInvocation.executable, gradleInvocation.args, {
    cwd: androidRoot,
    env,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const modeName = process.argv[2];
  try {
    await buildAndroid(modeName);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Android build failed.');
    process.exitCode = 1;
  }
}
