// Render an HTML file to a PNG with headless Chrome. No dependencies.
//
//   node scripts/shot.mjs <input.html | url> <out.png> [width] [height]
//
// `npm run og` uses it to rebuild site/og.png from scripts/og.html. It is
// also how the page gets screenshotted at phone and desktop widths for review.
// Set CHROME_PATH if Chrome is not in a standard location.

import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [input, out, width = "1200", height = "630"] = process.argv.slice(2);
if (!input || !out) {
  console.error("usage: node scripts/shot.mjs <input.html | url> <out.png> [width] [height]");
  process.exit(1);
}

const candidates = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];
const chrome = candidates.find((path) => path && existsSync(path));
if (!chrome) {
  console.error("Chrome not found. Set CHROME_PATH to the Chrome or Chromium executable.");
  process.exit(1);
}

const target = /^https?:\/\//.test(input) ? input : pathToFileURL(resolve(input)).href;
const output = resolve(out);

execFileSync(
  chrome,
  [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--allow-file-access-from-files",
    "--virtual-time-budget=3000",
    `--window-size=${width},${height}`,
    `--screenshot=${output}`,
    target,
  ],
  { stdio: "ignore" },
);

if (!existsSync(output) || statSync(output).size === 0) {
  console.error(`Chrome did not write ${output}`);
  process.exit(1);
}
console.log(`saved ${output} (${width}x${height})`);
