"use strict";

const path = require("path");
const fs = require("fs-extra");
const { request } = require("undici");

async function scanJavaPom(repoPath) {
  const results = [];
  const pom = path.join(repoPath, "pom.xml");
  if (await fs.pathExists(pom)) {
    const xml = await fs.readFile(pom, "utf8");
    // naive extract <groupId>, <artifactId>, <version>
    const deps = [...xml.matchAll(/<dependency>[\s\S]*?<groupId>(.*?)<\/groupId>[\s\S]*?<artifactId>(.*?)<\/artifactId>[\s\S]*?<version>(.*?)<\/version>[\s\S]*?<\/dependency>/g)];
    for (const d of deps) {
      const groupId = d[1];
      const artifactId = d[2];
      const current = (d[3] || "").trim();
      const latest = await fetchMavenLatest(groupId, artifactId).catch(() => null);
      const isOutdated = latest && current && current !== latest;
      const name = `${groupId}:${artifactId}`;
      results.push({ name, current, latest, isOutdated, section: "pom.xml", reason: "maven" });
    }
  }
  return results;
}

async function scanGradle(repoPath) {
  const results = [];
  const gradleFiles = [
    path.join(repoPath, "build.gradle"),
    path.join(repoPath, "build.gradle.kts"),
  ];
  for (const file of gradleFiles) {
    if (!(await fs.pathExists(file))) continue;
    const txt = await fs.readFile(file, "utf8");
    // match implementation 'group:artifact:version' or implementation("group:artifact:version")
    const regex = /(implementation|api|compileOnly|runtimeOnly|testImplementation)\s*\(?\s*["']([^"':\s]+):([^"':\s]+):([^"'\s\)]+)["']\s*\)?/g;
    const matches = [...txt.matchAll(regex)];
    for (const m of matches) {
      const groupId = m[2];
      const artifactId = m[3];
      const current = m[4];
      const latest = await fetchMavenLatest(groupId, artifactId).catch(() => null);
      const isOutdated = latest && current && current !== latest;
      const name = `${groupId}:${artifactId}`;
      results.push({ name, current, latest, isOutdated, section: path.basename(file), reason: "maven" });
    }
  }
  return results;
}

async function scanJava(repoPath) {
  const [pomResults, gradleResults] = await Promise.all([
    scanJavaPom(repoPath),
    scanGradle(repoPath),
  ]);
  return [...pomResults, ...gradleResults];
}

async function fetchMavenLatest(groupId, artifactId) {
  // Try Maven Central search API first
  try {
    const g = encodeURIComponent(groupId);
    const a = encodeURIComponent(artifactId);
    const url = `https://search.maven.org/solrsearch/select?q=g:%22${g}%22+AND+a:%22${a}%22&rows=1&wt=json`;
    const res = await request(url, { headers: { "user-agent": "dependency-auditor" } });
    if (res.statusCode >= 200 && res.statusCode < 300) {
      const data = await res.body.json();
      const doc = data?.response?.docs?.[0];
      if (doc?.latestVersion) return doc.latestVersion;
    }
  } catch {}

  // Fallback: read maven-metadata.xml from Maven Central
  try {
    const groupPath = groupId.replace(/\./g, "/");
    const metaUrl = `https://repo1.maven.org/maven2/${groupPath}/${artifactId}/maven-metadata.xml`;
    const res2 = await request(metaUrl, { headers: { "user-agent": "dependency-auditor" } });
    if (res2.statusCode >= 200 && res2.statusCode < 300) {
      const xml = await res2.body.text();
      const latestTag = matchTag(xml, "latest") || matchTag(xml, "release");
      if (latestTag) return latestTag;
      const versions = [...xml.matchAll(/<version>([^<]+)<\/version>/g)].map(m => m[1]);
      if (versions.length) {
        versions.sort(compareSemverLikeDesc);
        return versions[0];
      }
    }
  } catch {}

  return null;
}

function matchTag(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}>([^<]+)<\/${tag}>`));
  return m ? m[1] : null;
}

function compareSemverLikeDesc(a, b) {
  if (a === b) return 0;
  // naive comparator: split by non-alnum
  const pa = a.split(/[^0-9A-Za-z]+/).filter(Boolean);
  const pb = b.split(/[^0-9A-Za-z]+/).filter(Boolean);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const xa = pa[i] || "";
    const xb = pb[i] || "";
    const na = /^\d+$/.test(xa) ? parseInt(xa, 10) : xa;
    const nb = /^\d+$/.test(xb) ? parseInt(xb, 10) : xb;
    if (na === nb) continue;
    if (typeof na === "number" && typeof nb === "number") return na > nb ? -1 : 1;
    return String(na) > String(nb) ? -1 : 1;
  }
  return 0;
}

module.exports = { scanJavaPom, scanGradle, scanJava };


