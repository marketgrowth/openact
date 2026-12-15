// OpenAct's own Stylelint rule, beside the vendored Lumos plugin.
// - breakpoints: a `@media` width is one of Tailwind's. Lumos has the same rule,
//   but it reads the widths from its own Grid component, which this site does not
//   have. This rule reads them from the list below instead, so stylelint.lumos.mjs
//   stays byte-identical to upstream and is easy to update.
import stylelint from "stylelint";

const { createPlugin, utils } = stylelint;

const RULE = "openact/breakpoints";

// Tailwind CSS v4 default screens, in rem. Change these together with any
// `--breakpoint-*` override in src/styles/global.css.
const BREAKPOINTS = new Map([
  [40, "sm"],
  [48, "md"],
  [64, "lg"],
  [80, "xl"],
  [96, "2xl"],
]);

// Text that only looks like a length: comments, strings and unquoted URLs.
const ignored =
  /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)]*\)/gi;

// Widths in rem, so `48em` and `768px` match a `48rem` breakpoint.
const inRem = (value) =>
  parseFloat(value) / (value.toLowerCase().endsWith("px") ? 16 : 1);

// The widths a `@media` prelude tests, as written.
const mediaWidths = (params) =>
  (params.replace(ignored, " ").match(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g) ?? [])
    .filter((condition) =>
      /(?<![\w-])((min|max)-)?width(?![\w-])/i.test(condition),
    )
    .flatMap(
      (condition) =>
        condition.match(/(?<![\w.-])(\d*\.)?\d+(rem|em|px)/gi) ?? [],
    )
    // The 1px in `calc(48rem - 1px)` is not a breakpoint.
    .filter((value) => !/^(0*\.)?[01]px$/i.test(value));

const allowed = [...BREAKPOINTS]
  .map(([width, name]) => `${width}rem (${name})`)
  .join(", ");

const messages = utils.ruleMessages(RULE, {
  rejected: (found) =>
    `Unusual screen-size breakpoint (${found}). Use one of Tailwind's: ${allowed}`,
});

const rule = (enabled) => (root, result) => {
  if (!enabled) return;

  root.walkAtRules((node) => {
    if (node.name.toLowerCase() !== "media") return;
    const found = mediaWidths(node.params).filter(
      (value) => !BREAKPOINTS.has(inRem(value)),
    );
    if (found.length === 0) return;

    utils.report({
      ruleName: RULE,
      result,
      node,
      message: messages.rejected([...new Set(found)].join(", ")),
    });
  });
};

rule.ruleName = RULE;
rule.messages = messages;

export default [createPlugin(RULE, rule)];
