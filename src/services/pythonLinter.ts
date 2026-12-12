export interface LintDiagnostic {
  line: number;
  startCol: number;
  endCol: number;
  severity: "error" | "warning";
  message: string;
  code: string;
}

/**
 * Fast, 0-token real-time Python linter for Monaco squiggles & the Problems tab.
 * Catches common syntax and beginner mistakes instantly as the student types—no AI required.
 */
export function lintPythonCode(code: string): LintDiagnostic[] {
  const diagnostics: LintDiagnostic[] = [];
  const lines = code.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const lineNum = i + 1;
    // Strip trailing comment for structural checks (naive quote-safe enough for CS1/CS2)
    const noComment = raw.replace(/#.*$/, "");
    const trimmed = noComment.trim();
    if (!trimmed) continue;

    // 1. Mixed tabs & spaces
    if (/^\t+ +|^ +\t+/.test(raw)) {
      diagnostics.push({
        line: lineNum,
        startCol: 1,
        endCol: raw.length + 1,
        severity: "error",
        message: "Mixed tabs and spaces in indentation. Use 4 spaces consistently.",
        code: "PY-INDENT",
      });
    }

    // 2. Missing colon on block headers
    if (
      /^(def|class|if|elif|else|while|for|try|except|finally)\b/.test(trimmed) &&
      !trimmed.endsWith(":") &&
      !trimmed.endsWith("\\") &&
      !trimmed.includes("):") // allow single-line edge
    ) {
      // Only flag if parens on this line are balanced (avoid false positives on multiline defs)
      const opens = (trimmed.match(/\(/g) ?? []).length;
      const closes = (trimmed.match(/\)/g) ?? []).length;
      if (opens === closes) {
        diagnostics.push({
          line: lineNum,
          startCol: Math.max(1, raw.length),
          endCol: raw.length + 1,
          severity: "error",
          message: `Expected ':' at the end of '${trimmed.split(/\s+/)[0]}' statement.`,
          code: "PY-COLON",
        });
      }
    }

    // 3. Single '=' inside if / elif / while condition instead of '=='
    const condMatch = trimmed.match(/^(?:if|elif|while)\s+(.+?):?\s*$/);
    if (condMatch) {
      const expr = condMatch[1];
      // Look for standalone '=' not part of ==, !=, <=, >=, :=
      const badEq = expr.match(/(?<![=!<>:])=(?!=)/);
      if (badEq && badEq.index !== undefined) {
        const col = raw.indexOf("=") + 1;
        diagnostics.push({
          line: lineNum,
          startCol: Math.max(1, col),
          endCol: Math.max(2, col + 1),
          severity: "error",
          message: "Use '==' to compare values inside an if/while condition (single '=' assigns).",
          code: "PY-ASSIGN-IN-COND",
        });
      }
    }

    // 4. JavaScript/Java boolean/null typos (true, false, null)
    const jsTypo = trimmed.match(/\b(true|false|null)\b/);
    if (jsTypo && !trimmed.startsWith('"') && !trimmed.startsWith("'")) {
      const word = jsTypo[1];
      const pyEquiv = word === "null" ? "None" : word === "true" ? "True" : "False";
      const col = raw.indexOf(word) + 1;
      diagnostics.push({
        line: lineNum,
        startCol: col,
        endCol: col + word.length,
        severity: "error",
        message: `In Python, write '${pyEquiv}' instead of '${word}'.`,
        code: "PY-KEYWORD-CASE",
      });
    }

    // 5. Unbalanced parentheses / brackets on a single line (heuristic)
    const pairs: [string, string][] = [
      ["(", ")"],
      ["[", "]"],
    ];
    for (const [open, close] of pairs) {
      const oCount = (noComment.match(new RegExp(`\\${open}`, "g")) ?? []).length;
      const cCount = (noComment.match(new RegExp(`\\${close}`, "g")) ?? []).length;
      if (cCount > oCount) {
        const col = raw.lastIndexOf(close) + 1;
        diagnostics.push({
          line: lineNum,
          startCol: Math.max(1, col),
          endCol: col + 1,
          severity: "error",
          message: `Unmatched '${close}' — missing opening '${open}'.`,
          code: "PY-BRACKET",
        });
      }
    }

    // 6. Float division '/' used for midpoint / index calculation
    if (/\bmid\s*=\s*\([^)]+\)\s*\/\s*2\b/.test(trimmed)) {
      const col = raw.indexOf("/") + 1;
      diagnostics.push({
        line: lineNum,
        startCol: col,
        endCol: col + 1,
        severity: "warning",
        message: "Use integer floor division '//' instead of '/' so 'mid' is an int, not a float.",
        code: "PY-FLOAT-DIV",
      });
    }
  }

  return diagnostics;
}

/**
 * Extracts classes, functions, self attributes, and local variables from the student's code
 * to feed Monaco's live Python autocomplete (0 tokens).
 */
export function extractPythonSymbols(code: string): {
  classes: string[];
  functions: string[];
  attributes: string[];
  variables: string[];
} {
  const classes = new Set<string>();
  const functions = new Set<string>();
  const attributes = new Set<string>(["value", "left", "right", "root"]);
  const variables = new Set<string>();

  for (const m of code.matchAll(/^\s*class\s+([A-Za-z_]\w*)/gm)) classes.add(m[1]);
  for (const m of code.matchAll(/^\s*def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/gm)) {
    functions.add(m[1]);
    for (const arg of m[2].split(",")) {
      const name = arg.trim().split("=")[0].trim();
      if (name && name !== "self") variables.add(name);
    }
  }
  for (const m of code.matchAll(/\bself\.([A-Za-z_]\w*)/g)) attributes.add(m[1]);
  for (const m of code.matchAll(/^\s*([A-Za-z_]\w*)\s*=/gm)) variables.add(m[1]);

  return {
    classes: Array.from(classes),
    functions: Array.from(functions),
    attributes: Array.from(attributes),
    variables: Array.from(variables),
  };
}
