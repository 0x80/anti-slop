import { RuleTester } from "oxlint/plugins-dev";

import { noForbiddenTermInSymbolNamesRule } from "./no-shape-in-symbol-names.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const error = { messageId: "forbiddenSymbolName" };

tester.run("anti-slop/no-shape-in-symbol-names", noForbiddenTermInSymbolNamesRule, {
	valid: [
		/**
		 * Reading a member a third party named. `zod`'s `.shape` is the standing
		 * example: the author cannot rename it, so reporting it has no fix.
		 */
		"declare const schema: ExternalSchema; const field = schema.shape.id;",
		"declare const outer: External; const value = outer.inner.shape;",
		"declare const schema: ExternalSchema; schema.shape.id.parse('x');",
		"const owner = { id: 1 }; const value = owner.id;",
	],
	invalid: [
		{ code: "const shape = 1;", errors: [error] },
		{ code: "function shapeOf() {}", errors: [error] },
		{ code: "type PayloadShape = { id: string };", errors: [error] },
		/** A type literal's own key is a name this file chose, so it stays reported. */
		{ code: "type Payload = { shape: string };", errors: [error] },
		/** Computed access reads a value this file named, so it stays reported. */
		{
			code: "declare const o: External; const shape = 'x'; const v = o[shape];",
			errors: 2,
		},
	],
});
