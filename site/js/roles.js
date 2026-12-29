// Which view of the page a visitor sees. Pure functions only, so the browser
// (main.js) and the test suite import exactly the same logic.

export const ROLES = ["backend", "fullstack", "frontend", "data", "delivery"];
export const DEFAULT_ROLE = "backend";

// Spellings a recruiter or a shared link might use for each view.
const ALIASES = {
  backend: "backend",
  be: "backend",
  "backend-engineer": "backend",
  fullstack: "fullstack",
  "full-stack": "fullstack",
  fs: "fullstack",
  "software-engineer": "fullstack",
  frontend: "frontend",
  "front-end": "frontend",
  fe: "frontend",
  data: "data",
  ds: "data",
  "data-science": "data",
  "data-scientist": "data",
  ml: "data",
  delivery: "delivery",
  tpm: "delivery",
  pm: "delivery",
  "project-manager": "delivery",
  "technical-project-manager": "delivery",
};

// Turn any user-supplied value into a known role, or null.
export function normalizeRole(value) {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  return Object.hasOwn(ALIASES, key) ? ALIASES[key] : null;
}

// The role named by a query string like "?role=data", else the default.
export function resolveRole(search) {
  const params = new URLSearchParams(search || "");
  return normalizeRole(params.get("role")) ?? DEFAULT_ROLE;
}

// A data-roles attribute is a space-separated list of roles, or "all".
// A missing or empty attribute means the element belongs to every view.
export function matchesRole(attr, role) {
  if (attr == null) return true;
  const list = String(attr).trim().split(/\s+/).filter(Boolean);
  if (list.length === 0 || list.includes("all")) return true;
  return list.includes(role);
}

// The URL to show in the address bar for a role. The default view keeps the
// clean URL; every other view carries ?role= so it can be shared as a link.
export function urlForRole(href, role) {
  const url = new URL(href);
  if (role === DEFAULT_ROLE) url.searchParams.delete("role");
  else url.searchParams.set("role", role);
  return url.toString();
}
