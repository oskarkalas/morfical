#!/usr/bin/env node
// Refreshes core/icons/lucide.json from lucide-react (dev dependency of packages/react): npm run icons:vendor.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './generate/lib.mjs';
process.env.MORPHICAL_ICONS_FROM_PACKAGE = '1';
const { ICONS, lucideNodes } = await import('./generate/icons.mjs');
const pkg = path.join(ROOT, 'node_modules/lucide-react');
const out = {
  about: 'Icon elements of the abstract icon set (FND-13), vendored from lucide-react so generators need no icon package at run time. Regenerate with npm run icons:vendor.',
  source: `lucide-react ${JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8')).version}`,
  license: fs.readFileSync(path.join(pkg, 'LICENSE'), 'utf8').trim(),
  icons: Object.fromEntries(Object.values(ICONS).map((f) => [f, lucideNodes(f)])),
};
fs.writeFileSync(path.join(ROOT, 'core/icons/lucide.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(`core/icons/lucide.json: ${Object.keys(out.icons).length} icons from ${out.source}`);
