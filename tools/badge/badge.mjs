// "Built with Morphical" attribution badge: one source for every shape, size, color theme and stack (docs/brand.md).
// Pure ESM without Node imports, so the website can import it and build snippets in the browser; the CLI
// (`morphical badge`) and tools/badge/build.mjs use the same functions.

import { MARK } from './mark.mjs';

export const URL = 'https://morphical.io/?ref=badge';
export const HOSTED = 'https://morphical.io/badge';
export const LABEL = 'Built with Morphical';

export const SHAPES = {
  mark: { description: 'The butterfly mark alone (icon size)', text: null },
  compact: { description: 'Mark and the word Morphical', text: [['Morphical', 600]] },
  full: { description: 'Mark and "Built with Morphical"', text: [['Built with ', 400], ['Morphical', 600]] },
};

export const SIZES = {
  sm: { height: 20, description: 'README and dense footers (same height as shields.io badges)' },
  md: { height: 28, description: 'Footers' },
  lg: { height: 40, description: 'About pages and credits screens' },
};

// The butterfly in each platform's color, as on morphical.io (Platforms): a color or gradient stops [offset, color]
// running from the top left to the bottom right. Used by the platform theme.
export const PLATFORMS = {
  react: { label: 'React blue', color: '#61DAFB' },
  'react-native': { label: 'React blue fading to Android green', color: [[0.25, '#61DAFB'], [0.85, '#3DDC84']] },
  angular: { label: 'Angular red', color: '#DD0031' },
  vue: { label: 'Vue green', color: '#42B883' },
  svelte: { label: 'Svelte orange', color: '#FF3E00' },
  swiftui: { label: 'Swift orange', color: '#F05138' },
  compose: { label: 'Android green', color: '#3DDC84' },
  figma: { label: 'Figma colors', color: [[0.1, '#F24E1E'], [0.3, '#FF7262'], [0.5, '#A259FF'], [0.7, '#1ABCFE'], [0.9, '#0ACF83']] },
};

// fg = text, mark = butterfly, bg/border = the pill. null = not drawn. Colors follow morphical.io (ink and paper).
export const THEMES = {
  light: { description: 'Ink on white, the black butterfly of the logo', colors: { fg: '#111111', mark: '#111111', bg: '#FFFFFF', border: '#D9D7D1' } },
  dark: { description: 'Paper on ink, the white butterfly', colors: { fg: '#EFEDE7', mark: '#EFEDE7', bg: '#121211', border: '#2C2C29' } },
  platform: { description: "Paper on ink, the butterfly in the platform's color (--platform)", colors: { fg: '#F6F5F2', mark: null, bg: '#111111', border: '#2E2E2B' } },
  mono: { description: 'One color (currentColor): follows the link color around it, no background', colors: { fg: 'currentColor', mark: 'currentColor', bg: null, border: 'currentColor' } },
  tokens: {
    description: "The project's own Morphical tokens (CSS custom properties on the web, parameters on native), light theme as the fallback",
    colors: { fg: '#111111', mark: '#111111', bg: '#FFFFFF', border: '#D9D7D1' },
    vars: {
      fg: '--mf-color-fg-default',
      mark: '--mf-color-fg-default',
      bg: '--mf-color-bg-default',
      border: '--mf-color-border-default',
    },
  },
};

// platform = the default --platform of the platform theme for that stack.
export const STACKS = {
  html: { description: 'Inline SVG in a link: any web page or template, no external request', themes: Object.keys(THEMES), platform: 'react' },
  markdown: { description: 'README image hosted on morphical.io', themes: ['light', 'dark', 'platform'], platform: 'react' },
  react: { description: 'React component (also Next.js, Remix, Vite)', themes: Object.keys(THEMES), platform: 'react' },
  angular: { description: 'Angular standalone component', themes: Object.keys(THEMES), platform: 'angular' },
  'react-native': { description: 'React Native component (react-native-svg)', themes: Object.keys(THEMES), platform: 'react-native' },
  swiftui: { description: 'SwiftUI view for an About or credits screen', themes: Object.keys(THEMES), platform: 'swiftui' },
  compose: { description: 'Jetpack Compose composable for an About or credits screen', themes: Object.keys(THEMES), platform: 'compose' },
};

