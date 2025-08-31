"use strict";

const path = require("path");
const fs = require("fs-extra");
const { request } = require("undici");

async function scanRuby(repoPath) {
  const results = [];
  const gemfile = path.join(repoPath, "Gemfile");
  if (!(await fs.pathExists(gemfile))) return results;
  const txt = await fs.readFile(gemfile, "utf8");
  const lines = txt.split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/\bgem\s+['\"]([^'\"]+)['\"](,\s*['\"]([^'\"]+)['\"])?/);
    if (!m) continue;
    const name = m[1];
    const current = m[3] || "*";
    const latest = await fetchRubyGemsLatest(name).catch(() => null);
    const isOutdated = latest && current !== "*" && normalizeRubyVersion(current) !== latest;
    results.push({ name, current, latest, isOutdated, section: "Gemfile", reason: "rubygems" });
  }
  return results;
}

function normalizeRubyVersion(v) {
  return (v || "").replace(/^~>|^>=|^<=|^=|\s/g, "");
}

async function fetchRubyGemsLatest(name) {
  const url = `https://rubygems.org/api/v1/gems/${encodeURIComponent(name)}.json`;
  const res = await request(url);
  if (res.statusCode < 200 || res.statusCode >= 300) return null;
  const data = await res.body.json();
  return data?.version || null;
}

module.exports = { scanRuby };


