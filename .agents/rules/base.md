## Project Overview

This repository builds prebuilt WASM binaries for tree-sitter language parsers. It's forked from [tree-sitter-wasms](https://github.com/Gregoor/tree-sitter-wasms) and maintained specifically for Repomix, including only the languages needed for that project.

**Important**: This is a fork. When creating PRs with `gh pr create`, make sure to target `repomix/tree-sitter-wasms`, not the upstream `Gregoor/tree-sitter-wasms`. The default repository is configured via `gh repo set-default` (stored in `.git/config`, local only).

The supported languages are defined in `package.json` as `devDependencies` starting with `tree-sitter-*` (excluding `tree-sitter-cli`).

## Commands

### Build

```bash
# Install the root CLI after npm ci
npm rebuild ./node_modules/tree-sitter-cli --ignore-scripts=false

# Only Swift needs its own CLI for grammar generation
npm run install-swift-cli

# Build a specific language (required argument)
npm run build <language>

# Examples:
npm run build javascript
npm run build rust
npm run build typescript
```

The build script accepts either short names (`javascript`) or full package names (`tree-sitter-javascript`).

### Test

After `npm ci`, install both CLIs as shown above and build every language before running `npm test`. The tests load each parser from `out/` with web-tree-sitter and check the syntax tree for a language-specific snippet. Add a snippet to `parsers.test.ts` for every new parser. Set `WASM_DIR` to test another directory, such as `package/out` after extracting the npm tarball.

### Lint

```bash
npm run lint              # Run all linters (biome, oxlint, tsc)
npm run lint-biome        # Biome formatter/linter with auto-fix
npm run lint-oxlint       # Oxlint with auto-fix
npm run lint-ts           # TypeScript type checking only (no emit)
```

## Architecture

### Build System

The build process is orchestrated by [build.ts](build.ts), which:

1. Takes a language name as a required CLI argument
2. Resolves the package path using `import.meta.resolve`
3. Runs `tree-sitter build --wasm` to generate WASM binaries (uses wasi-sdk, no emscripten required)
4. Outputs to the `out/` directory

### Language Categories

Languages are handled differently based on their source:

1. **Standard languages** (from npm): Built directly with `tree-sitter build --wasm`
   - Examples: c, c-sharp, cpp, css, go, java, javascript, python, ruby, rust

2. **Languages from GitHub** (require grammar generation):
   - `tree-sitter-dart`
   - `tree-sitter-solidity`
   - `tree-sitter-swift`
   - `tree-sitter-vue`

   These run `tree-sitter generate` first to create `grammar.json` before building WASM.

3. **Special cases**:
   - `tree-sitter-php`: Uses `subPath: "php"` (grammar is in php subdirectory)
   - `tree-sitter-typescript`: Builds two parsers - `typescript` and `tsx`

### CI/CD Architecture

GitHub Actions workflows ([.github/workflows/](.github/workflows/)) share a build matrix in `build.yml`:

1. **Setup job**: Extracts language list from `package.json` dynamically
2. **Build job**: Runs in parallel for each language, uploads WASM artifacts
3. **CI**: Downloads all artifacts and runs `npm test` on the Node.js version in `.tool-versions` and on Node.js 24, where a Swift lexer larger than the current one can abort the process.
4. **Publishing**: Packs the artifacts and tests the unpacked tarball. Only the publish job has OIDC access. It verifies the tarball SHA-256 before publishing.

CI, autofix, Pinact and CodeQL run on Blacksmith (4 vCPUs, Ubuntu 26.04). Only `ci.yml` passes the Blacksmith runner to `build.yml`.

All release jobs in `build-and-publish.yml` stay on GitHub-hosted runners, including the shared build jobs that default to `ubuntu-latest`. npm rejected provenance from a self-hosted Blacksmith runner during a previous release (see [#10](https://github.com/repomix/tree-sitter-wasms/pull/10)).

### npm Configuration

The project uses npm with special configuration in [.npmrc](.npmrc):

- `ignore-scripts=true`: Prevents native module builds (only WASM needed)
- `legacy-peer-deps=true`: Resolves tree-sitter version conflicts between packages

Some tree-sitter packages are installed from GitHub and have peer dependency conflicts, but this doesn't affect WASM builds.

## Node.js and TypeScript

- **Node.js**: Version 26.15.1 (specified in `.tool-versions`)
- **TypeScript**: Version 7 for Node.js 26 with ES2024 target and `nodenext` module resolution
- Node.js runs the ESM build script directly with `node build.ts <language>`.
