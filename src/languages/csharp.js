"use strict";

const path = require("path");
const fs = require("fs-extra");
const { request } = require("undici");

async function scanCSharp(repoPath) {
  const results = [];
  const files = await findFiles(repoPath, ".csproj");
  for (const f of files) {
    const xml = await fs.readFile(f, "utf8");
    const pkgs = [...xml.matchAll(/<PackageReference[^>]*Include="([^"]+)"[^>]*Version="([^"]+)"/g)];
    for (const p of pkgs) {
      const name = p[1];
      const current = p[2];
      const latest = await fetchNugetLatest(name).catch(() => null);
      const isOutdated = latest && current && normalizeNuget(current) !== latest;
      results.push({ name, current, latest, isOutdated, section: path.basename(f), reason: "nuget" });
    }
  }
  return results;
}

function normalizeNuget(v) {
  return (v || "").replace(/^\[|\]|\(|\)|,.*$/g, "").trim();
}

async function fetchNugetLatest(pkg) {
  const url = `https://api.nuget.org/v3/registration5-gz-semver2/${pkg.toLowerCase()}/index.json`;
  const res = await request(url);
  if (res.statusCode < 200 || res.statusCode >= 300) return null;
  const data = await res.body.json();
  // pick highest listed version
  const versions = [];
  for (const page of data.items || []) {
    for (const item of page.items || []) {
      if (item.catalogEntry?.version) versions.push(item.catalogEntry.version);
    }
  }
  versions.sort(compareSemverLikeDesc);
  return versions[0] || null;
}

function compareSemverLikeDesc(a, b) {
  return a === b ? 0 : a < b ? 1 : -1;
}

async function findFiles(root, ext) {
  const out = [];
  async function walk(dir) {
    const entries = await fs.readdir(dir);
    for (const e of entries) {
      const p = path.join(dir, e);
      const st = await fs.stat(p);
      if (st.isDirectory()) await walk(p);
      else if (p.endsWith(ext)) out.push(p);
    }
  }
  await walk(root);
  return out;
}

module.exports = { scanCSharp };


