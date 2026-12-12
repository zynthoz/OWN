import type { PuzzleDefinition } from "../types/own";

export const PUZZLES: PuzzleDefinition[] = [
  {
    id: "pointer-trace",
    title: "Pointer trace",
    desc: "Track a reference through three tree nodes to find where a new leaf attaches.",
    conceptTag: "Data structures",
    blindSpotId: "traversal-ref",
    durationMin: 2,
    kind: "pointer-trace",
    payload: {
      kind: "pointer-trace",
      rootId: "n10",
      targetValue: 6,
      mode: "insert",
      nodes: {
        n10: { id: "n10", value: 10, left: "n4", right: "n15" },
        n4: { id: "n4", value: 4, left: "n2" },
        n15: { id: "n15", value: 15 },
        n2: { id: "n2", value: 2 },
      },
      takeaway:
        "Attach to `current.right` while `current` still points at 4—don't advance into `None` first.",
    },
  },
  {
    id: "null-path",
    title: "Null path",
    desc: "Click the first line that can crash with an AttributeError on an empty child.",
    conceptTag: "Defensive logic",
    blindSpotId: "null-base-case",
    durationMin: 2,
    kind: "line-pinpoint",
    payload: {
      kind: "line-pinpoint",
      filename: "tree_search.py",
      code: [
        "def find_min(root):",
        "    current = root",
        "    while current:",
        "        if current.left.value < current.value:",
        "            current = current.left",
        "    return current.value",
      ],
      prompt: "Click the exact line where a None dereference crashes when reaching a leaf node.",
      validLines: [4],
      takeaway:
        "Always check `current.left is not None` before reading `current.left.value`.",
    },
  },
  {
    id: "index-boundary",
    title: "Index boundary",
    desc: "Pick the exact loop condition and high bound for an inclusive binary search.",
    conceptTag: "Iteration",
    blindSpotId: "loop-bounds",
    durationMin: 3,
    kind: "array-bounds",
    payload: {
      kind: "array-bounds",
      array: [3, 7, 11, 18, 25],
      target: 25,
      prompt:
        "Configure `high` and the `while` operator so a search for the last element (25) never skips index 4 or goes out of range.",
      correctOperator: "<=",
      correctInitHigh: "len(arr) - 1",
      takeaway:
        "Inclusive `high = len(arr) - 1` pairs with `while low <= high:` so single-element slices are checked.",
    },
  },
  {
    id: "fix-base-case",
    title: "Fix the base case",
    desc: "Spot the missing stop condition in a recursive tree depth walk.",
    conceptTag: "Recursion",
    blindSpotId: "null-base-case",
    durationMin: 3,
    kind: "line-pinpoint",
    payload: {
      kind: "line-pinpoint",
      filename: "tree_depth.py",
      code: [
        "def max_depth(node):",
        "    left_h = max_depth(node.left)",
        "    right_h = max_depth(node.right)",
        "    return 1 + max(left_h, right_h)",
      ],
      prompt:
        "Click the line that triggers an AttributeError because the base case `if node is None: return 0` is missing.",
      validLines: [2],
      takeaway:
        "Check `if node is None: return 0` at the top of recursive tree functions before touching `.left` or `.right`.",
    },
  },
  {
    id: "predict-output",
    title: "Predict the output",
    desc: "Step through a binary search visually without running it and predict the final index.",
    conceptTag: "Loop bounds",
    blindSpotId: "loop-bounds",
    durationMin: 3,
    kind: "output-predict",
    payload: {
      kind: "output-predict",
      filename: "trace_bounds.py",
      code: [
        "nums = [4, 9, 14, 21, 30]",
        "low, high = 0, len(nums) - 1",
        "while low < high:",
        "    mid = (low + high) // 2",
        "    if nums[mid] < 30: low = mid + 1",
        "    else: high = mid",
        "print(low)",
      ],
      array: [4, 9, 14, 21, 30],
      steps: [
        { label: "Start", low: 0, mid: 2, high: 4 },
        { label: "nums[2]=14 < 30 → low=3", low: 3, mid: 3, high: 4 },
        { label: "nums[3]=21 < 30 → low=4", low: 4, mid: 4, high: 4 },
      ],
      prompt: "When `while low < high:` exits, what value does `print(low)` output?",
      choices: ["3", "4", "5", "-1"],
      correctChoice: "4",
      takeaway:
        "When `low` reaches `4`, `low < high` (`4 < 4`) becomes False—leaving `low` parked on index 4.",
    },
  },
  {
    id: "choose-invariant",
    title: "Choose the invariant",
    desc: "Identify which line preserves the loop invariant when updating a BST pointer.",
    conceptTag: "Data structures",
    blindSpotId: "traversal-ref",
    durationMin: 2,
    kind: "line-pinpoint",
    payload: {
      kind: "line-pinpoint",
      filename: "bst_insert.py",
      code: [
        "current = self.root",
        "while current:",
        "    if value < current.value:",
        "        if current.left is None:",
        "            current.left = Node(value)",
        "            return",
        "        current = current.left",
      ],
      prompt:
        "Click the exact line that mutates the tree structure (rather than only moving a local pointer).",
      validLines: [5],
      takeaway:
        "Line 5 (`current.left = Node(value)`) writes to the node object in memory; line 7 only moves your local cursor.",
    },
  },
];
