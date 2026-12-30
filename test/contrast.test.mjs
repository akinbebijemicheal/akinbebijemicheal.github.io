// WCAG contrast for the colour tokens in site/css/styles.css, light and dark.
// Reads the real stylesheet so a token change that breaks contrast fails here.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../site/css/styles.css", import.meta.url), "utf8");

function tokens(block) {
  const out = {};
  for (const [, name, value] of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) out[name] = value;
  return out;
}

const light = tokens(css.match(/:root\s*{([\s\S]*?)}/)[1]);
const darkBlock = css.match(/@media \(prefers-color-scheme: dark\)\s*{\s*:root\s*{([\s\S]*?)}/)[1];
const dark = { ...light, ...tokens(darkBlock) };

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum ratio]
const PAIRS = [
  ["ink", "bg", 7],
  ["ink", "surface", 7],
  ["ink-2", "bg", 4.5],
  ["ink-2", "surface", 4.5],
  ["ink-2", "raised", 4.5],
  ["ink-3", "bg", 4.5],
  ["ink-3", "surface", 4.5],
  ["ink-3", "raised", 4.5],
  ["accent", "bg", 4.5],
  ["accent", "surface", 4.5],
  ["accent-ink", "accent", 4.5],
  // The console is dark in both themes.
  ["code-fg", "code-bg", 7],
  ["code-key", "code-bg", 4.5],
  ["code-str", "code-bg", 4.5],
  ["code-num", "code-bg", 4.5],
  ["code-dim", "code-bg", 4.5],
  ["code-fg", "code-bar", 7],
  ["code-str", "code-bar", 4.5],
  ["code-dim", "code-bar", 4.5],
];

test("contrast math matches known WCAG values", () => {
  assert.equal(contrast("#000000", "#ffffff").toFixed(2), "21.00");
  assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
});

for (const [scheme, palette] of [
  ["light", light],
  ["dark", dark],
]) {
  test(`${scheme} theme text meets WCAG AA`, () => {
    for (const [fg, bg, min] of PAIRS) {
      assert.ok(palette[fg] && palette[bg], `missing token --${fg} or --${bg} in ${scheme}`);
      const ratio = contrast(palette[fg], palette[bg]);
      assert.ok(ratio >= min, `${scheme}: --${fg} ${palette[fg]} on --${bg} ${palette[bg]} is ${ratio.toFixed(2)}, needs ${min}`);
    }
  });
}
