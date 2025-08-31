"use strict";

const path = require("path");
const fs = require("fs-extra");
const os = require("os");
const { tmpdir } = require("os");
const tar = require("tar");
const { request } = require("undici");

function isGithubUrl(input) {
  return /^https?:\/\/(www\.)?github\.com\//i.test(input);
}

function parseGithub(input) {
  // supports: https://github.com/owner/repo[.git][/tree/<ref>]
  const url = new URL(input);
  const parts = url.pathname.replace(/^\//, "").split("/");
  if (parts.length < 2) throw new Error("Invalid GitHub URL: expected /owner/repo");
  const owner = parts[0];
  const repoWithPossibleGit = parts[1];
  const repo = repoWithPossibleGit.replace(/\.git$/i, "");
  let ref = "HEAD";
  const idx = parts.indexOf("tree");
  if (idx >= 0 && parts[idx + 1]) {
    ref = parts[idx + 1];
  }
  return { owner, repo, ref };
}

async function downloadGithubTarball(owner, repo, ref) {
  // Use codeload tarball endpoint
  const tarUrl = `https://codeload.github.com/${owner}/${repo}/tar.gz/${encodeURIComponent(ref)}`;
  const headers = {};
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) headers["authorization"] = `token ${token}`;
  const res = await request(tarUrl, { headers });
  if (res.statusCode < 200 || res.statusCode >= 300) {
    throw new Error(`Failed to download tarball: ${res.statusCode}`);
  }

  const tempBase = await fs.mkdtemp(path.join(os.tmpdir(), "dep-scan-"));
  const tarPath = path.join(tempBase, `${repo}.tar.gz`);
  const extractDir = path.join(tempBase, "extract");
  await fs.ensureDir(extractDir);

  await new Promise((resolve, reject) => {
    res.body
      .on("error", reject)
      .pipe(fs.createWriteStream("" + tarPath))
      .on("finish", resolve)
      .on("error", reject);
  });

  await tar.x({ file: tarPath, cwd: extractDir, strip: 1 });
  const cleanupFn = async () => {
    await fs.remove(tempBase);
  };
  return { localPath: extractDir, cleanupFn };
}

async function resolveRepositoryToTempDir(input) {
  if (isGithubUrl(input)) {
    const { owner, repo, ref } = parseGithub(input);
    return await downloadGithubTarball(owner, repo, ref);
  }
  // Assume local path
  const localPath = path.isAbsolute(input) ? input : path.resolve(process.cwd(), input);
  const stat = await fs.stat(localPath).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`Path not found or not a directory: ${localPath}`);
  }
  return { localPath, cleanupFn: null };
}

module.exports = { resolveRepositoryToTempDir };


