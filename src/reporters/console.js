"use strict";

const chalk = require("chalk");

function printConsoleReport(results, { sections }) {
  const outdated = results.filter(r => r.isOutdated);
  const upToDate = results.filter(r => !r.isOutdated);

  console.log(chalk.bold(`Scanned sections: ${sections.join(", ")}`));
  console.log(chalk.bold(`Total dependencies: ${results.length}`));
  console.log(chalk.bold(`Outdated: ${outdated.length}`));
  console.log("");

  if (outdated.length) {
    console.log(chalk.yellow.bold("Outdated dependencies:"));
    for (const r of outdated) {
      console.log(`- ${chalk.cyan(r.name)}  ${chalk.red(r.current)}  ->  ${chalk.green(r.latest || "unknown")}${r.reason ? chalk.gray(` (${r.reason})`) : ""}`);
    }
    console.log("");
  } else {
    console.log(chalk.green("All dependencies appear up-to-date!"));
    console.log("");
  }

  if (upToDate.length) {
    console.log(chalk.gray("Up-to-date:"));
    const names = upToDate.map(r => r.name).sort();
    console.log(chalk.gray(names.join(", ")));
  }
}

module.exports = { printConsoleReport };


