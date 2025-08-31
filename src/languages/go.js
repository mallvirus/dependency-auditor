"use strict";

const path = require("path");
const fs = require("fs-extra");
const { request } = require("undici");

async function scanGo(repoPath) {
  const results = [];
  const gomod = path.join(repoPath, "go.mod");
  if (!(await fs.pathExists(gomod))) return results;
  const txt = await fs.readFile(gomod, "utf8");
  const lines = txt.split(/\r?\n/).map(l => l.trim());
  for (const line of lines) {
    const m = line.match(/^require\s+([^\s]+)\s+v([0-9][^\s]+)$/);
    if (!m) continue;
    const name = m[1];
    const current = m[2];
    const latest = await fetchGoProxyLatest(name).catch(() => null);
    const isOutdated = latest && current && current !== latest.replace(/^v/, "");
    results.push({ name, current, latest, isOutdated, section: "go.mod", reason: "goproxy" });
  }
  return results;
}

async function fetchGoProxyLatest(modulePath) {
  const url = `https://proxy.golang.org/${encodeURIComponent(modulePath)}/@latest`;
  const res = await request(url);
  if (res.statusCode < 200 || res.statusCode >= 300) return null;
  const data = await res.body.json();
  return data?.Version || null;
}

module.exports = { scanGo };


