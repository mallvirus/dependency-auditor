"use strict";

const path = require("path");
const fs = require("fs-extra");
const os = require("os");
const minimist = require("minimist");
const { resolveRepositoryToTempDir } = require("./repoResolver.js");
const { readPackageJson } = require("./readPackage.js");
const { checkOutdated } = require("./npmVersions.js");
const { scanPython } = require("./languages/python.js");
const { scanJava } = require("./languages/java.js");
const { scanRuby } = require("./languages/ruby.js");
const { scanGo } = require("./languages/go.js");
const { scanCSharp } = require("./languages/csharp.js");
const { printConsoleReport } = require("./reporters/console.js");
const { writeJsonReport, writeMarkdownReport } = require("./reporters/outputs.js");

async function runCli(argv) {
  const args = minimist(argv, {
    string: ["out", "format", "lang"],
    boolean: ["dev", "peer", "optional", "all", "strict"],
    alias: { o: "out", f: "format" },
    default: { format: "console" },
  });

  const target = args._[0] || ".";
  const includeDev = Boolean(args.dev || args.all);
  const includePeer = Boolean(args.peer || args.all);
  const includeOptional = Boolean(args.optional || args.all);
  const outPath = args.out ? path.resolve(process.cwd(), args.out) : null;
  const format = String(args.format);
  const strictMode = Boolean(args.strict);
  const lang = (args.lang || "auto").toString();

  const cleanup = [];
  try {
    const { localPath, cleanupFn } = await resolveRepositoryToTempDir(target);
    if (cleanupFn) cleanup.push(cleanupFn);

    const results = [];
    const sections = [];

    const shouldScanJs = lang === "auto" || lang === "js" || lang === "node";
    const shouldScanPy = lang === "auto" || lang === "py" || lang === "python";
    const shouldScanJava = lang === "auto" || lang === "java";
    const shouldScanRuby = lang === "auto" || lang === "rb" || lang === "ruby";
    const shouldScanGo = lang === "auto" || lang === "go";
    const shouldScanCSharp = lang === "auto" || lang === "cs" || lang === "csharp";

    if (shouldScanJs) {
      const pkgExists = await fs.pathExists(path.join(localPath, "package.json"));
      if (pkgExists) {
        const { pkgJson } = await readPackageJson(localPath);
        const jsSections = ["dependencies"]; 
        if (includeDev) jsSections.push("devDependencies");
        if (includePeer) jsSections.push("peerDependencies");
        if (includeOptional) jsSections.push("optionalDependencies");
        sections.push(...jsSections);
        const jsResults = await checkOutdated(pkgJson, jsSections, { mode: strictMode ? "latest" : "range" });
        for (const r of jsResults) results.push({ language: "javascript", ...r });
      }
    }

    if (shouldScanPy) {
      const pyResults = await scanPython(localPath, { mode: strictMode ? "latest" : "range" });
      for (const r of pyResults) results.push({ language: "python", ...r });
    }

    if (shouldScanJava) {
      const javaResults = await scanJava(localPath);
      for (const r of javaResults) results.push({ language: "java", ...r });
    }

    if (shouldScanRuby) {
      const rbResults = await scanRuby(localPath);
      for (const r of rbResults) results.push({ language: "ruby", ...r });
    }

    if (shouldScanGo) {
      const goResults = await scanGo(localPath);
      for (const r of goResults) results.push({ language: "go", ...r });
    }

    if (shouldScanCSharp) {
      const csResults = await scanCSharp(localPath);
      for (const r of csResults) results.push({ language: "csharp", ...r });
    }

    if (format === "console") {
      printConsoleReport(results);
    } else if (format === "json") {
      if (!outPath) {
        const payload = { generatedAt: new Date().toISOString(), results };
        console.log(JSON.stringify(payload, null, 2));
      } else {
        await writeJsonReport(outPath, results);
        console.log(`JSON report written to ${outPath}`);
      }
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


