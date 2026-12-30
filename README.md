# akinbebijemicheal.github.io

Portfolio for Micheal Newton Akinbebije, live at **https://akinbebijemicheal.github.io**.

One page, five views. A "View this page as" switcher re-cuts the hero, experience, projects, skills and CV download for backend, fullstack, frontend, data or delivery roles. Each view has its own URL, so a recruiter can be sent the one that fits:

| View      | Link                                                 | CV                                         |
| --------- | ---------------------------------------------------- | ------------------------------------------ |
| Backend   | https://akinbebijemicheal.github.io/                 | `Micheal_Akinbebije_Backend_Engineer.pdf`  |
| Fullstack | https://akinbebijemicheal.github.io/?role=fullstack  | `..._Fullstack_Software_Engineer.pdf`      |
| Frontend  | https://akinbebijemicheal.github.io/?role=frontend   | `..._Frontend_Engineer.pdf`                |
| Data      | https://akinbebijemicheal.github.io/?role=data       | `..._Data_Scientist.pdf`                   |
| Delivery  | https://akinbebijemicheal.github.io/?role=delivery   | `..._Technical_Project_Manager.pdf`        |

Aliases work too: `?role=tpm`, `?role=ds`, `?role=full-stack` and others (see `site/js/roles.js`).

Plain HTML, CSS and a little JavaScript. No framework, no build step, no third-party requests. Without JavaScript the page shows the backend view in full.

The hero is an API response: a JSON console of real figures whose request line, role and stack change with the view. The footer shows the commit the live site was deployed from; CI stamps it over the `<code class="build">dev</code>` marker.

## Layout

```
site/                 everything GitHub Pages serves
  index.html          the page; all copy lives here
  404.html
  css/styles.css      design tokens at the top (light and dark)
  js/roles.js         pure role logic, shared with the tests
  js/main.js          switcher wiring
  cv/                 the five CV PDFs
  fonts/              Schibsted Grotesk and JetBrains Mono (both OFL), self-hosted
  og.png              social preview, generated
scripts/
  serve.mjs           local preview server
  shot.mjs            HTML to PNG with headless Chrome
  og.html             template for og.png
  layout-check.mjs    real-browser check of every view at 4 widths
test/                 node:test suites
.github/workflows/pages.yml   test, then deploy site/ to Pages
```

## How the views work

Any element with `data-roles="backend data"` shows only in those views. No attribute means every view. In the markup, elements that are not part of the backend view carry `hidden`, so the no-JavaScript page is the backend view. A test enforces that the markup and `applyRole(doc, "backend")` agree.

## Common edits

**Add a project.** Copy a `<li class="ledger-row">` inside `#projects`, set `data-roles` to the views it belongs in, and add `hidden` if backend is not one of them. Run `npm test`; it tells you if the default visibility is wrong.

**Update a CV.** Replace the PDF in `site/cv/` and keep the file name.

**Change the social image.** Edit `scripts/og.html`, then `npm run og`.

## Commands

```bash
npm install
npm run serve          # http://127.0.0.1:4173
npm test               # unit, content, contrast and HTML validation
npm run check:layout   # Chrome: 5 views x 320/390/768/1440px, no sideways scroll
npm run og             # rebuild site/og.png
```

`check:layout` needs Chrome; set `CHROME_PATH` if it is not in a standard place.

## What the tests check

- Every view shows exactly one title, summary and CV button, and the CV file exists
- No visible job without a bullet, no empty list, at least 4 skill groups per view
- The no-JavaScript markup equals the backend view
- Anchors resolve, ids are unique, every local file referenced exists
- External links are https, open in a new tab and carry `rel=noopener`
- No third-party scripts, styles or fonts; total page weight under 160 KB
- JSON-LD and social metadata are valid; `og.png` exists
- Copy rules: no em dashes, arrows, exclamation marks or filler words
- The console is valid JSON in every view, and its request line names the view
- Colour tokens meet WCAG AA in light and dark themes, including the console palette
- The footer build marker exists exactly once, matching what CI stamps
- Dead domains from old CVs (moza.africa, unixp.ng) are never linked
- The preview server cannot serve files outside `site/`

CI runs all of it, plus the Chrome layout check, before every deploy. A failing check blocks the deploy.
