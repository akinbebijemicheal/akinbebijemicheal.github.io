// Checks on the built page itself. Every role view is rendered by running the
// real applyRole() from site/js/main.js against the real index.html.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";
import { ROLES, DEFAULT_ROLE, matchesRole } from "../site/js/roles.js";

globalThis.__PORTFOLIO_TEST__ = true;
const { applyRole } = await import("../site/js/main.js");
const { resolveFile } = await import("../scripts/serve.mjs");

const SITE = fileURLToPath(new URL("../site/", import.meta.url));
const INDEX = readFileSync(join(SITE, "index.html"), "utf8");
const NOT_FOUND = readFileSync(join(SITE, "404.html"), "utf8");

const fresh = (html = INDEX) => parseHTML(html).document;
const all = (root, selector) => [...root.querySelectorAll(selector)];

// Visible = neither the element nor any ancestor carries `hidden`.
function visible(el) {
  for (let node = el; node && node.nodeType === 1; node = node.parentNode) {
    if (node.hasAttribute("hidden")) return false;
  }
  return true;
}

// The page as a visitor with JavaScript sees it in one role.
function render(role) {
  const doc = fresh();
  applyRole(doc, role);
  return doc;
}

const CV_FOR = {
  backend: "cv/Micheal_Akinbebije_Backend_Engineer.pdf",
  fullstack: "cv/Micheal_Akinbebije_Fullstack_Software_Engineer.pdf",
  frontend: "cv/Micheal_Akinbebije_Frontend_Engineer.pdf",
  data: "cv/Micheal_Akinbebije_Data_Scientist.pdf",
  delivery: "cv/Micheal_Akinbebije_Technical_Project_Manager.pdf",
};

test("without JavaScript the markup already shows exactly the backend view", () => {
  const doc = fresh();
  for (const el of all(doc, "[data-roles]")) {
    const shouldShow = matchesRole(el.getAttribute("data-roles"), DEFAULT_ROLE);
    assert.equal(!el.hasAttribute("hidden"), shouldShow, `wrong default visibility: ${el.outerHTML.slice(0, 120)}`);
  }
  assert.deepEqual(applyRole(doc, DEFAULT_ROLE), [], "applying the default role should change nothing");
});

