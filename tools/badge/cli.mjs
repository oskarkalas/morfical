#!/usr/bin/env node
// `morphical badge`: prints the "Built with Morphical" snippet for one stack and variant (docs/brand.md).
//
//   morphical badge [--stack html|markdown|react|angular|react-native|swiftui|compose]
//                   [--shape full|compact|mark] [--size sm|md|lg] [--theme light|dark|platform|mono|tokens]
//                   [--platform react|react-native|angular|vue|svelte|swiftui|compose|figma] [--svg] [--list]

import { SHAPES, SIZES, THEMES, STACKS, PLATFORMS, snippet, svgFile } from './badge.mjs';

const argv = process.argv.slice(2).filter((a) => a !== 'badge');
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };

if (argv.includes('--list')) {
  const list = (title, o) => `${title}\n${Object.entries(o).map(([k, v]) => `  ${k.padEnd(13)}${v.description ?? v.label}`).join('\n')}`;
  console.log([list('Stacks (--stack)', STACKS), list('Shapes (--shape)', SHAPES), list('Sizes (--size)', SIZES), list('Themes (--theme)', THEMES), list('Platforms (--platform, for --theme platform)', PLATFORMS)].join('\n\n'));
  console.log('\nDefaults: --stack html --shape full --size md --theme tokens (markdown: light); --platform follows the stack (html, markdown: react)');
  process.exit(0);
}

const stack = opt('stack', 'html');
const options = {
  stack,
  shape: opt('shape', 'full'),
  size: opt('size', 'md'),
  theme: opt('theme', STACKS[stack]?.themes.includes('tokens') ? 'tokens' : 'light'),
  platform: opt('platform'),
};

try {
  process.stdout.write(argv.includes('--svg') ? svgFile(options) : snippet(options));
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
