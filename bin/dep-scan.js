#!/usr/bin/env node
"use strict";

const path = require("path");
const { runCli } = require("../src/index.js");

runCli(process.argv.slice(2)).catch((err) => {
  console.error(err?.stack || err?.message || String(err));
  process.exit(1);
});


