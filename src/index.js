"use strict";

const path = require("path");
const fs = require("fs-extra");
const os = require("os");
const minimist = require("minimist");
const { resolveRepositoryToTempDir } = require("./repoResolver.js");
const { readPackageJson } = require("./readPackage.js");
const { checkOutdated } = require("./npmVersions.js");
const { printConsoleReport } = require("./reporters/console.js");
const { writeJsonReport, writeMarkdownReport } = require("./reporters/outputs.js");

async function runCli(argv) {
  const args = minimist(argv, {
    string: ["out", "format"],
    boolean: ["dev", "peer", "optional", "all"],
    alias: { o: "out", f: "format" },
    default: { format: "console" },
  });

  const target = args._[0] || ".";
  const includeDev = Boolean(args.dev || args.all);
  const includePeer = Boolean(args.peer || args.all);
  const includeOptional = Boolean(args.optional || args.all);
  const outPath = args.out ? path.resolve(process.cwd(), args.out) : null;
  const format = String(args.format);

  const cleanup = [];
  try {
    const { localPath, cleanupFn } = await resolveRepositoryToTempDir(target);
    if (cleanupFn) cleanup.push(cleanupFn);

    const { pkgJson, pkgPath } = await readPackageJson(localPath);

    const sections = ["dependencies"]; 
    if (includeDev) sections.push("devDependencies");
    if (includePeer) sections.push("peerDependencies");
    if (includeOptional) sections.push("optionalDependencies");

    const results = await checkOutdated(pkgJson, sections);

    if (format === "console") {
      printConsoleReport(results, { sections });
    } else if (format === "json") {
      if (!outPath) throw new Error("--out is required for json format");
      await writeJsonReport(outPath, results);
      console.log(`JSON report written to ${outPath}`);
    } else if (format === "md" || format === "markdown") {
      if (!outPath) throw new Error("--out is required for markdown format");
      await writeMarkdownReport(outPath, results, { sections, repoPath: localPath });
      console.log(`Markdown report written to ${outPath}`);
    } else {
      throw new Error(`Unknown format: ${format}`);
    }
  } finally {
    for (const fn of cleanup) {
      try { await fn(); } catch { /* ignore */ }
    }
  }
}

module.exports = { runCli };


