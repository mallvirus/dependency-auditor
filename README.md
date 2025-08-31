# dependency-scanner

Fast, lightweight dependency scanner for Node.js projects. Scans local folders or GitHub repos and reports outdated packages. Supports JSON/Markdown output and private repos with tokens.

Repository: [mallvirus/dependency-scanner](https://github.com/mallvirus/dependency-scanner)

### Quick start
Global install and run:
```bash
npm install -g dependency-scanner

# Either alias works:
dep-scan https://github.com/owner/repo --format json --out ./outdated.json
# or
dependency-scanner https://github.com/owner/repo --format json --out ./outdated.json
```

Local usage:
```bash
npm install
npm start              # scans current folder
npm run scan -- https://github.com/owner/repo
```

Programmatic:
```js
const { runCli } = require('./src/index');

(async () => {
  await runCli(['https://github.com/owner/repo', '--all', '--format', 'json', '--out', './outdated.json']);
})();
```

### Features
- Reads `package.json` from local path or GitHub URL
- Checks against npm registry latest versions
- Sections: `dependencies`, `devDependencies`, `peerDependencies`, `optionalDependencies`
- Outputs: console (default), JSON (`--format json`), Markdown (`--format md`)
- Private GitHub repos via `GITHUB_TOKEN` or `GH_TOKEN`

### CLI usage
```bash
dep-scan <path-or-github-url> [--dev] [--peer] [--optional] [--all] \
  [--format console|json|md] [--out path]
```
- `--dev`: include devDependencies
- `--peer`: include peerDependencies
- `--optional`: include optionalDependencies
- `--all`: include all sections
- `--format`: output type (default: console)
- `--out`: output file for json/md

Examples:
```bash
# Console, include dev deps
npm run scan -- . --dev

# All sections, JSON report
npm run scan -- . --all --format json --out ./outdated.json

# Markdown report for a GitHub repo
npm run scan -- https://github.com/owner/repo --format md --out ./report.md
```

### Public & private repos
Public GitHub:
```bash
npm run scan -- https://github.com/owner/repo
```

Private GitHub (set a token first):
```bash
export GITHUB_TOKEN=YOUR_TOKEN   # or: export GH_TOKEN=YOUR_TOKEN
npm run scan -- https://github.com/owner/private-repo
```

Local folder:
```bash
npm run scan -- /absolute/path/to/repo
```

Tip: If globally linked/published:
```bash
dep-scan <path-or-github-url>
# or
npx dep-scan <path-or-github-url>
```

### How it works
1) Resolve repo (local path or GitHub tarball)
2) Read `package.json`
3) Fetch latest versions from npm
4) Compare with requested ranges
5) Print console or write JSON/Markdown

### License
ISC
