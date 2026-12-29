import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ROLE, ROLES, matchesRole, normalizeRole, resolveRole, urlForRole } from "../site/js/roles.js";

test("the five roles, backend first as the default", () => {
  assert.deepEqual(ROLES, ["backend", "fullstack", "frontend", "data", "delivery"]);
  assert.equal(DEFAULT_ROLE, "backend");
});

test("normalizeRole accepts the spellings a recruiter would type", () => {
  const cases = {
    backend: "backend",
    BACKEND: "backend",
    " Backend ": "backend",
    "full-stack": "fullstack",
    full_stack: "fullstack",
    "Full Stack": "fullstack",
    "front-end": "frontend",
    ds: "data",
    "data scientist": "data",
    ml: "data",
    tpm: "delivery",
    "Technical Project Manager": "delivery",
  };
  for (const [input, expected] of Object.entries(cases)) {
    assert.equal(normalizeRole(input), expected, `normalizeRole(${JSON.stringify(input)})`);
  }
});

test("normalizeRole rejects unknown and non-string values", () => {
  for (const input of ["", "designer", "constructor", "__proto__", "toString", null, undefined, 42, {}]) {
    assert.equal(normalizeRole(input), null, `normalizeRole(${String(input)})`);
  }
});

test("resolveRole reads ?role= and falls back to the default", () => {
  assert.equal(resolveRole(""), "backend");
  assert.equal(resolveRole("?role=data"), "data");
  assert.equal(resolveRole("?utm_source=x&role=TPM"), "delivery");
  assert.equal(resolveRole("?role=nonsense"), "backend");
  assert.equal(resolveRole("?role="), "backend");
  assert.equal(resolveRole(undefined), "backend");
});

test("matchesRole: missing, empty and 'all' match every role", () => {
  for (const role of ROLES) {
    assert.equal(matchesRole(null, role), true);
    assert.equal(matchesRole(undefined, role), true);
    assert.equal(matchesRole("", role), true);
    assert.equal(matchesRole("   ", role), true);
    assert.equal(matchesRole("all", role), true);
  }
});

test("matchesRole: a list matches only its members", () => {
  assert.equal(matchesRole("backend fullstack", "backend"), true);
  assert.equal(matchesRole("backend  fullstack", "fullstack"), true);
  assert.equal(matchesRole("backend fullstack", "data"), false);
  assert.equal(matchesRole("data", "data"), true);
});

test("urlForRole keeps the default URL clean and other views shareable", () => {
  assert.equal(urlForRole("https://example.com/", "data"), "https://example.com/?role=data");
  assert.equal(urlForRole("https://example.com/?role=data", "backend"), "https://example.com/");
  assert.equal(urlForRole("https://example.com/?role=data#experience", "frontend"), "https://example.com/?role=frontend#experience");
  assert.equal(urlForRole("https://example.com/?utm=1", "delivery"), "https://example.com/?utm=1&role=delivery");
});
