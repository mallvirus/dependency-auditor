"use strict";

const fs = require("fs-extra");

async function writeJsonReport(filePath, results) {
  const payload = { generatedAt: new Date().toISOString(), results };
  await fs.outputJson(filePath, payload, { spaces: 2 });
}

function toMarkdown(results, { sections, repoPath }) {
  const lines = [];
  lines.push(`# Dependency Scan Report`);
  lines.push("");
  lines.push(`- Repo path: ${repoPath}`);
  lines.push(`- Sections: ${sections.join(", ")}`);
  lines.push(`- Generated: ${new Date().toISOString()}`);
  lines.push("");
  const outdated = results.filter(r => r.isOutdated);
  if (outdated.length) {
    lines.push("## Outdated dependencies");
    lines.push("");
    lines.push("| Package | Current | Latest | Section | Reason |");
    lines.push("| --- | --- | --- | --- | --- |");
    for (const r of outdated) {
      lines.push(`| ${r.name} | ${r.current} | ${r.latest || "unknown"} | ${r.section} | ${r.reason || ""} |`);
    }
    lines.push("");
  } else {
    lines.push("All dependencies appear up-to-date.");
    lines.push("");
  }

  const upToDate = results.filter(r => !r.isOutdated);
  if (upToDate.length) {
    lines.push("## Up-to-date dependencies");
    lines.push("");
    lines.push("| Package | Requested | Section |");
    lines.push("| --- | --- | --- |");
    for (const r of upToDate) {
      lines.push(`| ${r.name} | ${r.current} | ${r.section} |`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

async function writeMarkdownReport(filePath, results, opts) {
  const md = toMarkdown(results, opts);
  await fs.outputFile(filePath, md, "utf8");
}

module.exports = { writeJsonReport, writeMarkdownReport };