test("JavaScript-only controls hide without JS and never shift the layout", () => {
  const doc = fresh();
  const jsOnly = all(doc, "[data-js-only]");
  assert.ok(jsOnly.length >= 2);
  // Hidden by CSS (html:not(.js)), not by the hidden attribute, so nothing pops in after load.
  for (const el of jsOnly) assert.ok(!el.hasAttribute("hidden"), el.outerHTML.slice(0, 80));
  const css = readFileSync(join(SITE, "css/styles.css"), "utf8");
  assert.match(css, /html:not\(\.js\) \[data-js-only\]\s*\{\s*display: none;/);
  // The .js class is set by an inline script in <head>, before the stylesheet applies.
  const head = doc.head.innerHTML;
  const inline = head.indexOf('document.documentElement.classList.add("js")');
  assert.ok(inline !== -1, "inline .js script missing from <head>");
  assert.ok(inline < head.indexOf("css/styles.css"), "the .js script must come before the stylesheet");
});

test("every data-roles value names a real role", () => {
  for (const el of all(fresh(), "[data-roles]")) {
    for (const role of el.getAttribute("data-roles").trim().split(/\s+/)) {
      assert.ok(role === "all" || ROLES.includes(role), `unknown role "${role}" in ${el.outerHTML.slice(0, 100)}`);
    }
  }
});

test("the switcher has one button per role, in order", () => {
  const buttons = all(fresh(), "[data-role-option]");
  assert.deepEqual(
    buttons.map((b) => b.getAttribute("data-role-option")),
    ROLES,
  );
  for (const button of buttons) {
    assert.equal(button.getAttribute("type"), "button");
    assert.ok(button.getAttribute("data-title"), "each option names the document title");
  }
});

for (const role of ROLES) {
  test(`view "${role}" is complete`, () => {
    const doc = render(role);

    for (const slot of ["title", "summary", "cv", "console-role", "console-stack"]) {
      const shown = all(doc, `[data-slot="${slot}"]`).filter(visible);
      assert.equal(shown.length, 1, `exactly one ${slot} should show in ${role}`);
    }
    const cv = all(doc, '[data-slot="cv"]').find(visible);
    assert.equal(cv.getAttribute("href"), CV_FOR[role]);
    assert.ok(cv.hasAttribute("download"));
    assert.ok(statSync(join(SITE, CV_FOR[role])).size > 10_000, `${CV_FOR[role]} should be a real PDF`);

    const request = doc.querySelector(".console-request");
    const shownRequest = [...request.querySelectorAll("[data-roles]")].filter(visible).map((el) => el.textContent);
    assert.deepEqual(shownRequest, [role], `console request line should end in ?role=${role}`);

    const pressed = all(doc, '[data-role-option][aria-pressed="true"]');
    assert.deepEqual(
      pressed.map((b) => b.getAttribute("data-role-option")),
      [role],
    );
    assert.ok(doc.title.startsWith("Micheal Akinbebije, "), doc.title);

    const jobs = all(doc, ".job").filter(visible);
    assert.ok(jobs.length >= 6, `${role} shows ${jobs.length} jobs, expected at least 6`);
    for (const job of jobs) {
      const bullets = all(job, "li").filter(visible);
      assert.ok(bullets.length >= 1, `${role}: job with no visible bullets: ${job.querySelector("h3").textContent}`);
    }

    for (const list of all(doc, "ul.ledger").filter(visible)) {
      assert.ok(all(list, ".ledger-row").filter(visible).length >= 1, `${role}: an empty ledger list is visible`);
    }

    const skills = all(doc, ".skill").filter(visible);
    assert.ok(skills.length >= 4, `${role} shows ${skills.length} skill groups`);

    const experienceIntro = all(doc, "#experience .section-head p").filter(visible);
    assert.equal(experienceIntro.length, 1);
  });
}

test("switching from one role to another reports what it revealed", () => {
  const doc = render("backend");
  const revealed = applyRole(doc, "data");
  assert.ok(revealed.length > 0);
  for (const el of revealed) {
    assert.ok(matchesRole(el.getAttribute("data-roles"), "data"));
    assert.ok(!el.hasAttribute("hidden"));
  }
});

test("in-page anchors all point at an element", () => {
  const doc = fresh();
  for (const a of all(doc, 'a[href^="#"]')) {
    const id = a.getAttribute("href").slice(1);
    assert.ok(doc.getElementById(id), `no element with id "${id}"`);
  }
});

test("ids are unique", () => {
  const ids = all(fresh(), "[id]").map((el) => el.id);
  assert.equal(new Set(ids).size, ids.length, `duplicate ids: ${ids.filter((id, i) => ids.indexOf(id) !== i)}`);
});

test("every local file the pages reference exists", () => {
  for (const [name, html] of [
    ["index.html", INDEX],
    ["404.html", NOT_FOUND],
  ]) {
    const doc = fresh(html);
    const refs = [
      ...all(doc, "[href]").map((el) => el.getAttribute("href")),
      ...all(doc, "[src]").map((el) => el.getAttribute("src")),
    ];
    for (const ref of refs) {
      if (/^(https?:|mailto:|tel:|data:|#)/.test(ref) || ref === "./" || ref === "/") continue;
      const path = ref.split(/[?#]/)[0].replace(/^\//, "");
      assert.ok(existsSync(join(SITE, path)), `${name} references missing file ${ref}`);
    }
  }
});

test("links that open a new tab carry rel=noopener", () => {
  for (const a of all(fresh(), 'a[target="_blank"]')) {
    const rel = (a.getAttribute("rel") || "").split(/\s+/);
    assert.ok(rel.includes("noopener"), a.outerHTML);
  }
});

test("external links are https and new-tab", () => {
  for (const a of all(fresh(), 'a[href^="http"]')) {
    const href = a.getAttribute("href");
    assert.ok(href.startsWith("https://"), href);
    assert.equal(a.getAttribute("target"), "_blank", href);
  }
});

test("no third-party scripts, styles or fonts", () => {
  const doc = fresh();
  for (const el of all(doc, "script[src], link[rel=stylesheet], link[rel=preload], link[rel=icon]")) {
    const ref = el.getAttribute("src") || el.getAttribute("href");
    assert.ok(!/^https?:/.test(ref), `third-party asset: ${ref}`);
  }
});

test("structured data is valid JSON-LD for a Person", () => {
  const doc = fresh();
  const raw = doc.querySelector('script[type="application/ld+json"]').textContent;
  const data = JSON.parse(raw);
  const canonical = doc.querySelector('link[rel="canonical"]').getAttribute("href");
  assert.equal(data["@type"], "Person");
  assert.equal(data.url, canonical);
  assert.ok(data.sameAs.some((u) => u.includes("linkedin.com/in/")));
  assert.ok(data.sameAs.some((u) => u.includes("github.com/akinbebijemicheal")));
});

test("search and social metadata is present", () => {
  const doc = fresh();
  const meta = (selector) => doc.querySelector(selector)?.getAttribute("content");
  const description = meta('meta[name="description"]');
  assert.ok(description && description.length >= 50 && description.length <= 300, `description length ${description?.length}`);
  for (const prop of ["og:title", "og:description", "og:image", "og:url", "og:type"]) {
    assert.ok(meta(`meta[property="${prop}"]`), `missing ${prop}`);
  }
  assert.equal(meta('meta[name="twitter:card"]'), "summary_large_image");
  const ogImage = new URL(meta('meta[property="og:image"]')).pathname.replace(/^\//, "");
  assert.ok(existsSync(join(SITE, ogImage)), `og:image file site/${ogImage} is missing (run npm run og)`);
  assert.ok(doc.querySelector("html").getAttribute("lang"));
});

// Copy rules: no em dashes or arrows, no exclamation marks, none of the words
// that make copy read as generated (CLAUDE.md list plus common hype words).
const BANNED = [
  "delve",
  "crucial",
  "robust",
  "comprehensive",
  "nuanced",
  "multifaceted",
  "furthermore",
  "moreover",
  "pivotal",
  "landscape",
  "tapestry",
  "underscore",
  "foster",
  "showcase",
  "intricate",
  "vibrant",
  "fundamental",
  "significant",
  "interplay",
  "supercharge",
  "seamless",
  "seamlessly",
  "unlock",
  "revolutionize",
  "revolutionise",
  "game-changing",
  "passionate",
  "cutting-edge",
  "leverage",
];

test("copy follows the writing rules in every view", () => {
  for (const [name, html] of [
    ["index.html", INDEX],
    ["404.html", NOT_FOUND],
  ]) {
    const doc = fresh(html);
    for (const s of all(doc, "script, style")) s.remove();
    const text = doc.body.textContent + " " + (doc.title || "") + " " + all(doc, "meta[content]").map((m) => m.getAttribute("content")).join(" ");
    assert.ok(!text.includes("\u2014"), `${name} contains an em dash`);
    assert.ok(!text.includes("\u2192"), `${name} contains an arrow`);
    assert.ok(!/!/.test(text), `${name} contains an exclamation mark`);
    for (const word of BANNED) {
      assert.ok(!new RegExp(`\\b${word}\\b`, "i").test(text), `${name} uses the word "${word}"`);
    }
  }
});

test("dead or hijacked domains from old CVs are never linked", () => {
  // moza.africa served a gambling spam page and unixp.ng an empty page on 2026-12-29.
  for (const html of [INDEX, NOT_FOUND]) {
    assert.ok(!/moza\.africa/i.test(html));
    assert.ok(!/unixp\.ng/i.test(html));
  }
});

test("the page stays light: HTML, CSS, JS and fonts under 200 KB", () => {
  const files = [
    "index.html",
    "css/styles.css",
    "js/main.js",
    "js/roles.js",
    "fonts/schibsted-grotesk-latin-wght-normal.woff2",
    "fonts/jetbrains-mono-latin-wght-normal.woff2",
  ];
  const total = files.reduce((sum, f) => sum + statSync(join(SITE, f)).size, 0);
  assert.ok(total < 200 * 1024, `page weight ${Math.round(total / 1024)} KB`);
});

test("the console is valid JSON in every view", () => {
  for (const role of ROLES) {
    const doc = render(role);
    const json = all(doc, ".console .ln").filter(visible).map((ln) => ln.textContent).join("\n");
    const data = JSON.parse(json);
    assert.equal(data.name, "Micheal Newton Akinbebije");
    assert.ok(typeof data.role === "string" && data.role.length > 0);
    assert.equal(data.scheduled_jobs_in_prod, 76);
    assert.equal(data.stack.length, 5);
  }
});

test("the footer carries exactly one build marker for CI to stamp", () => {
  // .github/workflows/pages.yml replaces this with the deployed commit; if the
  // marker went missing the stamp would silently do nothing.
  const markers = INDEX.match(/<code class="build">dev<\/code>/g) || [];
  assert.equal(markers.length, 1);
  const workflow = readFileSync(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
  // The workflow writes the marker inside a double-quoted shell string, so its quotes are escaped.
  assert.ok(workflow.includes('<code class=\\"build\\">dev</code>'), "workflow must target the same marker");
});

test("the preview server never serves files outside site/", () => {
  assert.ok(resolveFile("/").endsWith("index.html"));
  assert.ok(resolveFile("/css/styles.css"));
  assert.equal(resolveFile("/../package.json"), null);
  assert.equal(resolveFile("/%2e%2e/package.json"), null);
  assert.equal(resolveFile("/..%2fpackage.json"), null);
  assert.equal(resolveFile("/%E0%A4%A"), null);
  assert.equal(resolveFile("/does-not-exist.html"), null);
});
