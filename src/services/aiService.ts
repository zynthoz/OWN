import type {
  Assignment,
  DissectSession,
  ExecutionResult,
  MutationChallenge,
  PinpointChallenge,
  PlayComputerChallenge,
  RemediationHint,
  SerializedCustomAssignment,
  TraceFrame,
} from "../types/own";

const GEMINI_MODEL = "gemini-3.5-flash-lite";

function getEffectiveApiKey(userApiKey?: string): string {
  const envKey = (import.meta.env?.VITE_GEMINI_API_KEY as string | undefined) ?? "";
  return (userApiKey?.trim() || envKey.trim());
}

/**
 * 0-token deterministic Play Computer challenge derived directly from Pyodide's sys.settrace() frames.
 */
function buildPlayComputerChallenge(
  assignment: Assignment,
  code: string,
  trace: TraceFrame[],
): PlayComputerChallenge {
  const lines = code.split("\n");
  // Prefer a frame inside the main algorithm with meaningful locals
  const interestingFrames = trace.filter((f) => {
    const keys = Object.keys(f.locals);
    return keys.length > 0 && f.func !== "__init__";
  });

  if (interestingFrames.length > 0) {
    const chosen = interestingFrames[Math.min(interestingFrames.length - 1, Math.floor(interestingFrames.length / 2))];
    const preferredOrder = ["current", "mid", "low", "high", "value", "target"];
    const varName =
      preferredOrder.find((k) => k in chosen.locals) ?? Object.keys(chosen.locals)[0];
    const correctVal = chosen.locals[varName];

    // Collect distinct distractor values from other frames or sensible defaults
    const distractors = new Set<string>();
    for (const f of trace) {
      for (const v of Object.values(f.locals)) {
        if (v !== correctVal && distractors.size < 2) distractors.add(v);
      }
    }
    const fallbacks =
      assignment.id === "bst"
        ? ["None", "Node(8)", "Node(5)", "Node(12)", "4"]
        : ["0", "3", "5", "6", "-1"];
    for (const fb of fallbacks) {
      if (fb !== correctVal && distractors.size < 2) distractors.add(fb);
    }

    const choices = [correctVal, ...Array.from(distractors)].sort();
    return {
      kind: "play-computer",
      id: "dissect-play-computer",
      conceptTag: assignment.id === "bst" ? "Traversal state" : "Loop bounds",
      blindSpotId: assignment.id === "bst" ? "traversal-ref" : "loop-bounds",
      prompt: `During "${assignment.traceDescription}", execution pauses at line ${chosen.line} (step ${chosen.step}). What does \`${varName}\` hold right before this line executes?`,
      focusLine: chosen.line,
      traceSnapshot: chosen,
      variableName: varName,
      choices,
      correctChoice: correctVal,
      explanation: `At step ${chosen.step} on line ${chosen.line}, \`${varName}\` evaluates to ${correctVal}.`,
    };
  }

  // Fallback synthetic snapshot if student code hasn't produced frames yet
  const loopLine =
    Math.max(
      1,
      lines.findIndex((l) => /\bwhile\b/.test(l)) + 1,
    ) || 1;
  const isBst = assignment.id === "bst";
  return {
    kind: "play-computer",
    id: "dissect-play-computer",
    conceptTag: isBst ? "Traversal state" : "Loop bounds",
    blindSpotId: isBst ? "traversal-ref" : "loop-bounds",
    prompt: isBst
      ? "After inserting 8 and 5, when inserting 4 and reaching the while loop on line " +
        loopLine +
        ", what does `current` reference on the first iteration?"
      : "On the first iteration of the while loop for [2, 5, 8, 12, 16, 23, 38], what index does `mid` evaluate to?",
    focusLine: loopLine,
    traceSnapshot: {
      step: 1,
      line: loopLine,
      func: isBst ? "insert" : "binary_search",
      locals: isBst ? { value: "4", current: "?" } : { low: "0", high: "6", mid: "?" },
    },
    variableName: isBst ? "current" : "mid",
    choices: isBst ? ["Node(8)", "Node(5)", "None"] : ["2", "3", "4"],
    correctChoice: isBst ? "Node(8)" : "3",
    explanation: isBst
      ? "Traversal always begins at `self.root`, which is Node(8)."
      : "`(0 + 6) // 2` evaluates to index `3` (value 12).",
  };
}

/**
 * 0-token deterministic analyzer for Pinpoint + "What If?" Mutation + 3 progressive hints
 * grounded in the student's actual line numbers.
 */
