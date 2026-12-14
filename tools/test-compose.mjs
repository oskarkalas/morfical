#!/usr/bin/env node
// Compose (Android) conformance tests on the JVM through Robolectric: generation with --strict, then Gradle.
// Usage: npm run test:compose [-- --tests '*ACT01*']
// Requires JDK 17+ (JAVA_HOME, otherwise Homebrew openjdk@17) and the Android SDK (ANDROID_HOME, otherwise Homebrew android-commandlinetools).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const gen = spawnSync('node', ['tools/generate/index.mjs', '--strict'], { cwd: ROOT, stdio: 'inherit' });
if (gen.status) process.exit(gen.status);

const first = (...c) => c.find((p) => p && fs.existsSync(p));
const env = { ...process.env };
env.JAVA_HOME = first(process.env.JAVA_HOME17, '/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home', process.env.JAVA_HOME);
env.ANDROID_HOME = first(process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, '/opt/homebrew/share/android-commandlinetools', path.join(process.env.HOME ?? '', 'Library/Android/sdk'));
if (!env.JAVA_HOME || !env.ANDROID_HOME) {
  console.error('✗ JDK 17+ or the Android SDK is missing (see docs/targets/compose.md).');
  process.exit(1);
}
const dir = path.join(ROOT, 'packages/compose');
const gradlew = path.join(dir, 'gradlew');
const cmd = fs.existsSync(gradlew) ? gradlew : 'gradle';
const r = spawnSync(cmd, ['-p', dir, ':morphical:testDebugUnitTest', '--console=plain', ...process.argv.slice(2)], { cwd: ROOT, env, stdio: 'inherit' });
process.exit(r.status ?? 1);
