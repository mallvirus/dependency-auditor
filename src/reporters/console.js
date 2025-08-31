"use strict";

const chalk = require("chalk");

function printConsoleReport(results) {
  const byLang = groupBy(results, r => r.language || "javascript");
  const total = results.length;
  const outdatedCount = results.filter(r => r.isOutdated).length;

  console.log(chalk.bold(`Total dependencies: ${total}`));
  console.log(chalk.bold(`Outdated: ${outdatedCount}`));
  console.log("");

  for (const [lang, items] of Object.entries(byLang)) {
    const outdated = items.filter(r => r.isOutdated);
    const upToDate = items.filter(r => !r.isOutdated);
    console.log(chalk.magenta.bold(`[${lang}]`));
    if (outdated.length) {
      console.log(chalk.yellow.bold("Outdated:"));
      for (const r of outdated) {
        console.log(`- ${chalk.cyan(r.name)}  ${chalk.red(r.current || "?")}  ->  ${chalk.green(r.latest || "unknown")}${r.section ? chalk.gray(` [${r.section}]`) : ""}${r.reason ? chalk.gray(` (${r.reason})`) : ""}`);
      }
    } else {
      console.log(chalk.green("No outdated dependencies."));
    }
    if (upToDate.length) {
      const names = upToDate.map(r => r.name).sort();
      console.log(chalk.gray(`Up-to-date: ${names.join(", ")}`));
    }
    console.log("");
  }
}

function groupBy(items, keyFn) {
  const map = {};
  for (const it of items) {
    const k = keyFn(it);
    if (!map[k]) map[k] = [];
    map[k].push(it);
  }
  return map;
}

module.exports = { printConsoleReport };