function buildDeterministicDissect(
  assignment: Assignment,
  code: string,
  trace: TraceFrame[],
): DissectSession {
  const lines = code.split("\n");
  const playComputer = buildPlayComputerChallenge(assignment, code, trace);

  const findLine = (regex: RegExp, fallback: number): number => {
    const idx = lines.findIndex((l) => regex.test(l));
    return idx >= 0 ? idx + 1 : Math.min(fallback, lines.length);
  };

  if (assignment.id === "bst") {
    const whileLine = findLine(/while\s+current/, 15);
    const attachOrMoveLine = findLine(/current\.(left|right)\s*=/, findLine(/current\s*=\s*current\.(left|right)/, whileLine + 2));
    const cmpLine = findLine(/value\s*<\s*current\.value/, whileLine + 1);
    const originalCmp = lines[cmpLine - 1] ?? "            if value < current.value:";
    const mutatedCmp = originalCmp.includes("<")
      ? originalCmp.replace("<", ">")
      : originalCmp + "  # inverted";

    const pinpoint: PinpointChallenge = {
      kind: "pinpoint",
      id: "dissect-pinpoint",
      conceptTag: "Traversal references",
      blindSpotId: "traversal-ref",
      prompt:
        "Click the exact line in your `insert` method where the tree pointer actually attaches a new node (or advances `current` to a child).",
      validLines: [attachOrMoveLine, findLine(/self\.root\s*=\s*Node/, 13)].filter(
        (v, i, a) => v > 0 && a.indexOf(v) === i,
      ),
      focusRange: [Math.max(1, whileLine - 2), Math.min(lines.length, whileLine + 8)],
      explanation: `Line ${attachOrMoveLine} controls how your traversal links or advances to the child reference.`,
    };

    const mutation: MutationChallenge = {
      kind: "mutation",
      id: "dissect-mutation",
      conceptTag: "BST ordering invariant",
      blindSpotId: "null-base-case",
      prompt: `What breaks if we flip the comparison on line ${cmpLine}?`,
      targetLine: cmpLine,
      originalLine: originalCmp,
      mutatedLine: mutatedCmp,
      choices: [
        { id: "a", text: "Smaller values get placed on the right branch, breaking BST ordering and search" },
        { id: "b", text: "The root node is never initialized for an empty tree" },
        { id: "c", text: "Nothing breaks—BSTs work identically either way" },
      ],
      correctChoiceId: "a",
      explanation:
        "Flipping `<` to `>` mirrors the tree, so `contains()` searching left for smaller values will miss inserted keys.",
    };

    const remediationHints: RemediationHint[] = [
      {
        tier: "Hint 1 · Nudge",
        text: "Before moving `current` to `current.left` or `current.right`, ask: what if that child slot is currently `None`?",
      },
      {
        tier: "Hint 2 · Direction",
        text: "Reassigning `current = current.left` only moves a local variable. To mutate the tree, assign `current.left = Node(value)` while `current` still points at the parent.",
      },
      {
        tier: "Hint 3 · Logic breakdown",
        text: "Inside each branch: if `current.left is None`, attach `Node(value)` and `return`; otherwise advance `current = current.left`. Mirror for `right` (and return early on duplicates).",
      },
    ];

    return {
      source: "deterministic",
      tokensUsed: 0,
      challenges: [playComputer, pinpoint, mutation],
      remediationHints,
      focusLines: [whileLine, cmpLine, attachOrMoveLine],
    };
  }

  // Binary Search deterministic dissection
  const whileLine = findLine(/while\s+low/, 6);
  const midLine = findLine(/mid\s*=/, whileLine + 1);
  const updateLine = findLine(/low\s*=\s*mid/, whileLine + 4);
  const originalWhile = lines[whileLine - 1] ?? "    while low <= high:";
  const mutatedWhile = originalWhile.includes("<=")
    ? originalWhile.replace("<=", "<")
    : originalWhile.replace("<", "<=");

  const pinpoint: PinpointChallenge = {
    kind: "pinpoint",
    id: "dissect-pinpoint",
    conceptTag: "Loop bounds",
    blindSpotId: "loop-bounds",
    prompt:
      "Click the exact line in your code that decides whether a 1-element slice (`low == high`) still gets inspected.",
    validLines: [whileLine],
    focusRange: [Math.max(1, whileLine - 2), Math.min(lines.length, whileLine + 6)],
    explanation: `Line ${whileLine} defines the loop guard—\`low <= high\` is required when \`high\` is inclusive.`,
  };

  const mutation: MutationChallenge = {
    kind: "mutation",
    id: "dissect-mutation",
    conceptTag: "Boundary termination",
    blindSpotId: "loop-bounds",
    prompt: `What happens if we change line ${whileLine} as shown in the diff?`,
    targetLine: whileLine,
    originalLine: originalWhile,
    mutatedLine: mutatedWhile,
    choices: [
      {
        id: "a",
        text: originalWhile.includes("<=")
          ? "The loop exits early when low == high, missing single-element slices and edge targets"
          : "The loop now inspects the final element when low == high, fixing the off-by-one skip",
      },
      { id: "b", text: "It causes an immediate SyntaxError before running" },
      { id: "c", text: "It halves the memory usage of the input array" },
    ],
    correctChoiceId: "a",
    explanation:
      "With `high = len(nums) - 1`, both endpoints are inclusive—so `low <= high` is necessary to inspect the final candidate.",
  };

  const remediationHints: RemediationHint[] = [
    {
      tier: "Hint 1 · Nudge",
      text: "Trace what happens on a 1-element list `[9]` where `low = 0` and `high = 0`.",
    },
    {
      tier: "Hint 2 · Direction",
      text: "Check two things: does the loop run when `low == high`, and does every branch strictly exclude `mid`?",
    },
    {
      tier: "Hint 3 · Logic breakdown",
      text: "Use `while low <= high:`, set `low = mid + 1` when `nums[mid] < target`, and `high = mid - 1` when `nums[mid] > target`.",
    },
  ];

  return {
    source: "deterministic",
    tokensUsed: 0,
    challenges: [playComputer, pinpoint, mutation],
    remediationHints,
    focusLines: [whileLine, midLine, updateLine],
  };
}

/**
 * Generates a Dissect + Remediation session using at most 1 single compact JSON LLM call.
 * Automatically falls back to deterministic 0-token generation if no API key is set or the call fails.
 */
