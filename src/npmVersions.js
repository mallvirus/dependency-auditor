"use strict";

const { request } = require("undici");
const semver = require("semver");

async function fetchPackageLatestVersion(pkgName) {
  const url = `https://registry.npmjs.org/${encodeURIComponent(pkgName).replace(/%40/g, '@')}`;
  const res = await request(url, { method: "GET" });
  if (res.statusCode === 404) return null;
  if (res.statusCode < 200 || res.statusCode >= 300) {
    throw new Error(`Failed to fetch ${pkgName} from npm: ${res.statusCode}`);
  }
  const data = await res.body.json();
  const latestTag = data["dist-tags"]?.latest;
  const latestVersion = latestTag || Object.keys(data.versions || {}).sort(semver.rcompare)[0] || null;
  return latestVersion;
}

function normalizeRange(range) {
  // keep original, but try to pick a representative version if it's pinned
  const cleaned = (range || "").trim();
  return cleaned;
}

async function checkOutdated(pkgJson, sections) {
  const results = [];
  for (const section of sections) {
    const deps = pkgJson[section] || {};
    for (const [name, versionRange] of Object.entries(deps)) {
      const current = normalizeRange(versionRange);
      let latest = null;
      try {
        latest = await fetchPackageLatestVersion(name);
      } catch (e) {
        latest = null;
      }
      let isOutdated = false;
      let reason = null;
      if (!latest) {
        reason = "package-not-found";
      } else if (!semver.validRange(current)) {
        // Non-semver (git/url/path) treat as unknown compatibility, but still compare if equals
        isOutdated = current.replace(/^\^|~|>=|<=|\s/g, "") !== latest;
        reason = semver.valid(latest) ? "non-semver-range" : "unknown";
      } else {
        isOutdated = !semver.satisfies(latest, current, { includePrerelease: false });
      }
      results.push({ section, name, current, latest, isOutdated, reason });
    }
  }
  return results.sort((a, b) => a.name.localeCompare(b.name));
}

module.exports = { fetchPackageLatestVersion, checkOutdated };


