#!/usr/bin/env node
// SwiftUI conformance tests: generation with --strict, then XCUITest on the iOS simulator (newest runtime, first iPhone).
// Usage: npm run test:swift [-- -only-testing:UITests/ACT01ButtonTests]
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from './generate/lib.mjs';

const gen = spawnSync('node', [path.join(ROOT, 'tools/generate/index.mjs'), '--strict'], { stdio: 'inherit' });
if (gen.status) process.exit(gen.status);

const { devices } = JSON.parse(execFileSync('xcrun', ['simctl', 'list', 'devices', 'available', '-j'], { encoding: 'utf8' }));
const version = (r) => (r.match(/iOS-(\d+)-(\d+)/) ?? []).slice(1).map(Number);
const runtimes = Object.keys(devices).filter((r) => r.includes('iOS')).sort((a, b) => {
  const [x, y] = [version(a), version(b)];
  return y[0] - x[0] || y[1] - x[1];
});
const device = runtimes.flatMap((r) => devices[r]).find((d) => d.name.startsWith('iPhone'));
if (!device) {
  console.error('✗ No iPhone simulator available (xcrun simctl list devices available).');
  process.exit(1);
}
console.log(`simulator   ${device.name} (${device.udid})`);

const args = [
  'test',
  '-project', path.join(ROOT, 'packages/swiftui/Conformance/Conformance.xcodeproj'),
  '-scheme', 'Conformance',
  '-destination', `platform=iOS Simulator,id=${device.udid}`,
  '-derivedDataPath', path.join(ROOT, 'build/swiftui'),
  '-resultBundlePath', path.join(ROOT, 'build/swiftui/results', `${Date.now()}.xcresult`),
  ...process.argv.slice(2),
];
const r = spawnSync('xcodebuild', args, { encoding: 'utf8', maxBuffer: 1 << 28 });
const out = (r.stdout ?? '') + (r.stderr ?? '');
// Summary: build errors, test results and skipped scenarios.
for (const line of out.split('\n')) {
  if (/error:|Test Case .*(passed|failed|skipped)|\*\* TEST|Executed \d+ test/.test(line)) console.log(line.replace(/^.*?Test Case/, 'Test Case'));
}
process.exit(r.status ?? 1);
