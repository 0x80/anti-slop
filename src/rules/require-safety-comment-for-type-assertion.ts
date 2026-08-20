import { defineRule } from "@oxlint/plugins";

import type { ESTree, SourceCode } from "@oxlint/plugins";

type TypeAssertion = ESTree.TSAsExpression | ESTree.TSTypeAssertion;

const commentOwnerKinds = new Set([
  "ExpressionStatement",
  "PropertyDefinition",
  "ReturnStatement",
  "ThrowStatement",
  "VariableDeclaration",
]);

function isConstAssertion(node: TypeAssertion): boolean {
  return (
    node.typeAnnotation.type === "TSTypeReference" &&
    node.typeAnnotation.typeName.type === "Identifier" &&
    node.typeAnnotation.typeName.name === "const"
  );
}

function markerPattern(markers: readonly string[]): RegExp {
  const alternation = markers
    .map((marker) => marker.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`))
    .join("|");
  return new RegExp(String.raw`\b(?:${alternation})\s*:`, "u");
}

function hasSafetyComment(
  sourceCode: SourceCode,
  node: TypeAssertion,
  pattern: RegExp,
): boolean {
  let current: ESTree.Node = node;
  while (true) {
    if (
      sourceCode
        .getCommentsBefore(current)
        .some((comment) => comment.end <= node.start && pattern.test(comment.value))
    ) {
      return true;
    }
    if (commentOwnerKinds.has(current.type) || current.parent.type === "Program") return false;
    current = current.parent;
  }
}

/** Require every non-const type assertion to state the invariant TypeScript cannot express. */
export const requireSafetyCommentForTypeAssertionRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a nearby SAFETY comment for every TypeScript type assertion except const assertions.",
    },
    messages: {
      missingSafetyComment:
        "This type assertion has no `{{marker}}:` justification. State the checked invariant immediately before the assertion or its containing statement.",
    },
    schema: [
      {
        type: "object",
        properties: {
          markers: { type: "array", items: { type: "string" }, minItems: 1 },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ markers: ["SAFETY"] }],
  },
  createOnce(context) {
    /**
     * `createOnce` runs once for every file, while options are per-run, so the
     * configured markers have to be read inside the visitor. The pattern is
     * memoized on the resolved marker list so the regex is not rebuilt per node.
     */
    let cachedKey: string | null = null;
    let cachedMarkers: readonly string[] = ["SAFETY"];
    let cachedPattern = markerPattern(cachedMarkers);

    const resolveMarkers = (): readonly string[] => {
      const option = context.options?.[0];
      const configured =
        typeof option === "object" && option !== null && !Array.isArray(option)
          ? option.markers
          : undefined;
      if (!Array.isArray(configured)) return ["SAFETY"];
      const markers = configured.filter(
        (marker): marker is string => typeof marker === "string",
      );
      return markers.length > 0 ? markers : ["SAFETY"];
    };

    const checkAssertion = (node: TypeAssertion) => {
      if (isConstAssertion(node)) return;
      const markers = resolveMarkers();
      const key = markers.join("\u0000");
      if (key !== cachedKey) {
        cachedKey = key;
        cachedMarkers = markers;
        cachedPattern = markerPattern(markers);
      }
      if (hasSafetyComment(context.sourceCode, node, cachedPattern)) return;
      context.report({
        node,
        messageId: "missingSafetyComment",
        data: { marker: cachedMarkers[0] ?? "SAFETY" },
      });
    };

    return {
      TSAsExpression: checkAssertion,
      TSTypeAssertion: checkAssertion,
    };
  },
});
