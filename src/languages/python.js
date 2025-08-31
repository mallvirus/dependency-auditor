"use strict";

const path = require("path");
const fs = require("fs-extra");
const { request } = require("undici");

async function scanPython(repoPath, opts = {}) {
  const results = [];
  const files = [
    path.join(repoPath, "requirements.txt"),
    path.join(repoPath, "requirements-dev.txt"),
  ];

  for (const f of files) {
    if (!(await fs.pathExists(f))) continue;
    const content = await fs.readFile(f, "utf8");
    const lines = content.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith("#"));
    for (const line of lines) {
      const match = line.match(/^([A-Za-z0-9_.\-]+)(?:==|>=|<=|~=|>|<)?\s*([0-9A-Za-z_.\-]+)?/);
      if (!match) continue;
      const name = match[1];
      const current = match[2] || "*";
      let latest = null;
      try {
        latest = await fetchPypiLatest(name);
      } catch {}
      const isOutdated = latest && current !== "*" && current !== latest;
      results.push({ name, current, latest, isOutdated, section: path.basename(f), reason: "pypi" });
    }
  }

  // pyproject.toml parsing (very light, regex-based)
  const pyproject = path.join(repoPath, "pyproject.toml");
  if (await fs.pathExists(pyproject)) {
    const txt = await fs.readFile(pyproject, "utf8");
    const depLines = txt.split(/\r?\n/).filter(l => /dependencies\s*=|tool\.poetry\.dependencies/.test(l) || /^\s*-\s*\w+/.test(l));
    for (const line of depLines) {
      const m = line.match(/([A-Za-z0-9_.\-]+)\s*=\s*"?([^"]+)"?/);
      if (!m) continue;
      const name = m[1];
      const current = m[2];
      let latest = null;
      try { latest = await fetchPypiLatest(name); } catch {}
      const isOutdated = latest && current && current !== latest;
      results.push({ name, current, latest, isOutdated, section: "pyproject.toml", reason: "pypi" });
    }
  }

  return results;
}

async function fetchPypiLatest(pkg) {
  const url = `https://pypi.org/pypi/${encodeURIComponent(pkg)}/json`;
  const res = await request(url);
  if (res.statusCode < 200 || res.statusCode >= 300) return null;
  const data = await res.body.json();
  return data?.info?.version || null;
}

module.exports = { scanPython };