export async function generateDissectSession(
  assignment: Assignment,
  code: string,
  execution: ExecutionResult | null,
  userApiKey?: string,
): Promise<DissectSession> {
  const trace = execution?.trace ?? [];
  const fallback = buildDeterministicDissect(assignment, code, trace);
  const apiKey = getEffectiveApiKey(userApiKey);
  if (!apiKey) return fallback;

  const numberedCode = code
    .split("\n")
    .map((l, i) => `${i + 1}: ${l}`)
    .join("\n");

  const objectives = assignment.steps.map((s) => s.learningObjective).join("; ");
  const prompt = `You are OWN, a coding competency verifier. Analyze this student's Python code against objectives: ${objectives}.
Return ONLY valid JSON with this exact schema (keep strings short):
{
  "pinpoint": { "prompt": string, "validLines": number[], "explanation": string, "conceptTag": string },
  "mutation": { "targetLine": number, "mutatedLine": string, "prompt": string, "choices": [{"id":"a","text":string},{"id":"b","text":string},{"id":"c","text":string}], "correctChoiceId": "a"|"b"|"c", "explanation": string, "conceptTag": string },
  "hints": [string, string, string]
}
Code:
${numberedCode}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: 450,
            temperature: 0.2,
          },
        }),
      },
    );

    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: { totalTokenCount?: number };
    };

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return fallback;

    const parsed = JSON.parse(rawText) as {
      pinpoint?: { prompt: string; validLines: number[]; explanation: string; conceptTag: string };
      mutation?: {
        targetLine: number;
        mutatedLine: string;
        prompt: string;
        choices: { id: string; text: string }[];
        correctChoiceId: string;
        explanation: string;
        conceptTag: string;
      };
      hints?: string[];
    };

    const codeLines = code.split("\n");
    const defaultBlindSpot = assignment.id === "bst" ? "traversal-ref" : "loop-bounds";
    const playComputer = buildPlayComputerChallenge(assignment, code, trace);

    const pinpoint: PinpointChallenge =
      parsed.pinpoint && Array.isArray(parsed.pinpoint.validLines) && parsed.pinpoint.validLines.length > 0
        ? {
            kind: "pinpoint",
            id: "dissect-pinpoint",
            conceptTag: parsed.pinpoint.conceptTag || "Core logic",
            blindSpotId: defaultBlindSpot,
            prompt: parsed.pinpoint.prompt,
            validLines: parsed.pinpoint.validLines.filter((n) => n >= 1 && n <= codeLines.length),
            focusRange: [1, codeLines.length],
            explanation: parsed.pinpoint.explanation,
          }
        : (fallback.challenges[1] as PinpointChallenge);

    const mutTarget = parsed.mutation?.targetLine ?? 1;
    const mutation: MutationChallenge =
      parsed.mutation &&
      mutTarget >= 1 &&
      mutTarget <= codeLines.length &&
      Array.isArray(parsed.mutation.choices) &&
      parsed.mutation.choices.length >= 2
        ? {
            kind: "mutation",
            id: "dissect-mutation",
            conceptTag: parsed.mutation.conceptTag || "Edge behavior",
            blindSpotId: defaultBlindSpot,
            prompt: parsed.mutation.prompt,
            targetLine: mutTarget,
            originalLine: codeLines[mutTarget - 1],
            mutatedLine: parsed.mutation.mutatedLine,
            choices: parsed.mutation.choices,
            correctChoiceId: parsed.mutation.correctChoiceId,
            explanation: parsed.mutation.explanation,
          }
        : (fallback.challenges[2] as MutationChallenge);

    const hints: RemediationHint[] =
      Array.isArray(parsed.hints) && parsed.hints.length === 3
        ? [
            { tier: "Hint 1 · Nudge", text: parsed.hints[0] },
            { tier: "Hint 2 · Direction", text: parsed.hints[1] },
            { tier: "Hint 3 · Logic breakdown", text: parsed.hints[2] },
          ]
        : fallback.remediationHints;

    return {
      source: "llm",
      tokensUsed: data.usageMetadata?.totalTokenCount ?? 380,
      challenges: [playComputer, pinpoint, mutation],
      remediationHints: hints,
      focusLines: Array.from(new Set([...pinpoint.validLines, mutation.targetLine])),
    };
  } catch {
    return fallback;
  }
}

/**
 * 4-Level Instructional Policy Socratic Mentor:
 * - Level 1 (Questioning): retrieval question only, no explanation
 * - Level 2 (Conceptual Direction): point toward the underlying concept
 * - Level 3 (Scaffolding): pseudocode / fill-in-the-blank pattern (never full solution)
 * - Level 4 (Explicit Explanation): worked explanation + required active application check
 */
export async function askSocraticMentor(params: {
  assignment: Assignment;
  stepTitle: string;
  stepBrief: string;
  code: string;
  failingTest?: string;
  recentTurns: { role: "user" | "assistant"; text: string }[];
  question: string;
  userApiKey?: string;
  assistanceLevel?: 1 | 2 | 3 | 4;
  confirmedBlindSpots?: string[];
  revealedGuideLevel?: number;
  attemptsOnStep?: number;
}): Promise<{ reply: string; tokensUsed: number; source: "llm" | "deterministic"; level: 1 | 2 | 3 | 4 }> {
  const level: 1 | 2 | 3 | 4 =
    params.assistanceLevel ??
    (Math.min(4, Math.max(1, Math.floor(params.recentTurns.length / 2) + 1)) as 1 | 2 | 3 | 4);
  const apiKey = getEffectiveApiKey(params.userApiKey);
  const fallbackReply = buildDeterministicSocraticReply(
    params.assignment,
    params.stepBrief,
    params.code,
    params.question,
    level,
  );

  if (!apiKey) {
    return { reply: fallbackReply, tokensUsed: 0, source: "deterministic", level };
  }

  const recent = params.recentTurns
    .slice(-4)
    .map((t) => `${t.role === "user" ? "Student" : "OWN"}: ${t.text}`)
    .join("\n");

  const numberedCode = params.code
    .slice(0, 1800)
    .split("\n")
    .map((l, i) => `${i + 1}: ${l}`)
    .join("\n");

  const policyInstruction =
    level === 1
      ? "POLICY LEVEL 1 (Questioning): For algorithm-solving help, ask 1 concise retrieval question grounded in their actual code rather than giving the answer."
      : level === 2
        ? "POLICY LEVEL 2 (Conceptual Direction): Point toward the exact concept in their code in 1-2 sentences, ending with a short prompt."
        : level === 3
          ? "POLICY LEVEL 3 (Scaffolding): Give a brief pseudocode or 2-line fill-in-the-blank (___) pattern. Never give the complete solution."
          : "POLICY LEVEL 4 (Explicit Explanation + Active Check): Give a clear 2-3 sentence explanation referencing their code (still no full copy-paste solution), followed by 1 quick check-for-understanding question.";

  const prompt = `You are OWN, a programming tutor helping a student with their actual Python code.
CRITICAL RULES:
1. ALWAYS directly answer the student's exact question first, referencing their actual code lines when relevant.
2. If they ask how to test their code in the Terminal REPL (which already has their file loaded), give them the exact 1-line Python command to run in the TERMINAL tab (e.g. \`bst = BinarySearchTree(); bst.insert(8); bst.root.value\`).
3. Only apply the Socratic policy below when guiding them to solve the assignment logic itself — NEVER ignore their question with a generic canned hint, and NEVER write the full assignment solution.
${policyInstruction}

Assignment: ${params.assignment.title} | Step: ${params.stepTitle}
Attempts: ${params.attemptsOnStep ?? 0} | Guide level revealed: ${params.revealedGuideLevel ?? 0}/3
Confirmed blind spots: ${params.confirmedBlindSpots?.join(", ") || "None"}
Failing test: ${params.failingTest ?? "None"}
Student's current code:
${numberedCode}
${recent ? `Recent conversation:\n${recent}\n` : ""}Student question: ${params.question}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: 260,
            temperature: 0.35,
          },
        }),
      },
    );
    if (!res.ok) {
      console.warn("[OWN AI] Gemini request failed:", res.status, await res.text().catch(() => ""));
      return { reply: fallbackReply, tokensUsed: 0, source: "deterministic", level };
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: { totalTokenCount?: number };
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) return { reply: fallbackReply, tokensUsed: 0, source: "deterministic", level };
    return {
      reply: text,
      tokensUsed: data.usageMetadata?.totalTokenCount ?? 220,
      source: "llm",
      level,
    };
  } catch (err) {
    console.warn("[OWN AI] Network error:", err);
    return { reply: fallbackReply, tokensUsed: 0, source: "deterministic", level };
  }
}

function buildDeterministicSocraticReply(
  assignment: Assignment,
  stepBrief: string,
  code: string,
  question: string,
  level: 1 | 2 | 3 | 4 = 1,
): string {
  const q = question.toLowerCase();
  const isBst = assignment.id === "bst";
  const codeLines = code.split("\n");

  // 1. Direct tooling / Terminal REPL questions — answer concretely right away!
  if (/(terminal|console|repl|run it|run my|try it|test it|call it|print|command)/.test(q)) {
    if (isBst) {
      return "Open the **TERMINAL** tab below the editor (your `binary_tree.py` file is already loaded) and run:\n`bst = BinarySearchTree(); bst.insert(8); bst.insert(5); bst.insert(12); (bst.root.value, bst.root.left.value, bst.root.right.value)`\nYou can also call `bst.contains(5)` the same way.";
    }
    return "Open the **TERMINAL** tab below the editor (your `binary_search.py` file is already loaded) and run:\n`binary_search([2, 5, 8, 12, 16, 23, 38], 23)`\nPress Enter to see the returned index live.";
  }

  // 2. Specific line-number question (e.g., "what does line 18 do?")
  const lineMatch = q.match(/\bline\s+(\d+)\b/);
  if (lineMatch) {
    const ln = Number(lineMatch[1]);
    const text = codeLines[ln - 1]?.trim();
    if (text) {
      return `Line ${ln} in your code is \`${text}\`. Trace what values the variables on that line hold on your failing input — does it mutate the structure or only update a local variable?`;
    }
  }

  // 3. Code-inspection questions ("already written", "check my code", "what's wrong with my code")
  if (/(already|written|my code|check my|wrong with)/.test(q)) {
    if (isBst) {
      const hasRoot = /self\.root\s*=\s*Node\(/.test(code);
      const hasAttach = /current\.(left|right)\s*=\s*Node\(/.test(code);
      const hasDup = /value\s*==\s*current\.value/.test(code);
      const hasContains = /def contains[\s\S]*return True/.test(code);
      const missing: string[] = [];
      if (!hasRoot) missing.push("setting `self.root = Node(value)` when empty");
      if (!hasAttach) missing.push("attaching `current.left = Node(value)` / `current.right = Node(value)`");
      if (!hasDup) missing.push("returning early on duplicates (`value == current.value`)");
      if (!hasContains) missing.push("implementing `contains(value)`");
      if (missing.length === 0) {
        return "Looking at your code, all core pieces (`self.root`, child attachment, duplicate guard, and `contains`) are present! Click **Run** to verify all tests, or test custom inputs in the **TERMINAL** tab.";
      }
      return `Looking at your current code, it still looks like you're missing: ${missing[0]}. Try clicking **Run** to see which exact check fails and trace it step-by-step.`;
    }
    const hasInclusive = /while\s+low\s*<=\s*high/.test(code);
    const hasShrink = /low\s*=\s*mid\s*\+\s*1/.test(code) && /high\s*=\s*mid\s*-\s*1/.test(code);
    if (hasInclusive && hasShrink) {
      return "Your code has inclusive bounds (`low <= high`) and strict shrinking (`mid + 1` / `mid - 1`). Click **Run** to verify all edge cases or test custom arrays in the **TERMINAL** tab.";
    }
    return `Looking at your code: ${!hasInclusive ? "check whether your `while` loop uses `low <= high` (inclusive)" : "check whether both branches exclude `mid` with `mid + 1` and `mid - 1`"}.`;
  }

  // 4. Policy-leveled conceptual guidance
  if (level === 1) {
    if (isBst) {
      return "When you move `current` to `current.left`, are you modifying the tree object itself, or only changing which node your local variable points to?";
    }
    return "When `low` and `high` are equal (1 element left), what does your `while` condition evaluate to right now?";
  }

  if (level === 2) {
    if (isBst) {
      return "Focus on the difference between reassigning a local variable (`current = ...`) versus mutating an attribute on a node (`current.left = ...`). Which one permanently changes the tree?";
    }
    return "Think about your loop invariant: if `high = len(nums) - 1` is inclusive, both endpoints must be checked and `mid` must be excluded on every shrink.";
  }

  if (level === 3) {
    if (isBst) {
      return "Scaffold: `if current.left is None: current.left = Node(___); return` — otherwise advance `current = current.___`. What goes in the two blanks?";
    }
    return "Scaffold: `while low ___ high:` and when `nums[mid] < target`, set `low = mid + ___`. What values fill those blanks?";
  }

  if (isBst) {
    return `${stepBrief} Reassigning \`current\` only moves your cursor; attaching requires writing \`current.left = Node(value)\` while \`current\` still points at the parent. Quick check: after attaching the new node, why must you immediately \`return\`?`;
  }
  return `${stepBrief} Using \`low <= high\` checks the final 1-element slice, and \`mid + 1\` / \`mid - 1\` guarantees the interval strictly shrinks. Quick check: what happens on \`[9]\` when \`low = 0, high = 0\`?`;
}

/**
 * Teacher Studio: Converts ANY uploaded Python material (lecture notes, lab handout, or sample code)
 * into a complete, runnable OWN practice assignment using 1 single structured JSON call,
 * automatically selecting the best fixed interactive visualizer (tree | array | call-stack | io-table).
 * Cached in localStorage so students spend 0 tokens on the interactive UI!
 */
export async function generateAssignmentFromMaterial(params: {
  course: string;
  title: string;
  material: string;
  userApiKey?: string;
}): Promise<{
  assignment: SerializedCustomAssignment;
  source: "llm" | "deterministic";
  tokensUsed: number;
}> {
  const fallback = buildDeterministicCustomAssignment(params.course, params.title, params.material);
  const apiKey = getEffectiveApiKey(params.userApiKey);
  if (!apiKey) {
    return { assignment: fallback, source: "deterministic", tokensUsed: 0 };
  }

  const prompt = `You are OWN's instructional designer. Turn this teacher's Python material into a runnable interactive coding practice JSON.
Pick the best visualizerKind for this topic:
- "call-stack" for recursion (factorial, fibonacci, palindrome recursion, DFS)
- "array" for list/index/loop/sliding-window/two-pointer algorithms
- "tree" for binary trees / BSTs
- "io-table" for dictionaries, strings, math, OOP, or general Python functions

Return ONLY valid JSON matching this exact TypeScript schema (2 focused steps, runnable Python 3.12 code & assert tests, clean signature-only starterCode with "# your code here", working referenceSolution, and a short unfamiliar transferChallenge):
{
  "filename": "practice.py",
  "estimatedMinutes": 12,
  "visualizerKind": "io-table" | "call-stack" | "array" | "tree",
  "brief": string,
  "starterCode": string,
  "referenceSolution": string,
  "traceEntrypoint": string,
  "traceDescription": string,
  "prerequisiteCheck": { "id": "prereq-1", "question": string, "choices": [{"id":"a","text":string},{"id":"b","text":string},{"id":"c","text":string}], "correctChoiceId": "a", "refresher": string, "blindSpotId": "loop-bounds" },
  "findMistake": { "id": "fm-1", "title": string, "prompt": string, "buggyCode": string, "choices": [{"id":"a","text":string},{"id":"b","text":string},{"id":"c","text":string}], "correctChoiceId": "a", "explanation": string },
  "remediationTwist": { "title": string, "instruction": string, "pythonTest": string, "blindSpotId": "loop-bounds", "twistHints": [{"tier":"Hint 1 · Plain-English idea","text":string},{"tier":"Hint 2 · Where to check","text":string},{"tier":"Hint 3 · Fill-in-the-blank pattern","text":string,"pattern":string}] },
  "transferChallenge": { "id": "tr-1", "title": string, "prompt": string, "filename": "transfer.py", "starterCode": string, "conceptTag": string, "blindSpotId": "loop-bounds", "tests": [{"id":"tr-t1","label":string,"pythonTest":string},{"id":"tr-t2","label":string,"pythonTest":string}], "remediationNote": string, "remediationPattern": string },
  "steps": [
    {
      "id": "s1",
      "title": string,
      "desc": string,
      "goal": string,
      "example": { "inputLabel": string, "outputLabel": string, "snapshot": { "kind": "io-table", "rows": [{"input":string,"output":string}] } },
      "doneWhen": [{"testId":"t1","text":string}],
      "codeRegionRegex": "def ",
      "whyItWorks": string,
      "selfExplain": { "prompt": string, "validLineRegex": "return", "explanation": string, "blindSpotId": "loop-bounds" },
      "misconceptions": [{"id":"m1","label":string,"explanation":string,"blindSpotId":"loop-bounds"},{"id":"m2","label":string,"explanation":string,"blindSpotId":"loop-bounds"}],
      "conceptHint": string,
      "starterSteps": [string, string],
      "syntaxPattern": string,
      "parsons": { "prompt": string, "lines": [{"id":"p1","text":string,"indent":0},{"id":"p2","text":string,"indent":1},{"id":"pd","text":string,"indent":1,"isDistractor":true}], "correctOrder": ["p1","p2"] },
      "snapshotProbe": "_own_snapshot = {'kind':'io-table','rows':[{'input':'example','output':repr(None)}]}",
      "probeInputLabel": string,
      "distractorSnapshot": { "kind": "io-table", "rows": [{"input":string,"output":"None"}] },
      "learningObjective": string
    }
  ],
  "tests": [{"id":"t1","stepIndex":0,"label":string,"pythonTest":string,"blindSpotId":"loop-bounds"},{"id":"t2","stepIndex":1,"label":string,"pythonTest":string,"blindSpotId":"loop-bounds"}]
}

Course: ${params.course}
Title: ${params.title}
Teacher Material:
${params.material.slice(0, 3000)}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: 2400,
            temperature: 0.25,
          },
        }),
      },
    );
    if (!res.ok) return { assignment: fallback, source: "deterministic", tokensUsed: 0 };
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: { totalTokenCount?: number };
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return { assignment: fallback, source: "deterministic", tokensUsed: 0 };
    const parsed = JSON.parse(raw) as Partial<SerializedCustomAssignment>;
    if (
      !parsed.starterCode ||
      !parsed.referenceSolution ||
      !Array.isArray(parsed.steps) ||
      parsed.steps.length === 0 ||
      !Array.isArray(parsed.tests) ||
      parsed.tests.length === 0
    ) {
      return { assignment: fallback, source: "deterministic", tokensUsed: 0 };
    }

    const merged: SerializedCustomAssignment = {
      ...fallback,
      ...parsed,
      id: `custom-${Date.now()}`,
      course: params.course.trim() || "Custom Python Course",
      title: params.title.trim() || parsed.title || "Custom Python Practice",
      visualizerKind: parsed.visualizerKind ?? fallback.visualizerKind,
      transferChallenge: parsed.transferChallenge ?? fallback.transferChallenge,
      findMistake: parsed.findMistake ?? fallback.findMistake,
      remediationTwist: parsed.remediationTwist ?? fallback.remediationTwist,
    };

    return {
      assignment: merged,
      source: "llm",
      tokensUsed: data.usageMetadata?.totalTokenCount ?? 950,
    };
  } catch {
    return { assignment: fallback, source: "deterministic", tokensUsed: 0 };
  }
}

/**
 * 0-token topic-adaptive fallback generator: inspects the teacher's material for recursion,
 * dictionaries/strings, or loops/lists and emits a complete, runnable practice assignment.
 */
function buildDeterministicCustomAssignment(
  course: string,
  title: string,
  material: string,
): SerializedCustomAssignment {
  const lower = material.toLowerCase();
  const isRecursion = /(recurs|factorial|fibonacci|base case|call stack)/.test(lower);
  const id = `custom-${Date.now()}`;

  if (isRecursion) {
    return {
      id,
      course: course.trim() || "CS101: Python",
      title: title.trim() || "Recursion: Factorial & Base Cases",
      filename: "factorial.py",
      estimatedMinutes: 12,
      visualizerKind: "call-stack",
      brief:
        "Implement recursive factorial(n) in Python. Handle the base case (n <= 1 returns 1) cleanly so recursion terminates, then combine n * factorial(n - 1).",
      starterCode: `def factorial(n):
    """Return n! using recursion (0! = 1, 1! = 1).
    Example: factorial(4) -> 24
    """
    # your code here
    return 0
`,
      referenceSolution: `def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)
`,
      traceEntrypoint: `factorial(4)`,
      traceDescription: "Tracing recursive calls for factorial(4)",
      prerequisiteCheck: {
        id: "prereq-rec",
        question: "What happens if a recursive function forgets its base case?",
        choices: [
          { id: "a", text: "It calls itself forever until Python raises RecursionError" },
          { id: "b", text: "Python automatically returns 0" },
          { id: "c", text: "It runs in O(1) time" },
        ],
        correctChoiceId: "a",
        refresher: "Every recursive function needs a base case that stops the call stack from growing.",
        blindSpotId: "null-base-case",
      },
      findMistake: {
        id: "fm-rec",
        title: "Find the Mistake · Infinite Recursion",
        prompt: "What breaks when calling `factorial(4)` on this snippet?",
        buggyCode: `def factorial(n):\n    if n == 1:\n        return 1\n    return n * factorial(n)`,
        choices: [
          { id: "a", text: "`factorial(n)` never decreases `n`, so the base case is never reached" },
          { id: "b", text: "`return 1` returns a string instead of an int" },
          { id: "c", text: "Nothing breaks — it returns 24" },
        ],
        correctChoiceId: "a",
        explanation: "Each recursive call must move strictly closer to the base case (`factorial(n - 1)`).",
      },
      remediationTwist: {
        title: "Handle n == 0 cleanly",
        instruction: "Make sure `factorial(0)` returns `1` without recursing into negative numbers.",
        pythonTest: `assert factorial(0) == 1\nassert factorial(5) == 120`,
        blindSpotId: "null-base-case",
        twistHints: [
          {
            tier: "Hint 1 · Plain-English idea",
            text: "If your base case only checks `n == 1`, then `factorial(0)` skips it and calls `factorial(-1)`, `factorial(-2)` forever!",
          },
          {
            tier: "Hint 2 · Where to check",
            text: "Broaden your base case guard at the top of `factorial(n)` to handle both `0` and `1`.",
          },
          {
            tier: "Hint 3 · Fill-in-the-blank pattern",
            text: "Fill in the base-case comparison:",
            pattern: `if n ___ 1:\n    return 1`,
          },
        ],
      },
      transferChallenge: {
        id: "tr-rec-sum",
        title: "Recursive sum_to(n)",
        prompt:
          "Apply recursion + base cases to a new problem: implement `sum_to(n)` returning `1 + 2 + ... + n` (and `0` when `n <= 0`). No hints on your first attempt.",
        filename: "transfer_sum_to.py",
        conceptTag: "Recursive base-case transfer",
        blindSpotId: "null-base-case",
        starterCode: `def sum_to(n):\n    """Return 1 + 2 + ... + n using recursion (0 if n <= 0)."""\n    # your code here\n    return 0\n`,
        tests: [
          { id: "tr-s1", label: "returns 0 for n <= 0", pythonTest: `assert sum_to(0) == 0` },
          { id: "tr-s2", label: "returns 10 for sum_to(4)", pythonTest: `assert sum_to(4) == 10` },
        ],
        remediationNote: "Base case: `if n <= 0: return 0`. Recursive case: `return n + sum_to(n - 1)`.",
        remediationPattern: `if n <= 0:\n    return ___\nreturn n + sum_to(n - ___)`,
      },
      steps: [
        {
          id: "rec-s1",
          title: "Write the base case",
          desc: "Return 1 when n <= 1 so recursion stops safely",
          goal: "Handle `n <= 1` at the top of `factorial(n)` by returning `1`.",
          example: {
            inputLabel: "factorial(1) and factorial(0)",
            outputLabel: "Base case stops stack → 1",
            snapshot: {
              kind: "call-stack",
              frames: [{ call: "factorial(1)", depth: 0, returns: "1" }],
              returned: "1",
            },
          },
          doneWhen: [{ testId: "t-rec-1", text: "returns 1 for base cases 0 and 1" }],
          codeRegionRegex: "def factorial",
          whyItWorks: "Checking `n <= 1` first prevents infinite recursion into negative numbers.",
          selfExplain: {
            prompt: "Click the base-case line that stops the recursive calls.",
            validLineRegex: "if\\s+n\\s*<=",
            explanation: "`if n <= 1:` guarantees recursion terminates for both 0 and 1.",
            blindSpotId: "null-base-case",
          },
          misconceptions: [
            {
              id: "m-rec-base",
              label: "Missing `n <= 1` base case causes infinite recursion on 0 or 1",
              explanation: "Return `1` immediately when `n <= 1`.",
              blindSpotId: "null-base-case",
            },
          ],
          conceptHint: "At the top of `factorial(n)`, add `if n <= 1: return 1`.",
          starterSteps: [
            "Check if `n <= 1` at the very start of `factorial(n)`.",
            "Return `1` immediately when that base case is true.",
          ],
          syntaxPattern: `if n <= ___:\n    return ___`,
          parsons: {
            prompt: "Order the base case lines:",
            lines: [
              { id: "p1", text: "if n <= 1:", indent: 0 },
              { id: "p2", text: "return 1", indent: 1 },
              { id: "pd", text: "return 0", indent: 1, isDistractor: true },
            ],
            correctOrder: ["p1", "p2"],
          },
          snapshotProbe: `res = factorial(1)\n_own_snapshot = {"kind":"call-stack","frames":[{"call":"factorial(1)","depth":0,"returns":repr(res)}],"returned":repr(res)}`,
          probeInputLabel: "factorial(1)",
          distractorSnapshot: {
            kind: "call-stack",
            frames: [{ call: "factorial(1)", depth: 0, returns: "0" }],
            returned: "0",
          },
          learningObjective: "Write a terminating recursive base case",
        },
        {
          id: "rec-s2",
          title: "Write the recursive step",
          desc: "Multiply n by factorial(n - 1)",
          goal: "Return `n * factorial(n - 1)` so each call reduces `n` toward the base case.",
          example: {
            inputLabel: "factorial(4)",
            outputLabel: "4 → 3 → 2 → 1 ⇒ 24",
            snapshot: {
              kind: "call-stack",
              frames: [
                { call: "factorial(4)", depth: 0, returns: "24" },
                { call: "factorial(3)", depth: 1, returns: "6" },
                { call: "factorial(2)", depth: 2, returns: "2" },
                { call: "factorial(1)", depth: 3, returns: "1" },
              ],
              returned: "24",
            },
          },
          doneWhen: [{ testId: "t-rec-2", text: "computes factorial(4) == 24 and factorial(5) == 120" }],
          codeRegionRegex: "def factorial",
          whyItWorks: "Reducing `n` by 1 on every call guarantees progress toward `n <= 1`.",
          selfExplain: {
            prompt: "Click the line that makes the smaller recursive sub-call.",
            validLineRegex: "factorial\\(",
            explanation: "Calling `factorial(n - 1)` shrinks the problem by 1 each frame.",
            blindSpotId: "null-base-case",
          },
          misconceptions: [
            {
              id: "m-rec-step",
              label: "Forgot to multiply `n` by `factorial(n - 1)`",
              explanation: "Combine the current `n` with the smaller subproblem: `return n * factorial(n - 1)`.",
              blindSpotId: "null-base-case",
            },
          ],
          conceptHint: "After the base case, write `return n * factorial(n - 1)`.",
          starterSteps: [
            "Call `factorial(n - 1)` to solve the smaller subproblem.",
            "Multiply that result by `n` and return it.",
          ],
          syntaxPattern: `return n * factorial(n - ___)`,
          parsons: {
            prompt: "Order the complete factorial function:",
            lines: [
              { id: "r1", text: "if n <= 1:", indent: 0 },
              { id: "r2", text: "return 1", indent: 1 },
              { id: "r3", text: "return n * factorial(n - 1)", indent: 0 },
              { id: "rd", text: "return n * factorial(n)", indent: 0, isDistractor: true },
            ],
            correctOrder: ["r1", "r2", "r3"],
          },
          snapshotProbe: `res = factorial(4)\n_own_snapshot = {"kind":"call-stack","frames":[{"call":"factorial(4)","depth":0,"returns":repr(res)}],"returned":repr(res)}`,
          probeInputLabel: "factorial(4)",
          distractorSnapshot: {
            kind: "call-stack",
            frames: [{ call: "factorial(4)", depth: 0, returns: "4" }],
            returned: "4",
          },
          learningObjective: "Shrink recursive subproblems toward the base case",
        },
      ],
      tests: [
        {
          id: "t-rec-1",
          stepIndex: 0,
          label: "returns 1 for base cases 0 and 1",
          blindSpotId: "null-base-case",
          pythonTest: `assert factorial(0) == 1\nassert factorial(1) == 1`,
        },
        {
          id: "t-rec-2",
          stepIndex: 1,
          label: "computes factorial(4) == 24 and factorial(5) == 120",
          blindSpotId: "null-base-case",
          pythonTest: `assert factorial(4) == 24\nassert factorial(5) == 120`,
        },
      ],
    };
  }

  // Default universal io-table practice (Dictionaries: Word Frequency Counter)
  return {
    id,
    course: course.trim() || "CS101: Python",
    title: title.trim() || "Dictionaries: Word Frequency Counter",
    filename: "word_counts.py",
    estimatedMinutes: 12,
    visualizerKind: "io-table",
    brief:
      "Implement count_words(words) that returns a dictionary mapping each lowercase word to how many times it appears in the list.",
    starterCode: `def count_words(words):
    """Return a dict mapping each word (lowercased) to its frequency.
    Example: count_words(["Cat", "dog", "cat"]) -> {"cat": 2, "dog": 1}
    """
    # your code here
    return {}
`,
    referenceSolution: `def count_words(words):
    counts = {}
    for w in words:
        key = w.lower()
        counts[key] = counts.get(key, 0) + 1
    return counts
`,
    traceEntrypoint: `count_words(["Cat", "dog", "cat"])`,
    traceDescription: 'Counting ["Cat", "dog", "cat"]',
    prerequisiteCheck: {
      id: "prereq-dict",
      question: "What happens in Python if you do `counts['cat'] += 1` when `'cat'` is not yet a key?",
      choices: [
        { id: "a", text: "Python raises a KeyError" },
        { id: "b", text: "Python sets counts['cat'] to 1 automatically" },
        { id: "c", text: "It returns None" },
      ],
      correctChoiceId: "a",
      refresher: "Always initialize missing keys first or use `counts.get(key, 0) + 1` to avoid KeyError.",
      blindSpotId: "null-base-case",
    },
    findMistake: {
      id: "fm-dict",
      title: "Find the Mistake · Overwriting Dictionary Counts",
      prompt: 'What does this function return on `count_words(["a", "a", "b"])`?',
      buggyCode: `def count_words(words):\n    counts = {}\n    for w in words:\n        counts[w] = 1\n    return counts`,
      choices: [
        { id: "a", text: '`{"a": 1, "b": 1}` — it overwrites with 1 instead of incrementing' },
        { id: "b", text: '`{"a": 2, "b": 1}`' },
        { id: "c", text: "Raises a SyntaxError" },
      ],
      correctChoiceId: "a",
      explanation: "Setting `counts[w] = 1` resets the count on every duplicate instead of adding 1 to the previous count.",
    },
    remediationTwist: {
      title: "Handle mixed-case words",
      instruction: 'Ensure `"Cat"` and `"cat"` are counted together as `"cat": 2`.',
      pythonTest: `assert count_words(["Cat", "CAT", "dog"]) == {"cat": 2, "dog": 1}`,
      blindSpotId: "loop-bounds",
      twistHints: [
        { tier: "Hint 1 · Plain-English idea", text: "Normalize each word to lowercase before looking it up in `counts`." },
        { tier: "Hint 2 · Where to put it", text: "Inside your `for` loop, convert `w` with `.lower()`." },
        { tier: "Hint 3 · Fill-in-the-blank pattern", text: "Normalize the key:", pattern: `key = w.___()\ncounts[key] = counts.get(key, 0) + 1` },
      ],
    },
    transferChallenge: {
      id: "tr-dict-unique",
      title: "Find the most frequent character",
      prompt:
        'Apply dictionary counting to a new problem: implement `most_common_char(text)` returning the character that appears most often in a non-empty string (ignore spaces). No hints on your first attempt.',
      filename: "transfer_most_common.py",
      conceptTag: "Dictionary aggregation transfer",
      blindSpotId: "loop-bounds",
      starterCode: `def most_common_char(text):\n    """Return the most frequent non-space character in text."""\n    # your code here\n    return ""\n`,
      tests: [
        { id: "tr-d1", label: 'finds "a" in "banana"', pythonTest: `assert most_common_char("banana") == "a"` },
        { id: "tr-d2", label: 'ignores spaces in "a b b b"', pythonTest: `assert most_common_char("a b b b") == "b"` },
      ],
      remediationNote: "Build a frequency dict skipping `' '`, then return `max(counts, key=counts.get)`.",
      remediationPattern: `counts = {}\nfor ch in text:\n    if ch != " ":\n        counts[ch] = counts.get(ch, 0) + ___\nreturn max(counts, key=counts.___)`,
    },
    steps: [
      {
        id: "dict-s1",
        title: "Count each word into a dictionary",
        desc: "Loop through words and increment counts safely without KeyError",
        goal: "Create an empty dict `counts = {}`, loop over `words`, and increment `counts[w]` using `.get(w, 0) + 1`.",
        example: {
          inputLabel: '["cat", "dog", "cat"]',
          outputLabel: '{"cat": 2, "dog": 1}',
          snapshot: {
            kind: "io-table",
            rows: [
              { input: '["cat", "dog", "cat"]', output: '{"cat": 2, "dog": 1}' },
              { input: "[]", output: "{}" },
            ],
          },
        },
        doneWhen: [{ testId: "t-dict-1", text: "counts lowercase words accurately" }],
        codeRegionRegex: "def count_words",
        whyItWorks: "`counts.get(key, 0) + 1` safely starts unseen keys at 1 and increments existing keys.",
        selfExplain: {
          prompt: "Click the line that safely updates the count for a word.",
          validLineRegex: "counts\\[",
          explanation: "Updating `counts[key]` with `.get(key, 0) + 1` avoids KeyError on first appearance.",
          blindSpotId: "null-base-case",
        },
        misconceptions: [
          {
            id: "m-dict-keyerr",
            label: "Incremented `counts[w] += 1` before initializing missing keys",
            explanation: "Use `counts[w] = counts.get(w, 0) + 1` or check `if w in counts:` first.",
            blindSpotId: "null-base-case",
          },
        ],
        conceptHint: "Initialize `counts = {}`, loop `for w in words:`, and set `counts[w] = counts.get(w, 0) + 1`.",
        starterSteps: [
          "Create an empty dictionary `counts = {}`.",
          "Loop over each `w` in `words` and update `counts[w] = counts.get(w, 0) + 1`.",
        ],
        syntaxPattern: `counts = {}\nfor w in words:\n    counts[w] = counts.get(w, ___) + 1\nreturn counts`,
        parsons: {
          prompt: "Arrange the dictionary counting loop:",
          lines: [
            { id: "d1", text: "counts = {}", indent: 0 },
            { id: "d2", text: "for w in words:", indent: 0 },
            { id: "d3", text: "counts[w] = counts.get(w, 0) + 1", indent: 1 },
            { id: "d4", text: "return counts", indent: 0 },
            { id: "dd", text: "counts[w] = 1", indent: 1, isDistractor: true },
          ],
          correctOrder: ["d1", "d2", "d3", "d4"],
        },
        snapshotProbe: `res = count_words(["cat", "dog", "cat"])\n_own_snapshot = {"kind":"io-table","rows":[{"input":"['cat','dog','cat']","output":repr(res)}]}`,
        probeInputLabel: 'count_words(["cat", "dog", "cat"])',
        distractorSnapshot: {
          kind: "io-table",
          rows: [{ input: "['cat','dog','cat']", output: "{'cat': 1, 'dog': 1}" }],
        },
        learningObjective: "Aggregate item frequencies safely with a Python dictionary",
      },
      {
        id: "dict-s2",
        title: "Normalize case (case-insensitive)",
        desc: 'Treat "Cat" and "cat" as the same key',
        goal: "Convert each word to lowercase with `.lower()` before updating `counts`.",
        example: {
          inputLabel: '["Cat", "dog", "cat"]',
          outputLabel: '{"cat": 2, "dog": 1}',
          snapshot: {
            kind: "io-table",
            rows: [{ input: '["Cat", "dog", "cat"]', output: '{"cat": 2, "dog": 1}' }],
          },
        },
        doneWhen: [{ testId: "t-dict-2", text: "groups mixed-case words together" }],
        codeRegionRegex: "def count_words",
        whyItWorks: "Normalizing keys with `.lower()` ensures equivalent words hash to the same entry.",
        selfExplain: {
          prompt: "Click the line that normalizes each word to lowercase.",
          validLineRegex: "\\.lower\\(",
          explanation: "Calling `.lower()` folds uppercase and lowercase variants into one dictionary key.",
          blindSpotId: "loop-bounds",
        },
        misconceptions: [
          {
            id: "m-dict-case",
            label: 'Forgot `.lower()`, creating separate `"Cat"` and `"cat"` keys',
            explanation: "Normalize `key = w.lower()` before storing in `counts`.",
            blindSpotId: "loop-bounds",
          },
        ],
        conceptHint: "Compute `key = w.lower()` inside your loop and use `key` in `counts[key]`.",
        starterSteps: ["Call `key = w.lower()` inside your loop.", "Store and increment `counts[key]`."],
        syntaxPattern: `key = w.___()\ncounts[key] = counts.get(key, 0) + 1`,
        parsons: {
          prompt: "Order the case-normalized loop body:",
          lines: [
            { id: "c1", text: "key = w.lower()", indent: 0 },
            { id: "c2", text: "counts[key] = counts.get(key, 0) + 1", indent: 0 },
            { id: "cd", text: "counts[w] = counts.get(key, 0) + 1", indent: 0, isDistractor: true },
          ],
          correctOrder: ["c1", "c2"],
        },
        snapshotProbe: `res = count_words(["Cat", "dog", "cat"])\n_own_snapshot = {"kind":"io-table","rows":[{"input":"['Cat','dog','cat']","output":repr(res)}]}`,
        probeInputLabel: 'count_words(["Cat", "dog", "cat"])',
        distractorSnapshot: {
          kind: "io-table",
          rows: [{ input: "['Cat','dog','cat']", output: "{'Cat': 1, 'dog': 1, 'cat': 1}" }],
        },
        learningObjective: "Normalize dictionary keys for case-insensitive counting",
      },
    ],
    tests: [
      {
        id: "t-dict-1",
        stepIndex: 0,
        label: "counts lowercase words accurately",
        blindSpotId: "null-base-case",
        pythonTest: `assert count_words(["cat", "dog", "cat"]) == {"cat": 2, "dog": 1}\nassert count_words([]) == {}`,
      },
      {
        id: "t-dict-2",
        stepIndex: 1,
        label: "groups mixed-case words together",
        blindSpotId: "loop-bounds",
        pythonTest: `assert count_words(["Cat", "dog", "cat", "DOG"]) == {"cat": 2, "dog": 2}`,
      },
    ],
  };
}
