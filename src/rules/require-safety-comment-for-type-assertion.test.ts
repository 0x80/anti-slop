import { RuleTester } from "oxlint/plugins-dev";

import { requireSafetyCommentForTypeAssertionRule } from "./require-safety-comment-for-type-assertion.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

tester.run(
	"anti-slop/require-safety-comment-for-type-assertion (custom markers)",
	requireSafetyCommentForTypeAssertionRule,
	{
		valid: [
			{
				code: "declare const value: unknown;\n// INVARIANT: the caller already parsed this\nconst typed = value as string;",
				options: [{ markers: ["INVARIANT"] }],
			},
			{
				code: "declare const value: unknown;\n// SAFETY: still accepted when listed\nconst typed = value as string;",
				options: [{ markers: ["INVARIANT", "SAFETY"] }],
			},
		],
		invalid: [
			{
				/** The default marker no longer satisfies a rule configured for another. */
				code: "declare const value: unknown;\n// SAFETY: not the configured marker\nconst typed = value as string;",
				options: [{ markers: ["INVARIANT"] }],
				errors: [{ messageId: "missingSafetyComment" }],
			},
		],
	},
);

const error = { messageId: "missingSafetyComment" };

tester.run(
  "anti-slop/require-safety-comment-for-type-assertion",
  requireSafetyCommentForTypeAssertionRule,
  {
    valid: [
      "const values = [1, 2] as const;",
      "const value = <const>{ id: 'one' };",
      "// SAFETY: The parser established the UserId invariant.\nconst id = value as UserId;",
      "function parse(): UserId {\n// SAFETY: Validation above established the UserId invariant.\nreturn value as UserId;\n}",
      "const id = /* SAFETY: Validation established the invariant. */ value as UserId;",
    ],
    invalid: [
      { code: "const id = value as UserId;", errors: [error] },
      { code: "const id = <UserId>value;", errors: [error] },
      { code: "const id = value as UserId; // SAFETY: Too late.", errors: [error] },
      {
        code: "// This cast seems fine.\nconst id = value as UserId;",
        errors: [error],
      },
    ],
  },
);
