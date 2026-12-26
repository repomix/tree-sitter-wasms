# @repomix/tree-sitter-wasms

Prebuilt WASM binaries for tree-sitter's language parsers.

Forked from [tree-sitter-wasms](https://github.com/Gregoor/tree-sitter-wasms) to include only the languages needed for Repomix.

**NPM Package**: https://www.npmjs.com/package/@repomix/tree-sitter-wasms

## Installation

```bash
pnpm add @repomix/tree-sitter-wasms
# or
yarn add @repomix/tree-sitter-wasms
# or
npm install @repomix/tree-sitter-wasms
```

## Usage

Install `web-tree-sitter` alongside this package (`npm install web-tree-sitter`). In a Node.js ES module, resolve the parser file and load it by path.

```js
import { fileURLToPath } from "node:url";
import { Language, Parser } from "web-tree-sitter";

await Parser.init();
const rustPath = fileURLToPath(
	import.meta.resolve("@repomix/tree-sitter-wasms/out/tree-sitter-rust.wasm"),
);
const parser = new Parser();
parser.setLanguage(await Language.load(rustPath));

const tree = parser.parse('fn main() { println!("Hello!"); }');
console.log(tree.rootNode.firstNamedChild.type); // function_item
tree.delete();
parser.delete();
```

## Supported Languages

This package includes WASM binaries for tree-sitter language parsers listed in [package.json](./package.json) `devDependencies` (packages starting with `tree-sitter-`).

You can also browse all available WASM files at https://unpkg.com/browse/@repomix/tree-sitter-wasms@latest/out/