/** Variant name, also the file name of the hosted SVG: <shape>-<size>-<theme>, the platform theme by its platform. */
export const variantId = ({ shape, size, theme, platform }) => `${shape}-${size}-${theme === 'platform' ? platform : theme}`;

/** The colors of one variant: the theme's, with the platform's mark (a color or gradient stops) for the platform theme. */
export function colorsOf({ theme, platform }) {
  const t = THEMES[theme];
  return theme === 'platform' ? { ...t.colors, mark: PLATFORMS[platform].color } : t.colors;
}

function check({ shape = 'full', size = 'md', theme = 'light', stack = 'html', platform } = {}) {
  if (!SHAPES[shape]) throw new Error(`Unknown shape "${shape}" (${Object.keys(SHAPES).join(', ')})`);
  if (!SIZES[size]) throw new Error(`Unknown size "${size}" (${Object.keys(SIZES).join(', ')})`);
  if (!THEMES[theme]) throw new Error(`Unknown theme "${theme}" (${Object.keys(THEMES).join(', ')})`);
  if (!STACKS[stack]) throw new Error(`Unknown stack "${stack}" (${Object.keys(STACKS).join(', ')})`);
  if (!STACKS[stack].themes.includes(theme)) throw new Error(`Stack "${stack}" offers the themes ${STACKS[stack].themes.join(', ')}`);
  if (theme !== 'platform') return { shape, size, theme, stack };
  platform ??= STACKS[stack].platform;
  if (!PLATFORMS[platform]) throw new Error(`Unknown platform "${platform}" (${Object.keys(PLATFORMS).join(', ')})`);
  return { shape, size, theme, stack, platform };
}

// ---- Geometry (px on the web, pt on iOS, dp on Android) ----

const r1 = (n) => Math.round(n * 10) / 10;
const FONT = "system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

