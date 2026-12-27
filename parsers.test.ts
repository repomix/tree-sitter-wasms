import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { Language, Parser } from "web-tree-sitter";
import manifest from "./package.json" with { type: "json" };

const snippets: Record<string, [source: string, nodeType: string]> = {
	c: ["int square(int x) { return x * x; }", "function_definition"],
	c_sharp: [
		"class Counter { public int Count { get; set; } }",
		"property_declaration",
	],
	cpp: [
		"template<typename T> T square(T x) { return x * x; }",
		"template_declaration",
	],
	css: [".card { padding: 1rem; }", "rule_set"],
	dart: ["int square(int x) => x * x;", "function_signature"],
	elixir: ["Enum.map(items, fn x -> x * 2 end)", "anonymous_function"],
	go: [
		"package math\nfunc Square(x int) int { return x * x }\n",
		"function_declaration",
	],
	java: [
		"class Counter { int count() throws Exception { return 1; } }",
		"method_declaration",
	],
	javascript: [
		"export function square(x) { return x ** 2; }",
		"function_declaration",
	],
	kotlin: ["fun square(x: Int): Int = x * x\n", "function_declaration"],
	lua: ["local function square(x) return x * x end", "function_declaration"],
	php: ["<?php function square($x) { return $x * $x; }", "function_definition"],
	python: ["def square(x):\n    return x ** 2\n", "function_definition"],
	ruby: ["def square(x)\n  x * x\nend\n", "method"],
	rust: ["fn square(x: i32) -> i32 { x * x }", "function_item"],
	solidity: ["contract Counter { uint public count; }", "contract_declaration"],
	swift: [
		"func square(_ x: Int) -> Int { return x * x }",
		"function_declaration",
	],
	tsx: ["const Card = (title: string) => <div>{title}</div>;", "jsx_element"],
	typescript: ["const count = <number>value;", "type_assertion"],
	vue: ["<template><p>{{ message }}</p></template>", "template_element"],
};

const dir = process.env.WASM_DIR ?? "out";
const languages = Object.keys(manifest.devDependencies)
	.filter(
		(name) => name.startsWith("tree-sitter-") && name !== "tree-sitter-cli",
	)
	.map((name) => name.slice("tree-sitter-".length))
	.flatMap((name) =>
		name === "typescript"
			? ["typescript", "tsx"]
			: [name === "c-sharp" ? "c_sharp" : name],
	);

const filename = (language: string) => `tree-sitter-${language}.wasm`;

test("every snippet has a grammar in package.json", () => {
	for (const language of Object.keys(snippets)) {
		assert.ok(
			languages.includes(language),
			`${language} has a snippet but no grammar in package.json`,
		);
	}
});

test("no unexpected WASM files", () => {
	const expected = new Set(languages.map(filename));
	for (const file of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
		if (file.endsWith(".wasm"))
			assert.ok(expected.has(file), `Unexpected parser: ${file}`);
	}
});

await Parser.init();

// V8 optimizes the Swift lexer in the background after a few dozen characters.
// On Node.js 24 a slightly larger lexer runs out of memory there and aborts the
// process, which fails this file. See https://github.com/nodejs/node/issues/68104
test("the Swift lexer survives V8's optimizing compiler", async (t) => {
	const parser = new Parser();
	t.after(() => parser.delete());
	parser.setLanguage(await Language.load(join(dir, filename("swift"))));
	const tree = parser.parse(`${snippets.swift[0]}\n`.repeat(100));
	assert.ok(tree);
	t.after(() => tree.delete());
	assert.ok(!tree.rootNode.hasError);
});

for (const language of languages) {
	test(language, async (t) => {
		const snippet = snippets[language];
		assert.ok(snippet, `Missing snippet for ${language}`);
		const [source, nodeType] = snippet;
		const grammar = await Language.load(join(dir, filename(language)));
		// C++ and TypeScript also accept the C and JavaScript snippets.
		if (language === "c" || language === "javascript") {
			assert.equal(grammar.name, language);
		}
		const parser = new Parser();
		t.after(() => parser.delete());
		parser.setLanguage(grammar);
		const tree = parser.parse(source);
		assert.ok(tree);
		t.after(() => tree.delete());
		const root = tree.rootNode;
		assert.ok(!root.hasError, `${language}: ${root}`);
		assert.ok(
			root.descendantsOfType(nodeType).length,
			`${language}: expected ${nodeType} in ${root}`,
		);
	});
}
