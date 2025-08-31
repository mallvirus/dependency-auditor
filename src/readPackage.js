"use strict";

const path = require("path");
const fs = require("fs-extra");

async function readPackageJson(repoPath) {
  const pkgPath = path.join(repoPath, "package.json");
  const exists = await fs.pathExists(pkgPath);
  if (!exists) throw new Error(`package.json not found at ${pkgPath}`);
  const buf = await fs.readFile(pkgPath, "utf8");
  let pkgJson;
  try {
    pkgJson = JSON.parse(buf);
  } catch (e) {
    throw new Error(`Failed to parse package.json: ${e.message}`);
  }
  return { pkgJson, pkgPath };
}

module.exports = { readPackageJson };