// Rough advance widths of a system sans serif in em; textLength pins the SVG text to this width, so a font with
// other metrics only changes the letter spacing slightly.
function textWidth(runs, fontSize) {
  let em = 0;
  for (const [text, weight] of runs) {
    for (const ch of text) {
      let w = /[iljt.,' ]/.test(ch) ? 0.3 : /[frI]/.test(ch) ? 0.38 : /[mwMW]/.test(ch) ? 0.86 : /[A-Z]/.test(ch) ? 0.68 : 0.56;
      if (weight >= 600) w *= 1.04;
      em += w;
    }
  }
  return em * fontSize;
}

export function layout(shape, size) {
  const h = SIZES[size].height;
  const runs = SHAPES[shape].text;
  const markH = r1(h * 0.5);
  const markW = r1((markH * MARK.width) / MARK.height);
  const fontSize = r1(h * 0.55);
  const padX = runs ? r1(h * 0.4) : r1((h - markW) / 2 > h * 0.2 ? (h - markW) / 2 : h * 0.2);
  const gap = r1(h * 0.3);
  const textW = runs ? r1(textWidth(runs, fontSize)) : 0;
  const width = Math.ceil(padX * 2 + markW + (runs ? gap + textW : 0));
  return {
    width, height: h, radius: r1(h * 0.25), padX, gap, markW, markH, markX: padX, markY: r1((h - markH) / 2),
    fontSize, textX: r1(padX + markW + gap), textY: r1(h / 2 + fontSize * 0.35), textW, runs,
  };
}

// ---- One element tree for the web stacks ----

const el = (tag, attrs, children = []) => ({ tag, attrs, children });

// Color of one role as an SVG presentation attribute, or as a style declaration for the tokens theme
// (var() is reliable only in CSS, not in presentation attributes).
const GRADIENT_ID = (platform) => `mf-badge-${platform}`;

function paint(o, role, prop) {
  const t = THEMES[o.theme];
  const value = colorsOf(o)[role];
  if (value == null) return { attrs: { [prop]: 'none' } };
  if (Array.isArray(value)) return { attrs: { [prop]: `url(#${GRADIENT_ID(o.platform)})` } };
  if (t.vars) return { style: `${prop}:var(${t.vars[role]},${value})` };
  return { attrs: { [prop]: value } };
}

function painted(o, parts, attrs) {
  const out = { ...attrs };
  const styles = [];
  for (const [role, prop] of parts) {
    const p = paint(o, role, prop);
    Object.assign(out, p.attrs);
    if (p.style) styles.push(p.style);
  }
  if (styles.length) out.style = styles.join(';');
  return out;
}

export function svgTree(o, { standalone = false } = {}) {
  const { shape, size, theme } = o;
  const L = layout(shape, size);
  const colors = colorsOf(o);
  const children = [];
  if (standalone) children.push(el('title', {}, [LABEL]));
  if (Array.isArray(colors.mark)) {
    // Same id for the same platform: two badges on one page define identical gradients.
    children.push(el('defs', {}, [el('linearGradient', { id: GRADIENT_ID(o.platform), x1: 0, y1: 0, x2: 1, y2: 1 },
      colors.mark.map(([offset, color]) => el('stop', { offset, 'stop-color': color })))]));
  }
  const pill = { x: 0.5, y: 0.5, width: L.width - 1, height: L.height - 1, rx: L.radius };
  if (colors.bg != null || colors.border != null) {
    const attrs = painted(o, [['bg', 'fill'], ['border', 'stroke']], pill);
    if (theme === 'mono') attrs['stroke-opacity'] = '0.35';
    children.push(el('rect', attrs));
  }
  const scale = r1((L.markH / MARK.height) * 10000) / 10000;
  children.push(el('path', painted(o, [['mark', 'fill']], {
    transform: `translate(${L.markX} ${L.markY}) scale(${scale})`, d: MARK.d,
  })));
  if (L.runs) {
    const textAttrs = painted(o, [['fg', 'fill']], {
      x: L.textX, y: L.textY, 'font-family': FONT, 'font-size': L.fontSize, 'font-weight': L.runs[0][1],
      textLength: L.textW, lengthAdjust: 'spacingAndGlyphs',
    });
    const kids = L.runs.length === 1
      ? [L.runs[0][0]]
      : L.runs.map(([text, weight], i) => (i === 0 ? text : el('tspan', { 'font-weight': weight }, [text])));
    children.push(el('text', textAttrs, kids));
  }
  const root = { width: L.width, height: L.height, viewBox: `0 0 ${L.width} ${L.height}` };
  if (standalone) Object.assign(root, { xmlns: 'http://www.w3.org/2000/svg', role: 'img', 'aria-label': LABEL });
  else Object.assign(root, { 'aria-hidden': 'true', focusable: 'false' });
  return el('svg', root, children);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function toHtml(node, indent = '') {
  if (typeof node === 'string') return esc(node);
  const attrs = Object.entries(node.attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  if (!node.children.length) return `${indent}<${node.tag}${attrs}/>`;
  if (node.children.every((c) => typeof c === 'string' || c.tag === 'tspan')) {
    return `${indent}<${node.tag}${attrs}>${node.children.map((c) => toHtml(c)).join('')}</${node.tag}>`;
  }
  const inner = node.children.map((c) => toHtml(c, `${indent}  `)).join('\n');
  return `${indent}<${node.tag}${attrs}>\n${inner}\n${indent}</${node.tag}>`;
}

const camel = (k) => (k.startsWith('aria-') || k.startsWith('data-') ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()));

function jsxValue(k, v) {
  if (k === 'style') {
    const obj = Object.fromEntries(v.split(';').map((d) => {
      const i = d.indexOf(':');
      return [camel(d.slice(0, i)), d.slice(i + 1)];
    }));
    return `{${JSON.stringify(obj).replace(/"([a-zA-Z]+)":/g, '$1: ').replace(/,(?=[a-zA-Z]+: )/g, ', ')}}`;
  }
  if (typeof v === 'number') return `{${v}}`;
  return JSON.stringify(v);
}

function toJsx(node, indent = '', names = {}) {
  if (typeof node === 'string') return /[{}<>]/.test(node) || /^\s|\s$/.test(node) ? `{${JSON.stringify(node)}}` : node;
  const tag = names[node.tag] ?? node.tag;
  const attrs = Object.entries(node.attrs)
    .filter(([k]) => !(names.drop ?? []).includes(k))
    .map(([k, v]) => ` ${(names.attr ?? camel)(k)}=${jsxValue(k, v)}`).join('');
  if (!node.children.length) return `${indent}<${tag}${attrs} />`;
  if (node.children.every((c) => typeof c === 'string' || c.tag === 'tspan')) {
    return `${indent}<${tag}${attrs}>${node.children.map((c) => toJsx(c, '', names)).join('')}</${tag}>`;
  }
  const inner = node.children.map((c) => toJsx(c, `${indent}  `, names)).join('\n');
  return `${indent}<${tag}${attrs}>\n${inner}\n${indent}</${tag}>`;
}

const header = (o, comment) => `${comment} ${LABEL} badge (${variantId(o)}): https://morphical.io/badge. Use it unchanged (NOTICE).`;

// ---- Native colors ----

function hexParts(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

// Parameters of the native components: the theme's colors as defaults (mono = one color for everything). A gradient
// mark (platform theme) is fixed artwork, not a parameter.
function nativeColors(o) {
  if (o.theme === 'mono') return { mono: true, fg: '#111111' };
  const c = colorsOf(o);
  return Array.isArray(c.mark) ? { ...c, gradient: c.mark, mark: null } : c;
}

// ---- Snippets per stack ----

function htmlSnippet(o) {
  const svg = toHtml(svgTree(o), '  ');
  return `<!-- ${header(o, '').trim()} -->\n<a href="${URL}" aria-label="${LABEL}" title="${LABEL}">\n${svg}\n</a>\n`;
}

function markdownSnippet(o) {
  return `[![${LABEL}](${HOSTED}/${variantId(o)}.svg)](${URL})\n`;
}

function reactSnippet(o) {
  const svg = toJsx(svgTree(o), '      ');
  return `${header(o, '//')}
export function BuiltWithMorphical() {
  return (
    <a href="${URL}" aria-label="${LABEL}" title="${LABEL}">
${svg}
    </a>
  );
}
`;
}

function angularSnippet(o) {
  const svg = toHtml(svgTree(o), '      ');
  return `${header(o, '//')}
import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-built-with-morphical',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    <a href="${URL}" aria-label="${LABEL}" title="${LABEL}">
${svg}
    </a>
  \`,
})
export class BuiltWithMorphical {}
`;
}

function reactNativeSnippet(o) {
  const L = layout(o.shape, o.size);
  const c = nativeColors(o);
  const props = c.mono
    ? [['color', c.fg]]
    : [['color', c.fg], ['markColor', c.mark], ['backgroundColor', c.bg], ['borderColor', c.border]].filter(([, v]) => v != null);
  const v = (role) => (c.mono ? 'color' : role);
  const markFill = c.gradient ? '"url(#mfMark)"' : `{${v('markColor')}}`;
  const defs = c.gradient
    ? `\n        <Defs>\n          <LinearGradient id="mfMark" x1="0" y1="0" x2="1" y2="1">\n${c.gradient.map(([offset, color]) => `            <Stop offset="${offset}" stopColor="${color}" />`).join('\n')}\n          </LinearGradient>\n        </Defs>`
    : '';
  const scale = r1((L.markH / MARK.height) * 10000) / 10000;
  const pill = c.mono
    ? `\n        <Rect x={0.5} y={0.5} width={${L.width - 1}} height={${L.height - 1}} rx={${L.radius}} fill="none" stroke={color} strokeOpacity={0.35} />`
    : c.bg != null || c.border != null
      ? `\n        <Rect x={0.5} y={0.5} width={${L.width - 1}} height={${L.height - 1}} rx={${L.radius}} fill={${c.bg != null ? 'backgroundColor' : '"none"'}}${c.border != null ? ' stroke={borderColor}' : ''} />`
      : '';
  const text = L.runs
    ? `\n        <SvgText x={${L.textX}} y={${L.textY}} fontSize={${L.fontSize}} fontWeight="${L.runs[0][1]}" fill={${v('color')}} textLength={${L.textW}} lengthAdjust="spacingAndGlyphs">${
      L.runs.length === 1 ? L.runs[0][0] : `${JSON.stringify(L.runs[0][0]).replace(/^"(.*)"$/, '{"$1"}')}<TSpan fontWeight="${L.runs[1][1]}">${L.runs[1][0]}</TSpan>`
    }</SvgText>`
    : '';
  const tokensNote = o.theme === 'tokens' ? '\n// tokens: pass your own token values to the props; the defaults are the light theme.' : '';
  return `${header(o, '//')}${tokensNote}
import { Linking, Pressable } from 'react-native';
import Svg, { ${c.gradient ? 'Defs, LinearGradient, ' : ''}Path, Rect, ${c.gradient ? 'Stop, ' : ''}Text as SvgText${L.runs?.length > 1 ? ', TSpan' : ''} } from 'react-native-svg';

const MARK = ${JSON.stringify(MARK.d)};

type Props = { ${props.map(([k]) => `${k}?: string`).join('; ')} };

export function BuiltWithMorphical({ ${props.map(([k, val]) => `${k} = '${val}'`).join(', ')} }: Props) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="${LABEL}"
      onPress={() => Linking.openURL('${URL}')}
      hitSlop={${Math.max(0, Math.ceil((44 - L.height) / 2))}}
    >
      <Svg width={${L.width}} height={${L.height}} viewBox="0 0 ${L.width} ${L.height}">${defs}${pill}
        <Path transform="translate(${L.markX} ${L.markY}) scale(${scale})" d={MARK} fill=${markFill} />${text}
      </Svg>
    </Pressable>
  );
}
`;
}

const swiftColor = (hex) => {
  const [r, g, b] = hexParts(hex).map((n) => Math.round((n / 255) * 1000) / 1000);
  return `Color(red: ${r}, green: ${g}, blue: ${b})`;
};
const kotlinColor = (hex) => `Color(0xFF${hex.slice(1).toUpperCase()})`;

function chunked(points, perLine, indent) {
  const lines = [];
  for (let i = 0; i < points.length; i += perLine) lines.push(indent + points.slice(i, i + perLine).join(', ') + ',');
  return lines.join('\n');
}

function swiftuiSnippet(o) {
  const L = layout(o.shape, o.size);
  const c = nativeColors(o);
  const params = c.mono
    ? [['color', 'Color.primary']]
    : [['foreground', swiftColor(c.fg)], ...(c.mark ? [['mark', swiftColor(c.mark)]] : []), ...(c.bg ? [['background', swiftColor(c.bg)]] : []), ...(c.border ? [['border', swiftColor(c.border)]] : [])];
  const v = (role) => (c.mono ? 'color' : role);
  const markFill = c.gradient
    ? `LinearGradient(\n                        stops: [${c.gradient.map(([offset, color]) => `.init(color: ${swiftColor(color)}, location: ${offset})`).join(', ')}],\n                        startPoint: .topLeading, endPoint: .bottomTrailing\n                    )`
    : v('mark');
  const text = !L.runs ? '' : L.runs.length === 1
    ? `\n                Text("${L.runs[0][0]}").fontWeight(.semibold)`
    : `\n                Text("${L.runs[0][0]}\\(Text("${L.runs[1][0]}").fontWeight(.semibold))")`;
  const textMods = L.runs ? `\n                    .font(.system(size: ${L.fontSize}))\n                    .foregroundStyle(${v('foreground')})\n                    .lineLimit(1)` : '';
  const bg = c.mono
    ? `\n            .overlay(RoundedRectangle(cornerRadius: ${L.radius}).strokeBorder(color.opacity(0.35), lineWidth: 1))`
    : `${c.bg ? `\n            .background(background, in: RoundedRectangle(cornerRadius: ${L.radius}))` : ''}${c.border ? `\n            .overlay(RoundedRectangle(cornerRadius: ${L.radius}).strokeBorder(border, lineWidth: 1))` : ''}`;
  const tokensNote = o.theme === 'tokens' ? '\n// tokens: pass your own token colors; the defaults are the light theme.' : '';
  return `${header(o, '//')}${tokensNote}
import SwiftUI

struct BuiltWithMorphical: View {
${params.map(([k, val]) => `    var ${k}: Color = ${val}`).join('\n')}

    var body: some View {
        Link(destination: URL(string: "${URL}")!) {
            HStack(spacing: ${L.gap}) {
                MorphicalMark()
                    .fill(${markFill})
                    .frame(width: ${L.markW}, height: ${L.markH})${text}${textMods}
            }
            .padding(.horizontal, ${L.padX})
            .frame(height: ${L.height})${bg}
        }
        .accessibilityLabel("${LABEL}")
    }
}

/// The Morphical butterfly: one outline of cubic curves in a ${MARK.width}×${MARK.height} box.
struct MorphicalMark: Shape {
    private static let points: [CGFloat] = [
${chunked(MARK.points, 24, '        ')}
    ]

    func path(in rect: CGRect) -> Path {
        let v = Self.points
        let sx = rect.width / ${MARK.width}, sy = rect.height / ${MARK.height}
        func point(_ i: Int) -> CGPoint { CGPoint(x: rect.minX + v[i] * sx, y: rect.minY + v[i + 1] * sy) }
        var path = Path()
        path.move(to: point(0))
        var i = 2
        while i + 5 < v.count {
            path.addCurve(to: point(i + 4), control1: point(i), control2: point(i + 2))
            i += 6
        }
        path.closeSubpath()
        return path
    }
}
`;
}

function composeSnippet(o) {
  const L = layout(o.shape, o.size);
  const c = nativeColors(o);
  const params = c.mono
    ? [['color', kotlinColor(c.fg)]]
    : [['foreground', kotlinColor(c.fg)], ...(c.mark ? [['mark', kotlinColor(c.mark)]] : []), ...(c.bg ? [['background', kotlinColor(c.bg)]] : []), ...(c.border ? [['border', kotlinColor(c.border)]] : [])];
  const v = (role) => (c.mono ? 'color' : role);
  const markFill = c.gradient
    ? `Brush.linearGradient(${c.gradient.map(([offset, color]) => `${offset}f to ${kotlinColor(color)}`).join(', ')}, start = Offset.Zero, end = Offset(size.width, size.height))`
    : v('mark');
  const shape = `RoundedCornerShape(${L.radius}.dp)`;
  const mods = [
    `.height(${L.height}.dp)`,
    ...(c.mono ? [`.border(1.dp, color.copy(alpha = 0.35f), ${shape})`] : [
      ...(c.bg ? [`.background(background, ${shape})`] : []),
      ...(c.border ? [`.border(1.dp, border, ${shape})`] : []),
    ]),
    `.clip(${shape})`,
    `.clickable { uriHandler.openUri("${URL}") }`,
    `.semantics(mergeDescendants = true) { contentDescription = "${LABEL}" }`,
    `.padding(horizontal = ${L.padX}.dp)`,
  ];
  const text = !L.runs ? '' : `
        BasicText(
            text = buildAnnotatedString {
${L.runs.map(([t, w]) => (w >= 600 ? `                withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append(${JSON.stringify(t)}) }` : `                append(${JSON.stringify(t)})`)).join('\n')}
            },
            style = TextStyle(color = ${v('foreground')}, fontSize = ${L.fontSize}.sp),
            maxLines = 1,
        )`;
  const tokensNote = o.theme === 'tokens' ? '\n// tokens: pass your own token colors; the defaults are the light theme.' : '';
  return `${header(o, '//')}${tokensNote}
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
${c.gradient ? 'import androidx.compose.ui.geometry.Offset\n' : ''}import androidx.compose.ui.geometry.Size
${c.gradient ? 'import androidx.compose.ui.graphics.Brush\n' : ''}import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun BuiltWithMorphical(
    modifier: Modifier = Modifier,
${params.map(([k, val]) => `    ${k}: Color = ${val},`).join('\n')}
) {
    val uriHandler = LocalUriHandler.current
    Row(
        modifier = modifier
${mods.map((m) => `            ${m}`).join('\n')},
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(${L.gap}.dp),
    ) {
        Canvas(Modifier.size(${L.markW}.dp, ${L.markH}.dp)) { drawPath(morphicalMarkPath(size), ${markFill}) }${text}
    }
}

/** The Morphical butterfly: one outline of cubic curves in a ${MARK.width}×${MARK.height} box. */
private val MorphicalMarkPoints = intArrayOf(
${chunked(MARK.points, 24, '    ')}
)

private fun morphicalMarkPath(size: Size): Path {
    val v = MorphicalMarkPoints
    val sx = size.width / ${MARK.width}f
    val sy = size.height / ${MARK.height}f
    return Path().apply {
        moveTo(v[0] * sx, v[1] * sy)
        var i = 2
        while (i + 5 < v.size) {
            cubicTo(v[i] * sx, v[i + 1] * sy, v[i + 2] * sx, v[i + 3] * sy, v[i + 4] * sx, v[i + 5] * sy)
            i += 6
        }
        close()
    }
}
`;
}

const RENDER = {
  html: htmlSnippet,
  markdown: markdownSnippet,
  react: reactSnippet,
  angular: angularSnippet,
  'react-native': reactNativeSnippet,
  swiftui: swiftuiSnippet,
  compose: composeSnippet,
};

/** The snippet for one stack and variant, ready to paste. */
export function snippet(options) {
  const o = check(options);
  return RENDER[o.stack](o);
}

/** A standalone SVG file (for hosting, downloads and README images). */
export function svgFile(options) {
  const o = check({ ...options, stack: 'html' });
  return `${toHtml(svgTree(o, { standalone: true }))}\n`;
}

// ---- Contrast (WCAG 2.x), for the themes with fixed colors ----

function luminance(hex) {
  const [r, g, b] = hexParts(hex).map((n) => {
    const s = n / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Text ≥ 4.5:1 and the mark ≥ 3:1 (every gradient stop) against the background, for every theme and platform with a background. */
export function contrastReport() {
  const rows = [];
  const variants = Object.keys(THEMES).flatMap((theme) => (theme === 'platform'
    ? Object.keys(PLATFORMS).map((platform) => ({ theme, platform }))
    : [{ theme }]));
  for (const o of variants) {
    const c = colorsOf(o);
    if (!c.bg) continue;
    const text = contrast(c.fg, c.bg);
    const marks = Array.isArray(c.mark) ? c.mark.map(([, color]) => color) : [c.mark];
    const mark = Math.min(...marks.map((m) => contrast(m, c.bg)));
    const name = o.platform ? `platform ${o.platform}` : o.theme;
    rows.push({ theme: name, text: Math.round(text * 100) / 100, mark: Math.round(mark * 100) / 100, ok: text >= 4.5 && mark >= 3 });
  }
  return rows;
}
