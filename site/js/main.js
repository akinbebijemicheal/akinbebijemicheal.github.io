import { ROLES, matchesRole, resolveRole, urlForRole } from "./roles.js";

const NAME = "Micheal Akinbebije";

// Show the elements that belong to a role and hide the rest. Returns the
// elements that went from hidden to shown, so the caller can animate them.
// Exported for the test suite, which runs it against every role.
export function applyRole(doc, role) {
  const revealed = [];
  doc.documentElement.setAttribute("data-role", role);
  for (const el of doc.querySelectorAll("[data-roles]")) {
    const show = matchesRole(el.getAttribute("data-roles"), role);
    const wasHidden = el.hasAttribute("hidden");
    if (show) el.removeAttribute("hidden");
    else el.setAttribute("hidden", "");
    if (show && wasHidden) revealed.push(el);
  }
  let title = null;
  for (const button of doc.querySelectorAll("[data-role-option]")) {
    const on = button.getAttribute("data-role-option") === role;
    button.setAttribute("aria-pressed", String(on));
    if (on) title = button.getAttribute("data-title");
  }
  if (title) doc.title = `${NAME}, ${title}`;
  return revealed;
}

function reveal(elements) {
  for (const el of elements) {
    el.classList.remove("appear");
    // Force a reflow so the animation restarts on a quick second switch.
    void el.offsetWidth;
    el.classList.add("appear");
    el.addEventListener("animationend", () => el.classList.remove("appear"), { once: true });
  }
}

function init() {
  const doc = document;
  for (const el of doc.querySelectorAll("[data-js-only]")) el.removeAttribute("hidden");

  const initial = resolveRole(location.search);
  if (initial !== doc.documentElement.getAttribute("data-role") || location.search) applyRole(doc, initial);

  doc.addEventListener("click", (event) => {
    const option = event.target.closest("[data-role-option]");
    if (option) {
      const role = option.getAttribute("data-role-option");
      if (!ROLES.includes(role)) return;
      reveal(applyRole(doc, role));
      history.replaceState(null, "", urlForRole(location.href, role));
      return;
    }

    const copy = event.target.closest("[data-copy-link]");
    if (copy) {
      const status = doc.querySelector(".share-status");
      const done = (text) => {
        if (!status) return;
        status.textContent = text;
        clearTimeout(done.timer);
        done.timer = setTimeout(() => (status.textContent = ""), 2400);
      };
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(location.href).then(
          () => done("Link copied"),
          () => done(location.href),
        );
      } else {
        done(location.href);
      }
    }
  });
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !globalThis.__PORTFOLIO_TEST__) {
  init();
}
