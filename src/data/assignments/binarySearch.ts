import type { Assignment } from "../../types/own";

export const BINARY_SEARCH_ASSIGNMENT: Assignment = {
  id: "binary-search",
  course: "CS101: Data Structures",
  title: "Assignment 4: Binary Search & Bounds",
  filename: "binary_search.py",
  estimatedMinutes: 14,
  brief:
    "Implement binary_search(nums, target) for a sorted list of integers. Return the index of target if found, or -1 otherwise. Keep your search interval [low, high] inclusive and strictly shrink it on every iteration so it never hangs or skips edge elements.",
  starterCode: `def binary_search(nums, target):
    """Return the index of target in sorted list nums, or -1 if not found.
    Example: binary_search([2, 5, 8, 12, 16, 23, 38], 23) -> 5
    """
    # your code here
    return -1
`,
  referenceSolution: `def binary_search(nums, target):
    low = 0
    high = len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        elif nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1
`,
  referenceHintNote:
    "Use while low <= high for an inclusive [low, high] search interval, and update low = mid + 1 / high = mid - 1 so the interval strictly shrinks.",
  traceEntrypoint: `
binary_search([2, 5, 8, 12, 16, 23, 38], 23)
`,
  traceDescription: "Searching for 23 in [2, 5, 8, 12, 16, 23, 38]",
  remediationTwist: {
    title: "Handle a 1-element list and empty list",
    instruction:
      "Verify your bounds handle both an empty list `[]` and a single-element list `[9]` (searching for `9` and `4`) without infinite looping or skipping index 0.",
    pythonTest: `
assert binary_search([], 5) == -1
assert binary_search([9], 9) == 0, "Single-element list must return index 0"
assert binary_search([9], 4) == -1
assert binary_search([2, 5, 8, 12, 16, 23, 38], 38) == 6
`,
    blindSpotId: "loop-bounds",
    twistHints: [
      {
        tier: "Hint 1 · Plain-English idea",
        text: "On a 1-element list `[9]`, `low = 0` and `high = 0`. Your `while` condition must still enter the loop when `low` and `high` are equal.",
      },
      {
        tier: "Hint 2 · Where to check",
        text: "Look at your `while` line: if it uses `<`, it exits immediately when `low == high` and skips index `0`.",
      },
      {
        tier: "Hint 3 · Fill-in-the-blank pattern",
        text: "Fill in the inclusive operator on your `while` line:",
        pattern: `low = 0\nhigh = len(nums) - 1\nwhile low ___ high:`,
      },
    ],
  },
  transferChallenge: {
    id: "bs-transfer-lower-bound",
    title: "Find the first index >= target",
    prompt:
      "Apply your binary search bounds to an unfamiliar problem: implement `first_at_least(nums, target)` returning the smallest index `i` where `nums[i] >= target`, or `len(nums)` if every element is smaller. No hints on your first attempt.",
    filename: "transfer_lower_bound.py",
    conceptTag: "Boundary invariant transfer",
    blindSpotId: "loop-bounds",
    starterCode: `def first_at_least(nums, target):
    """Return smallest index i with nums[i] >= target, or len(nums) if none."""
    # your code here
    return len(nums)
`,
    tests: [
      {
        id: "tr-bs-exact",
        label: "finds exact match or first duplicate",
        pythonTest: `assert first_at_least([2, 5, 5, 12, 20], 5) == 1, "Should return first index (1) where nums[i] >= 5"`,
      },
      {
        id: "tr-bs-between",
        label: "finds insertion index when target is between elements",
        pythonTest: `assert first_at_least([2, 5, 12, 20], 10) == 2, "12 at index 2 is first >= 10"`,
      },
      {
        id: "tr-bs-ends",
        label: "handles smaller-than-all, larger-than-all, and empty list",
        pythonTest: `
assert first_at_least([2, 5, 12], 1) == 0
assert first_at_least([2, 5, 12], 99) == 3
assert first_at_least([], 5) == 0
`,
      },
    ],
    remediationNote:
      "Track `ans = len(nums)`. Inside `while low <= high:`, whenever `nums[mid] >= target`, record `ans = mid` and keep searching left (`high = mid - 1`); otherwise search right (`low = mid + 1`).",
    remediationPattern: `ans = len(nums)\nlow, high = 0, len(nums) - 1\nwhile low <= high:\n    mid = (low + high) // 2\n    if nums[mid] >= target:\n        ans = ___\n        high = mid - ___\n    else:\n        low = mid + 1\nreturn ans`,
  },
  findMistake: {
    id: "bs-find-mistake",
    title: "Find the Mistake · Hanging Binary Search",
    prompt: "Inspect this AI-generated binary search. What happens on `binary_search([2, 5, 8, 12], 12)`?",
    buggyCode: `def binary_search(nums, target):
    low, high = 0, len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        elif nums[mid] < target:
            low = mid
        else:
            high = mid - 1
    return -1`,
    choices: [
      {
        id: "a",
        text: "Infinite loop when `low = 2, high = 3` because `mid = 2` and `low = mid` never shrinks the range",
      },
      {
        id: "b",
        text: "Crashes with `IndexError` on line 5",
      },
      {
        id: "c",
        text: "Returns `3` cleanly",
      },
    ],
    correctChoiceId: "a",
    explanation:
      "Because `(2 + 3) // 2 == 2`, setting `low = mid` leaves `[low, high]` stuck at `[2, 3]` forever. Always exclude `mid` with `low = mid + 1`.",
  },
  prerequisiteCheck: {
    id: "prereq-bs-sorted",
    question: "Quick readiness check: What property must `nums` satisfy before binary search can discard half the list?",
    choices: [
      { id: "a", text: "The list must be sorted in order" },
      { id: "b", text: "The list must have an even length" },
      { id: "c", text: "All numbers must be positive" },
    ],
    correctChoiceId: "a",
    refresher:
      "Binary search only works on sorted data: knowing `nums[mid] < target` lets you safely eliminate every element to the left of `mid`.",
    blindSpotId: "loop-bounds",
  },
  steps: [
    {
      id: "bs-interval",
      title: "Set up inclusive bounds",
      desc: "Initialize low = 0, high = len(nums) - 1, and check nums[mid]",
      goal: "Set low = 0 and high = len(nums) - 1, compute mid = (low + high) // 2 inside while low <= high, and return mid when nums[mid] == target.",
      example: {
        inputLabel: "nums = [2, 5, 8, 12, 16, 23, 38], target = 12",
        outputLabel: "mid = 3 ⇒ returns 3",
        snapshot: {
          kind: "array",
          array: [2, 5, 8, 12, 16, 23, 38],
          target: 12,
          iterations: [{ iter: 1, low: 0, mid: 3, high: 6, returned: 3 }],
          returned: 3,
        },
      },
      doneWhen: [{ testId: "bs-t-middle", text: "finds target in the middle of the list" }],
      codeRegionPattern: /def binary_search/,
      whyItWorks:
        "Inclusive bounds `[0, len(nums) - 1]` guarantee `mid` is always a valid index while `low <= high`.",
      selfExplain: {
        prompt: "Click the line that computes the middle index of the current interval.",
        validLinePattern: /mid\s*=/,
        explanation: "`(low + high) // 2` splits the active `[low, high]` interval in half each step.",
        blindSpotId: "loop-bounds",
      },
      misconceptions: [
        {
          id: "wrong-high-init",
          label: "`high` was set to `len(nums)` instead of `len(nums) - 1`",
          explanation: "Valid indices run from `0` to `len(nums) - 1`. Using `len(nums)` can index out of bounds.",
          blindSpotId: "loop-bounds",
          codePattern: /high\s*=\s*len\(nums\)\s*$/m,
        },
        {
          id: "float-division",
          label: "Used `/` instead of integer floor division `//` for `mid`",
          explanation: "Python list indices must be integers—use `mid = (low + high) // 2`.",
          blindSpotId: "loop-bounds",
          errorPattern: /TypeError.*indices/i,
        },
        {
          id: "no-mid-check",
          label: "Didn't return `mid` when `nums[mid] == target`",
          explanation: "Check `if nums[mid] == target: return mid` before shrinking the interval.",
          blindSpotId: "loop-bounds",
          codePattern: /return\s+mid/,
          matchWhenAbsent: true,
        },
      ],
      conceptHint:
        "Start with `low = 0` and `high = len(nums) - 1`. Loop `while low <= high:`, compute `mid = (low + high) // 2`, and `return mid` if `nums[mid] == target`.",
      starterSteps: [
        "Set `low = 0` and `high = len(nums) - 1` (the first and last valid indices).",
        "Loop `while low <= high:` and calculate the midpoint index with integer division `// 2`.",
        "If `nums[mid] == target`, return `mid`.",
      ],
      syntaxPattern: `low = 0\nhigh = len(nums) - 1\nwhile low <= high:\n    mid = (low + high) // ___\n    if nums[mid] == target:\n        return ___`,
      parsons: {
        prompt: "Arrange the setup and midpoint check for binary_search():",
        lines: [
          { id: "b1", text: "low = 0", indent: 0 },
          { id: "b2", text: "high = len(nums) - 1", indent: 0 },
          { id: "b3", text: "while low <= high:", indent: 0 },
          { id: "b4", text: "mid = (low + high) // 2", indent: 1 },
          { id: "b5", text: "if nums[mid] == target: return mid", indent: 1 },
          { id: "bd1", text: "mid = (low + high) / 2", indent: 1, isDistractor: true },
        ],
        correctOrder: ["b1", "b2", "b3", "b4", "b5"],
      },
      snapshotProbe: `
_own_snapshot = _own_probe_bs(binary_search, [2, 5, 8, 12, 16, 23, 38], 12)
`,
      probeInputLabel: "binary_search([2, 5, 8, 12, 16, 23, 38], 12)",
      distractorSnapshot: {
        kind: "array",
        array: [2, 5, 8, 12, 16, 23, 38],
        target: 12,
        iterations: [{ iter: 1, low: 0, mid: 3, high: 6 }],
        returned: -1,
      },
      conceptBrief:
        "Keep `[low, high]` inclusive so every index from `low` through `high` is still a candidate.",
      quickChips: [
        {
          label: "Why len(nums) - 1?",
          answer: "The last valid index of a Python list is `len(nums) - 1`.",
        },
      ],
      learningObjective: "Maintain an inclusive [low, high] loop invariant",
    },
    {
      id: "bs-shrink",
      title: "Shrink past mid",
      desc: "Move low = mid + 1 or high = mid - 1 so the interval strictly shrinks",
      goal: "When nums[mid] < target, set low = mid + 1; when nums[mid] > target, set high = mid - 1.",
      example: {
        inputLabel: "nums = [2, 5, 8, 12, 16, 23, 38], target = 23",
        outputLabel: "[0..6] → [4..6] ⇒ returns 5",
        snapshot: {
          kind: "array",
          array: [2, 5, 8, 12, 16, 23, 38],
          target: 23,
          iterations: [
            { iter: 1, low: 0, mid: 3, high: 6 },
            { iter: 2, low: 4, mid: 5, high: 6, returned: 5 },
          ],
          returned: 5,
        },
      },
      doneWhen: [{ testId: "bs-t-upper", text: "finds targets in upper and lower halves without hanging" }],
      codeRegionPattern: /while\s+low/,
      whyItWorks:
        "Because `nums[mid]` was already checked, excluding `mid` guarantees the interval shrinks by at least 1 every iteration.",
      selfExplain: {
        prompt: "Click the line that discards the left half (including `mid`) when `nums[mid] < target`.",
        validLinePattern: /low\s*=\s*mid\s*\+\s*1/,
        explanation: "`low = mid + 1` skips `mid` so adjacent indices like `[4, 5]` can never trap the loop.",
        blindSpotId: "loop-bounds",
      },
      misconceptions: [
        {
          id: "kept-mid-in-range",
          label: "Setting `low = mid` or `high = mid` keeps `mid` in the range and can loop forever",
          explanation: "When `low = 4, high = 5`, `mid` is `4`. Setting `low = mid` repeats `[4, 5]` forever. Use `mid + 1` and `mid - 1`.",
          blindSpotId: "loop-bounds",
          codePattern: /(low|high)\s*=\s*mid\s*$/m,
        },
        {
          id: "swapped-halves",
          label: "Shrank the wrong half when `nums[mid] < target`",
          explanation: "If `nums[mid] < target`, the target must be to the RIGHT of `mid`, so move `low = mid + 1`.",
          blindSpotId: "loop-bounds",
        },
        {
          id: "infinite-loop-bs",
          label: "The loop never shrinks `[low, high]`, hitting the infinite-loop guard",
          explanation: "Make sure both `elif` and `else` move `low` up to `mid + 1` or `high` down to `mid - 1`.",
          blindSpotId: "loop-bounds",
          errorPattern: /infinite loop/i,
        },
      ],
      conceptHint:
        "If `nums[mid] < target`, update `low = mid + 1`. Otherwise update `high = mid - 1`.",
      starterSteps: [
        "If `nums[mid] < target`, everything at or left of `mid` is too small—move `low` to `mid + 1`.",
        "Otherwise (`nums[mid] > target`), everything at or right of `mid` is too big—move `high` to `mid - 1`.",
      ],
      syntaxPattern: `    elif nums[mid] < target:\n        low = mid + ___\n    else:\n        high = mid - ___`,
      parsons: {
        prompt: "Arrange the halving branches inside your while loop:",
        lines: [
          { id: "s1", text: "if nums[mid] == target:", indent: 0 },
          { id: "s2", text: "return mid", indent: 1 },
          { id: "s3", text: "elif nums[mid] < target:", indent: 0 },
          { id: "s4", text: "low = mid + 1", indent: 1 },
          { id: "s5", text: "else:", indent: 0 },
          { id: "s6", text: "high = mid - 1", indent: 1 },
          { id: "sd1", text: "low = mid", indent: 1, isDistractor: true },
        ],
        correctOrder: ["s1", "s2", "s3", "s4", "s5", "s6"],
      },
      snapshotProbe: `
_own_snapshot = _own_probe_bs(binary_search, [2, 5, 8, 12, 16, 23, 38], 23)
`,
      probeInputLabel: "binary_search([2, 5, 8, 12, 16, 23, 38], 23)",
      distractorSnapshot: {
        kind: "array",
        array: [2, 5, 8, 12, 16, 23, 38],
        target: 23,
        iterations: [
          { iter: 1, low: 0, mid: 3, high: 6 },
          { iter: 2, low: 0, mid: 1, high: 2 },
        ],
        returned: -1,
      },
      conceptBrief:
        "Exclude `mid` on every update (`mid + 1` / `mid - 1`) to guarantee termination.",
      quickChips: [
        {
          label: "Why does low = mid hang?",
          answer: "When `low = 4` and `high = 5`, `(4 + 5) // 2` is `4`, so `low = mid` never changes `low`.",
        },
      ],
      learningObjective: "Guarantee termination by strictly shrinking the search interval",
    },
    {
      id: "bs-edges",
      title: "Edge cases (empty, single, ends)",
      desc: "Make sure while low <= high checks 1-element slices and returns -1 when missing",
      goal: "Ensure `while low <= high:` checks the final `low == high` element (index 0, last index, single-item list) and returns -1 when empty or missing.",
      example: {
        inputLabel: "nums = [2, 5, 8, 12, 16, 23, 38], target = 38",
        outputLabel: "reaches [6..6] ⇒ returns 6",
        snapshot: {
          kind: "array",
          array: [2, 5, 8, 12, 16, 23, 38],
          target: 38,
          iterations: [
            { iter: 1, low: 0, mid: 3, high: 6 },
            { iter: 2, low: 4, mid: 5, high: 6 },
            { iter: 3, low: 6, mid: 6, high: 6, returned: 6 },
          ],
          returned: 6,
        },
      },
      doneWhen: [
        { testId: "bs-t-edges", text: "handles first, last, single-element, empty, and missing targets" },
      ],
      codeRegionPattern: /while\s+low/,
      whyItWorks:
        "When `low == high`, one element remains unchecked. `while low <= high:` inspects it; on an empty list `high = -1`, so it safely returns `-1`.",
      selfExplain: {
        prompt: "Click the loop condition line that allows a 1-element slice (`low == high`) to be checked.",
        validLinePattern: /while\s+low\s*<=\s*high/,
        explanation: "`low <= high` ensures the final candidate at `low == high` is checked before returning `-1`.",
        blindSpotId: "loop-bounds",
      },
      misconceptions: [
        {
          id: "strict-less-skips-last",
          label: "`while low < high:` exits one iteration early, skipping `low == high` (single-item and last element)",
          explanation: "Change `<` to `<=` so the loop still runs when `low` and `high` meet on the last candidate.",
          blindSpotId: "loop-bounds",
          codePattern: /while\s+low\s*<\s*high\s*:/,
        },
        {
          id: "missing-return-neg1",
          label: "Forgot `return -1` after the loop when target is not found",
          explanation: "If the loop finishes without finding `target`, return `-1`.",
          blindSpotId: "loop-bounds",
          codePattern: /return\s+-1/,
          matchWhenAbsent: true,
        },
        {
          id: "empty-list-crash",
          label: "Indexed `nums[0]` before checking if the list is empty",
          explanation: "With `low = 0, high = len(nums) - 1`, an empty list gives `high = -1`, so `while low <= high:` safely skips the body.",
          blindSpotId: "null-base-case",
          errorPattern: /IndexError/i,
        },
      ],
      conceptHint:
        "Check your loop header: is it `while low <= high:` (inclusive) rather than `while low < high:`?",
      starterSteps: [
        "Verify your loop uses `while low <= high:` so 1-element slices (`low == high`) are checked.",
        "Keep `return -1` after the loop for when `target` isn't found or `nums` is empty.",
      ],
      syntaxPattern: `while low ___ high:\n    ...\nreturn -1`,
      parsons: {
        prompt: "Arrange the complete loop guard and fallback return:",
        lines: [
          { id: "e1", text: "low, high = 0, len(nums) - 1", indent: 0 },
          { id: "e2", text: "while low <= high:", indent: 0 },
          { id: "e3", text: "mid = (low + high) // 2", indent: 1 },
          { id: "e4", text: "return -1", indent: 0 },
          { id: "ed1", text: "while low < high:", indent: 0, isDistractor: true },
        ],
        correctOrder: ["e1", "e2", "e3", "e4"],
      },
      snapshotProbe: `
_own_snapshot = _own_probe_bs(binary_search, [2, 5, 8, 12, 16, 23, 38], 38)
`,
      probeInputLabel: "binary_search([2, 5, 8, 12, 16, 23, 38], 38)",
      distractorSnapshot: {
        kind: "array",
        array: [2, 5, 8, 12, 16, 23, 38],
        target: 38,
        iterations: [
          { iter: 1, low: 0, mid: 3, high: 6 },
          { iter: 2, low: 4, mid: 5, high: 6 },
        ],
        returned: -1,
      },
      conceptBrief:
        "Inclusive bounds require `while low <= high:` so 1-element intervals are never skipped.",
      quickChips: [
        {
          label: "What happens on []?",
          answer: "`low = 0` and `high = -1`, so `0 <= -1` is False immediately and `-1` is returned.",
        },
      ],
      learningObjective: "Verify boundary conditions and missing-element termination",
    },
  ],
  tests: [
    {
      id: "bs-t-middle",
      stepIndex: 0,
      label: "finds target in the middle of the list",
      blindSpotId: "loop-bounds",
      pythonTest: `
assert binary_search([2, 5, 8, 12, 16, 23, 38], 12) == 3
`,
    },
    {
      id: "bs-t-upper",
      stepIndex: 1,
      label: "finds targets in upper and lower halves without hanging",
      blindSpotId: "loop-bounds",
      pythonTest: `
arr = [2, 5, 8, 12, 16, 23, 38]
assert binary_search(arr, 23) == 5, "Expected index 5 for 23"
assert binary_search(arr, 5) == 1, "Expected index 1 for 5"
`,
    },
    {
      id: "bs-t-edges",
      stepIndex: 2,
      label: "handles first, last, single-element, empty, and missing targets",
      blindSpotId: "loop-bounds",
      pythonTest: `
arr = [2, 5, 8, 12, 16, 23, 38]
assert binary_search(arr, 2) == 0, "Failed on first element"
assert binary_search(arr, 38) == 6, "Failed on last element"
assert binary_search([9], 9) == 0, "Failed on single-element list"
assert binary_search([], 9) == -1, "Failed on empty list"
assert binary_search(arr, 10) == -1, "Failed on missing target"
`,
    },
  ],
  deterministicRules: [
    {
      id: "rule-strict-less",
      blindSpotId: "loop-bounds",
      pattern: /while\s+low\s*<\s*high\s*:/,
      matchMeansTriggered: true,
      title: "OFF-BY-ONE LOOP BOUND",
      message:
        "`while low < high:` stops one step early whenever `low == high`, skipping the final candidate element.",
      hintLinePattern: /while\s+low\s*<\s*high/,
    },
  ],
};
