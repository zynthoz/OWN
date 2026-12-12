import type { Assignment } from "../../types/own";

export const BST_ASSIGNMENT: Assignment = {
  id: "bst",
  course: "CS101: Data Structures",
  title: "Assignment 3: Binary Search Tree",
  filename: "binary_tree.py",
  estimatedMinutes: 18,
  brief:
    "Build a BinarySearchTree class in Python. Smaller values go in the left subtree, larger values go in the right subtree, and duplicate values are ignored. Implement insert(value) and contains(value) step by step—each step unlocks once its tests pass and you confirm how your code works.",
  starterCode: `class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None


class BinarySearchTree:
    def __init__(self):
        self.root = None

    def insert(self, value):
        """Insert value into the BST. Ignore duplicates.
        Example: insert(8), insert(5), insert(12) -> 5 on left of 8, 12 on right.
        """
        # your code here
        pass

    def contains(self, value):
        """Return True if value is in the BST, otherwise False.
        Example: after inserting 8, 5, 4 -> contains(4) is True, contains(9) is False.
        """
        # your code here
        return False
`,
  referenceSolution: `class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None


class BinarySearchTree:
    def __init__(self):
        self.root = None

    def insert(self, value):
        if self.root is None:
            self.root = Node(value)
            return
        current = self.root
        while current:
            if value == current.value:
                return
            if value < current.value:
                if current.left is None:
                    current.left = Node(value)
                    return
                current = current.left
            else:
                if current.right is None:
                    current.right = Node(value)
                    return
                current = current.right

    def contains(self, value):
        current = self.root
        while current is not None:
            if value == current.value:
                return True
            if value < current.value:
                current = current.left
            else:
                current = current.right
        return False
`,
  referenceHintNote:
    "Attach new Node to current.left or current.right when that child is None, then return. In contains, stop when current is None.",
  traceEntrypoint: `
bst = BinarySearchTree()
for v in [8, 5, 12, 4]:
    bst.insert(v)
bst.contains(4)
`,
  traceDescription: "Inserting [8, 5, 12, 4] and checking contains(4)",
  remediationTwist: {
    title: "Handle a duplicate value cleanly",
    instruction:
      "Make sure inserting an already-existing value (like 5 twice) does NOT create a duplicate node or crash. Update insert() so duplicates simply return, then click Re-verify fix.",
    pythonTest: `
bst = BinarySearchTree()
for v in [8, 5, 5, 12, 4]:
    bst.insert(v)
assert bst.root.value == 8
assert bst.root.left.value == 5
assert bst.root.left.right is None, "Duplicate 5 should not be inserted as a second node"
assert bst.root.left.left.value == 4
`,
    blindSpotId: "traversal-ref",
    twistHints: [
      {
        tier: "Hint 1 · Plain-English idea",
        text: "Right now, when `value` equals `current.value`, your `if value < current.value:` is False—so Python falls into `else:` and treats the duplicate like a larger number! You need an explicit equality check before branching left or right.",
      },
      {
        tier: "Hint 2 · Where to put it",
        text: "Put the duplicate check at the very top of your `while current:` loop, right before `if value < current.value:`. If they match, exit `insert()` immediately with `return`.",
      },
      {
        tier: "Hint 3 · Fill-in-the-blank pattern",
        text: "Fill in the two blanks inside your `while current:` loop:",
        pattern: `while current:\n    if value == ___:\n        ___\n    if value < current.value:`,
      },
    ],
  },
  transferChallenge: {
    id: "bst-transfer-count",
    title: "Count all nodes in a BST",
    prompt:
      "Apply your BST node & traversal understanding to a brand-new operation: implement `count_nodes(node)` that returns the total number of nodes in the subtree rooted at `node` (0 if `node` is `None`). No hints on your first attempt.",
    filename: "transfer_count_nodes.py",
    conceptTag: "Tree traversal transfer",
    blindSpotId: "null-base-case",
    starterCode: `class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right


def count_nodes(node):
    """Return total number of nodes in the tree rooted at node (0 if None)."""
    # your code here
    return 0
`,
    tests: [
      {
        id: "tr-empty",
        label: "returns 0 for an empty tree (None)",
        pythonTest: `assert count_nodes(None) == 0, "Empty tree has 0 nodes"`,
      },
      {
        id: "tr-single",
        label: "returns 1 for a single root node",
        pythonTest: `assert count_nodes(Node(8)) == 1, "Single node tree should return 1"`,
      },
      {
        id: "tr-multi",
        label: "counts all nodes across left and right subtrees",
        pythonTest: `
tree = Node(8, Node(5, Node(4), Node(7)), Node(12, Node(10)))
assert count_nodes(tree) == 6, "Tree with 6 nodes should return 6"
`,
      },
    ],
    remediationNote:
      "Every tree operation handles two cases: (1) Base case — if `node is None`, return `0`. (2) Recursive/traversal step — count `1` for the current node plus `count_nodes(node.left)` and `count_nodes(node.right)`.",
    remediationPattern: `def count_nodes(node):\n    if node is ___:\n        return 0\n    return 1 + count_nodes(node.___) + count_nodes(node.___)`,
  },
  findMistake: {
    id: "bst-find-mistake",
    title: "Find the Mistake · Broken BST Insert",
    prompt: "Inspect this AI-generated `insert` method. What actually goes wrong when you insert `5` after `8`?",
    buggyCode: `def insert(self, value):
    if self.root is None:
        self.root = Node(value)
        return
    current = self.root
    while current is not None:
        if value < current.value:
            current = current.left
        else:
            current = current.right
    current = Node(value)`,
    choices: [
      {
        id: "a",
        text: "Line 11 reassigns the local variable `current`, never linking `Node(5)` to `root.left`",
      },
      {
        id: "b",
        text: "The `while` loop crashes immediately with `AttributeError` on `self.root`",
      },
      {
        id: "c",
        text: "Nothing is wrong — Python automatically links `current` back to its parent",
      },
    ],
    correctChoiceId: "a",
    explanation:
      "Once `current` becomes `None`, the loop loses its reference to the parent node. Setting `current = Node(value)` only updates a local variable — you must assign `parent.left = Node(value)` before advancing.",
  },
  prerequisiteCheck: {
    id: "prereq-bst-order",
    question: "Quick readiness check: In a Binary Search Tree, if a node contains 8, where must 5 be placed?",
    choices: [
      { id: "a", text: "In the left subtree (smaller than 8)" },
      { id: "b", text: "In the right subtree (greater than 8)" },
      { id: "c", text: "Anywhere an empty child exists" },
    ],
    correctChoiceId: "a",
    refresher:
      "BST ordering invariant: every value smaller than a node goes in its LEFT subtree; every value greater goes in its RIGHT subtree.",
    blindSpotId: "traversal-ref",
  },
  steps: [
    {
      id: "bst-root",
      title: "Empty tree sets root",
      desc: "Initialize self.root when the tree has no nodes yet",
      goal: "When self.root is None, create Node(value), store it on self.root, and return.",
      example: {
        inputLabel: "bst.insert(8) on empty tree",
        outputLabel: "root = Node(8)",
        snapshot: {
          kind: "tree",
          root: [8, null, null],
          label: "After insert(8)",
        },
      },
      doneWhen: [{ testId: "t-root", text: "inserts root into an empty tree" }],
      codeRegionPattern: /def insert/,
      whyItWorks:
        "Checking `self.root is None` first gives the tree its starting anchor before any traversal runs.",
      selfExplain: {
        prompt: "Click the exact line in your code that stores the very first node on the tree.",
        validLinePattern: /self\.root\s*=\s*Node\(/,
        explanation: "`self.root = Node(value)` anchors the tree so future inserts have a root to walk from.",
        blindSpotId: "null-base-case",
      },
      misconceptions: [
        {
          id: "forgot-assign-root",
          label: "I didn't assign Node(value) to self.root when the tree was empty",
          explanation: "Without `self.root = Node(value)`, `self.root` stays `None` and the tree remains empty.",
          blindSpotId: "null-base-case",
          codePattern: /self\.root\s*=\s*Node\(/,
          matchWhenAbsent: true,
        },
        {
          id: "stored-raw-int",
          label: "I stored the raw integer instead of wrapping it in Node(value)",
          explanation: "Tree nodes must be `Node(value)` objects so they have `.value`, `.left`, and `.right`.",
          blindSpotId: "null-base-case",
          codePattern: /self\.root\s*=\s*value\b/,
        },
        {
          id: "forgot-return",
          label: "I forgot to return after setting self.root, so the rest of insert() ran too",
          explanation: "Always `return` right after setting `self.root` so you don't insert the same value twice.",
          blindSpotId: "traversal-ref",
        },
      ],
      conceptHint:
        "Inside `insert(self, value)`, check `if self.root is None:` first, wrap `value` in `Node(value)`, assign it to `self.root`, and `return`.",
      starterSteps: [
        "Check whether the tree is currently empty (`self.root is None`).",
        "Create a new node holding `value` by calling `Node(value)` and store it in `self.root`.",
        "Use `return` so the function finishes right away.",
      ],
      syntaxPattern: `if self.root is ___:\n    self.root = Node(___)\n    return`,
      parsons: {
        prompt: "Arrange the lines for handling an empty tree at the start of insert():",
        lines: [
          { id: "p1", text: "if self.root is None:", indent: 0 },
          { id: "p2", text: "self.root = Node(value)", indent: 1 },
          { id: "p3", text: "return", indent: 1 },
          { id: "pd1", text: "self.root = value", indent: 1, isDistractor: true },
        ],
        correctOrder: ["p1", "p2", "p3"],
      },
      snapshotProbe: `
bst = BinarySearchTree()
bst.insert(8)
_own_snapshot = {"kind": "tree", "root": _own_ser_tree(bst.root), "label": "After insert(8)"}
`,
      probeInputLabel: "bst.insert(8)",
      distractorSnapshot: {
        kind: "tree",
        root: [8, [8, null, null], null],
        label: "Duplicate 8 attached",
      },
      conceptBrief:
        "An empty BST has `self.root = None`. The first insertion must create `Node(value)` as `self.root` and exit immediately.",
      quickChips: [
        {
          label: "Why wrap value in Node(value)?",
          answer: "`Node` holds `.value`, `.left`, and `.right` so later inserts can attach children.",
        },
      ],
      learningObjective: "Initialize root node safely on an empty tree",
    },
    {
      id: "bst-one-level",
      title: "Attach one level (left vs right)",
      desc: "Place smaller values on the left child and larger values on the right",
      goal: "Compare value with the current node: attach to current.left when smaller, or current.right when larger.",
      example: {
        inputLabel: "insert(8), insert(5), insert(12)",
        outputLabel: "5 on left of 8 · 12 on right of 8",
        snapshot: {
          kind: "tree",
          root: [8, [5, null, null], [12, null, null]],
          label: "After insert(8, 5, 12)",
        },
      },
      doneWhen: [{ testId: "t-left-right", text: "attaches smaller values left and larger right" }],
      codeRegionPattern: /def insert/,
      whyItWorks:
        "Assigning directly to `current.left` or `current.right` mutates the parent node in memory instead of just moving a local variable.",
      selfExplain: {
        prompt: "Click the line in your code that actually attaches a new Node to a child pointer.",
        validLinePattern: /current\.(left|right)\s*=\s*Node\(/,
        explanation:
          "Writing to `current.left` or `current.right` links the new node onto the parent object.",
        blindSpotId: "traversal-ref",
      },
      misconceptions: [
        {
          id: "reassigned-current-only",
          label: "Reassigning `current = current.left` only moves a local variable—it doesn't attach to the tree",
          explanation:
            "Before moving `current`, check if `current.left is None`. If it is, assign `current.left = Node(value)` and return.",
          blindSpotId: "traversal-ref",
          codePattern: /current\.(left|right)\s*=\s*Node\(/,
          matchWhenAbsent: true,
        },
        {
          id: "flipped-comparison",
          label: "The `<` / `>` comparison is flipped, putting smaller values on the right",
          explanation: "In a BST, `value < current.value` always belongs on the LEFT branch.",
          blindSpotId: "traversal-ref",
          codePattern: /value\s*>\s*current\.value[\s\S]{0,40}left/,
        },
        {
          id: "overwrote-root",
          label: "I overwrote `self.root` instead of attaching to `root.left` / `root.right`",
          explanation: "Only set `self.root` when the tree is empty; otherwise attach to a child slot.",
          blindSpotId: "null-base-case",
        },
      ],
      conceptHint:
        "Check `if value < current.value:`. If `current.left is None`, attach `current.left = Node(value)` and `return`. Do the mirror for `right`.",
      starterSteps: [
        "Start a pointer at the top of the tree: `current = self.root`.",
        "Compare `value` with `current.value`. If smaller, check if `current.left is None`.",
        "If that left slot is empty, attach `current.left = Node(value)` and `return`. Mirror for `right`.",
      ],
      syntaxPattern: `current = self.root\nif value < current.value:\n    if current.left is None:\n        current.left = Node(___)\n        return`,
      parsons: {
        prompt: "Arrange the lines for handling the left branch inside your loop:",
        lines: [
          { id: "l1", text: "if value < current.value:", indent: 0 },
          { id: "l2", text: "if current.left is None:", indent: 1 },
          { id: "l3", text: "current.left = Node(value)", indent: 2 },
          { id: "l4", text: "return", indent: 2 },
          { id: "l5", text: "current = current.left", indent: 1 },
          { id: "ld1", text: "current = Node(value)", indent: 2, isDistractor: true },
        ],
        correctOrder: ["l1", "l2", "l3", "l4", "l5"],
      },
      snapshotProbe: `
bst = BinarySearchTree()
for v in [8, 5, 12]:
    bst.insert(v)
_own_snapshot = {"kind": "tree", "root": _own_ser_tree(bst.root), "label": "After insert(8, 5, 12)"}
`,
      probeInputLabel: "insert(8), insert(5), insert(12)",
      distractorSnapshot: {
        kind: "tree",
        root: [8, [12, null, null], [5, null, null]],
        label: "Flipped left/right",
      },
      conceptBrief:
        "Before stepping `current` down to a child, check if that child slot is `None` so you attach while you still hold the parent reference.",
      quickChips: [
        {
          label: "Why doesn't current = Node(value) work?",
          answer: "It only rebinds your local variable `current`; `parent.left` still points to `None`.",
        },
      ],
      learningObjective: "Preserve parent reference when attaching a new leaf node",
    },
    {
      id: "bst-deep-dup",
      title: "Attach at any depth + ignore duplicates",
      desc: "Walk down multiple levels in a loop and return early if value already exists",
      goal: "Loop until you reach an empty child slot at any depth, and return early without inserting if `value == current.value`.",
      example: {
        inputLabel: "insert(8, 5, 12, 4, 5)",
        outputLabel: "4 under 5.left · duplicate 5 ignored",
        snapshot: {
          kind: "tree",
          root: [8, [5, [4, null, null], null], [12, null, null]],
          label: "After insert(8, 5, 12, 4, 5)",
        },
      },
      doneWhen: [
        { testId: "t-deep", text: "inserts values multiple levels deep" },
        { testId: "t-dup", text: "ignores duplicate values without creating extra nodes" },
      ],
      codeRegionPattern: /while\s+current/,
      whyItWorks:
        "Looping advances `current` only when a child exists, and checking `value == current.value` exits cleanly on duplicates.",
      selfExplain: {
        prompt: "Click the line in your loop that advances `current` deeper down the tree.",
        validLinePattern: /current\s*=\s*current\.(left|right)/,
        explanation:
          "Advancing `current = current.left` or `current.right` lets the loop repeat the exact same decision at any depth.",
        blindSpotId: "traversal-ref",
      },
      misconceptions: [
        {
          id: "no-dup-guard",
          label: "Duplicates fall into the `else:` branch and get attached as a second node on the right",
          explanation:
            "Check `if value == current.value: return` before branching left/right so duplicates are ignored.",
          blindSpotId: "traversal-ref",
          codePattern: /value\s*==\s*current\.value/,
          matchWhenAbsent: true,
        },
        {
          id: "no-loop",
          label: "Without a `while` loop, insertion only checks one level below root",
          explanation: "Wrap the comparison in `while current:` so traversal continues down to any empty leaf slot.",
          blindSpotId: "traversal-ref",
          codePattern: /\bwhile\b/,
          matchWhenAbsent: true,
        },
        {
          id: "infinite-loop",
          label: "A branch forgets to advance `current` or `return`, causing an infinite loop",
          explanation: "Every path through the loop must either `return` or advance `current` to a child.",
          blindSpotId: "loop-bounds",
          errorPattern: /infinite loop/i,
        },
      ],
      conceptHint:
        "At the top of `while current:`, add `if value == current.value: return`. Then either attach + `return` when a child is `None`, or advance `current`.",
      starterSteps: [
        "Wrap your left/right comparison in `while current:` so it keeps walking down.",
        "At the top of the loop, if `value == current.value`, `return` to ignore duplicates.",
        "When a child already exists (not `None`), step down: `current = current.left` (or `.right`).",
      ],
      syntaxPattern: `while current:\n    if value == current.value:\n        return\n    if value < current.value:\n        if current.left is None:\n            current.left = Node(value)\n            return\n        current = ___`,
      parsons: {
        prompt: "Arrange the loop skeleton for multi-level insertion with duplicate handling:",
        lines: [
          { id: "d1", text: "current = self.root", indent: 0 },
          { id: "d2", text: "while current:", indent: 0 },
          { id: "d3", text: "if value == current.value:", indent: 1 },
          { id: "d4", text: "return", indent: 2 },
          { id: "d5", text: "if value < current.value: ...", indent: 1 },
          { id: "dd1", text: "current.right = Node(value)", indent: 2, isDistractor: true },
        ],
        correctOrder: ["d1", "d2", "d3", "d4", "d5"],
      },
      snapshotProbe: `
bst = BinarySearchTree()
for v in [8, 5, 12, 4, 5]:
    bst.insert(v)
_own_snapshot = {"kind": "tree", "root": _own_ser_tree(bst.root), "label": "After insert(8, 5, 12, 4, 5)"}
`,
      probeInputLabel: "insert(8, 5, 12, 4, 5)",
      distractorSnapshot: {
        kind: "tree",
        root: [8, [5, [4, null, null], [5, null, null]], [12, null, null]],
        label: "Duplicate 5 attached on right",
      },
      conceptBrief:
        "Handle duplicates explicitly (`if value == current.value: return`) so they don't slip into the `else` branch.",
      quickChips: [
        {
          label: "Why does `else:` catch duplicates?",
          answer: "When `value == current.value`, `value < current.value` is False, so an unguarded `else:` treats it as greater.",
        },
      ],
      learningObjective: "Handle arbitrary depth traversal and duplicate values",
    },
    {
      id: "bst-contains",
      title: "Search with contains()",
      desc: "Walk left/right while current is not None and return True or False",
      goal: "Start at self.root and walk left/right until you either find value (return True) or hit None (return False).",
      example: {
        inputLabel: "contains(4) on [8, 5, 12, 4]",
        outputLabel: "8 → 5 → 4 ⇒ True",
        snapshot: {
          kind: "tree",
          root: [8, [5, [4, null, null], null], [12, null, null]],
          label: "contains(4) → True · contains(99) → False",
          returned: "True",
        },
      },
      doneWhen: [{ testId: "t-contains", text: "finds existing values and returns False when missing" }],
      codeRegionPattern: /def contains/,
      whyItWorks:
        "Guarding the loop with `while current is not None:` prevents `AttributeError` when a target isn't in the tree.",
      selfExplain: {
        prompt: "Click the line in `contains()` that stops the loop safely when a value is missing.",
        validLinePattern: /while\s+current/,
        explanation: "`while current is not None:` exits the loop cleanly as soon as traversal falls off a leaf.",
        blindSpotId: "null-base-case",
      },
      misconceptions: [
        {
          id: "deref-none",
          label: "I read `current.value` without checking that `current` is not `None`",
          explanation: "Always guard with `while current is not None:` before accessing `current.value`.",
          blindSpotId: "null-base-case",
          errorPattern: /NoneType/i,
        },
        {
          id: "always-false",
          label: "`contains()` still returns `False` without traversing from `self.root`",
          explanation: "Walk `current = self.root` in a `while current:` loop and return `True` on `value == current.value`.",
          blindSpotId: "null-base-case",
          codePattern: /def contains[\s\S]*return True/,
          matchWhenAbsent: true,
        },
        {
          id: "wrong-branch-search",
          label: "Search walked the wrong direction (`<` went right instead of left)",
          explanation: "Mirror `insert`: when `value < current.value`, move `current = current.left`.",
          blindSpotId: "traversal-ref",
        },
      ],
      conceptHint:
        "Set `current = self.root`. Loop `while current is not None:`: return `True` if `value == current.value`, move left if smaller, else right. After the loop, `return False`.",
      starterSteps: [
        "Start `current = self.root` and loop `while current is not None:`.",
        "If `value == current.value`, you found it—`return True`.",
        "Otherwise step `current` left if `value < current.value`, else right. After the loop, `return False`.",
      ],
      syntaxPattern: `current = self.root\nwhile current is not None:\n    if value == current.value:\n        return ___\n    if value < current.value:\n        current = current.___\n    else:\n        current = current.___\nreturn False`,
      parsons: {
        prompt: "Arrange the lines for contains(self, value):",
        lines: [
          { id: "c1", text: "current = self.root", indent: 0 },
          { id: "c2", text: "while current is not None:", indent: 0 },
          { id: "c3", text: "if value == current.value: return True", indent: 1 },
          { id: "c4", text: "current = current.left if value < current.value else current.right", indent: 1 },
          { id: "c5", text: "return False", indent: 0 },
          { id: "cd1", text: "return True", indent: 0, isDistractor: true },
        ],
        correctOrder: ["c1", "c2", "c3", "c4", "c5"],
      },
      snapshotProbe: `
bst = BinarySearchTree()
for v in [8, 5, 12, 4]:
    bst.insert(v)
res = bst.contains(4)
_own_snapshot = {"kind": "tree", "root": _own_ser_tree(bst.root), "label": f"contains(4) → {res}", "returned": str(res)}
`,
      probeInputLabel: "bst.contains(4) on [8, 5, 12, 4]",
      distractorSnapshot: {
        kind: "tree",
        root: [8, [5, [4, null, null], null], [12, null, null]],
        label: "contains(4) → None",
        returned: "None",
      },
      conceptBrief:
        "Walk down from `self.root` while `current is not None`, returning `True` on a match and `False` if you reach `None`.",
      quickChips: [
        {
          label: "What if the tree is empty?",
          answer: "`current` starts as `None`, the `while` loop never runs, and `return False` runs safely.",
        },
      ],
      learningObjective: "Guard traversal against None dereferences in search",
    },
  ],
  tests: [
    {
      id: "t-root",
      stepIndex: 0,
      label: "inserts root into an empty tree",
      blindSpotId: "null-base-case",
      pythonTest: `
bst = BinarySearchTree()
bst.insert(8)
assert bst.root is not None and bst.root.value == 8, "Root node should hold 8"
`,
    },
    {
      id: "t-left-right",
      stepIndex: 1,
      label: "attaches smaller values left and larger right",
      blindSpotId: "traversal-ref",
      pythonTest: `
bst = BinarySearchTree()
bst.insert(8)
bst.insert(5)
bst.insert(12)
assert bst.root.left is not None and bst.root.left.value == 5, "5 should attach to root.left"
assert bst.root.right is not None and bst.root.right.value == 12, "12 should attach to root.right"
`,
    },
    {
      id: "t-deep",
      stepIndex: 2,
      label: "inserts values multiple levels deep",
      blindSpotId: "traversal-ref",
      pythonTest: `
bst = BinarySearchTree()
for v in [8, 5, 12, 4, 7, 10]:
    bst.insert(v)
assert bst.root.left.left is not None and bst.root.left.left.value == 4, "4 should attach under 5.left"
assert bst.root.left.right is not None and bst.root.left.right.value == 7, "7 should attach under 5.right"
assert bst.root.right.left is not None and bst.root.right.left.value == 10, "10 should attach under 12.left"
`,
    },
    {
      id: "t-dup",
      stepIndex: 2,
      label: "ignores duplicate values without creating extra nodes",
      blindSpotId: "traversal-ref",
      pythonTest: `
bst = BinarySearchTree()
for v in [8, 5, 5, 12, 4]:
    bst.insert(v)
assert bst.root.left.value == 5
assert bst.root.left.right is None, "Duplicate 5 should not be attached as a second node"
`,
    },
    {
      id: "t-contains",
      stepIndex: 3,
      label: "finds existing values and returns False when missing",
      blindSpotId: "null-base-case",
      pythonTest: `
bst = BinarySearchTree()
assert bst.contains(8) is False, "Empty tree should return False"
for v in [8, 5, 12, 4]:
    bst.insert(v)
assert bst.contains(4) is True, "Should find 4"
assert bst.contains(12) is True, "Should find 12"
assert bst.contains(99) is False, "Should return False for missing value 99"
`,
    },
  ],
  deterministicRules: [
    {
      id: "rule-lost-parent",
      blindSpotId: "traversal-ref",
      pattern: /current\.(left|right)\s*=\s*Node\(/,
      matchMeansTriggered: false,
      title: "RETHINK THIS PATH",
      message:
        "Your loop updates `current`, but never assigns `Node(value)` to `current.left` or `current.right` before moving on.",
      hintLinePattern: /current\s*=\s*current\.(left|right)/,
    },
  ],
};
