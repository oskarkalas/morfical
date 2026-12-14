// Icons: abstract name (as in Icon for React and SwiftUI) → file in the lucide set. Shared by Figma and Compose.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

export const ICONS = {
  check: 'check', close: 'x', chevronDown: 'chevron-down', chevronUp: 'chevron-up', chevronLeft: 'chevron-left',
  chevronRight: 'chevron-right', externalLink: 'external-link', info: 'info', alertCircle: 'circle-exclamation-point',
  alertTriangle: 'triangle-exclamation-point', checkCircle: 'circle-check', minus: 'minus', plus: 'plus', search: 'search', eye: 'eye', eyeOff: 'eye-off',
};

// Icon elements: [[tag, attributes]], tags path, circle, line (viewBox 24×24, stroke 2, round caps). Read from the vendored
// core/icons/lucide.json (an installed Morphical has no lucide-react); npm run icons:vendor refreshes it from lucide-react.
const VENDORED = path.join(ROOT, 'core/icons/lucide.json');
let vendored;
export function lucideNodes(file) {
  if (!process.env.MORPHICAL_ICONS_FROM_PACKAGE && fs.existsSync(VENDORED)) {
    vendored ??= JSON.parse(fs.readFileSync(VENDORED, 'utf8')).icons;
    if (vendored[file]) return vendored[file];
    throw new Error(`Icon ${file} is not in core/icons/lucide.json (npm run icons:vendor).`);
  }
  return lucidePackageNodes(file);
}
function lucidePackageNodes(file) {
  const src = fs.readFileSync(path.join(ROOT, 'node_modules/lucide-react/dist/esm/icons', `${file}.mjs`), 'utf8');
  const m = src.match(/const __iconData = (\{[\s\S]*?\n\});/);
  if (!m) throw new Error(`Icon ${file} has no readable data in lucide-react.`);
  return Function(`return ${m[1]}`)().node;
}

export function lucideSvg(file) {
  const attrs = (a) => Object.entries(a).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lucideNodes(file).map(([t, a]) => `<${t} ${attrs(a)}/>`).join('')}</svg>`;
}

// Element as SVG path data (for platforms that only support paths: Compose ImageVector).
export function nodePath([tag, a]) {
  switch (tag) {
    case 'path': return a.d;
    case 'line': return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
    case 'circle': { const r = Number(a.r), cx = Number(a.cx), cy = Number(a.cy); return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`; }
    default: throw new Error(`Icon element ${tag} has no conversion to a path.`);
  }
}
