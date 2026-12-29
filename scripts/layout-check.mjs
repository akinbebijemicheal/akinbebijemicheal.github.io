// Real-browser layout check. Loads every role view at phone, tablet and
// desktop widths in Chrome and fails if anything breaks the layout:
//   - the page scrolls sideways (an element wider than the viewport)
//   - the role's CV button or the switcher is missing or off screen
//   - body text renders below 12px
// With --shots it also saves full-page screenshots to .shots/ for review.
//
//   npm run check:layout            (needs Chrome; set CHROME_PATH if unusual)
//   npm run check:layout -- --shots

import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import puppeteer from "puppeteer-core";
import { resolveFile } from "./serve.mjs";
import { ROLES } from "../site/js/roles.js";

const WIDTHS = [320, 390, 768, 1440];
const shots = process.argv.includes("--shots");

const chrome = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].find((path) => path && existsSync(path));
if (!chrome) {
  console.error("Chrome not found. Set CHROME_PATH.");
  process.exit(1);
}

const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".pdf": "application/pdf" };
const server = createServer((req, res) => {
  const file = resolveFile(req.url);
  if (!file) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
const failures = [];
if (shots) mkdirSync(".shots", { recursive: true });

try {
  for (const width of WIDTHS) {
    for (const role of ROLES) {
      const page = await browser.newPage();
      const mobile = width < 768;
      await page.setViewport({ width, height: 900, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
      await page.goto(`${base}/?role=${role}`, { waitUntil: "networkidle0" });
      await page.evaluate(() => document.fonts.ready);

      const report = await page.evaluate((role) => {
        const problems = [];
        const vw = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > vw + 1) {
          const wide = [...document.querySelectorAll("body *")]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.right > vw + 1 && getComputedStyle(el).position !== "fixed";
            })
            .slice(0, 5)
            .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} right=${Math.round(el.getBoundingClientRect().right)}`);
          problems.push(`scrolls sideways: scrollWidth ${document.documentElement.scrollWidth} > ${vw} (${wide.join(", ")})`);
        }
        const cv = [...document.querySelectorAll('[data-slot="cv"]')].filter((el) => el.offsetParent !== null);
        if (cv.length !== 1) problems.push(`${cv.length} CV buttons visible`);
        else {
          const r = cv[0].getBoundingClientRect();
          if (r.left < 0 || r.right > vw + 1) problems.push("CV button off screen");
        }
        const pressed = document.querySelector('[data-role-option][aria-pressed="true"]');
        if (!pressed || pressed.dataset.roleOption !== role) problems.push("switcher does not show the active role");
        if (document.querySelector(".lens").offsetParent === null) problems.push("switcher not visible");
        const small = [...document.querySelectorAll("main p, main li, main dd, main dt")]
          .filter((el) => el.offsetParent !== null && parseFloat(getComputedStyle(el).fontSize) < 12)
          .slice(0, 3)
          .map((el) => el.textContent.trim().slice(0, 40));
        if (small.length) problems.push(`text below 12px: ${small.join(" | ")}`);
        return problems;
      }, role);

      for (const problem of report) failures.push(`${width}px ${role}: ${problem}`);
      if (shots && (role === "backend" || width === 1440)) {
        await page.screenshot({ path: `.shots/${role}-${width}.png`, fullPage: true });
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error(`layout check failed (${failures.length}):\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(`layout check passed: ${ROLES.length} roles x ${WIDTHS.length} widths (${WIDTHS.join(", ")}px)`);
