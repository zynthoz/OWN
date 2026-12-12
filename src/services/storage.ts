import type {
  Assignment,
  BlindSpotRecord,
  CalendarEvent,
  CodeSnapshot,
  DifficultyCategory,
  LearningProfile,
  OwnershipReceipt,
  PersistedState,
  SerializedCustomAssignment,
  SpacedReviewItem,
} from "../types/own";

const STORAGE_KEY = "own_mvp_v2";

export const DEFAULT_BLIND_SPOTS: BlindSpotRecord[] = [
  {
    id: "loop-bounds",
    title: "Off-by-one loop bounds",
    tag: "Iteration",
    desc: "Loops stop one index early or use < instead of <= when both endpoints are inclusive.",
    triggerCount: 2,
    state: "confirmed",
    category: "algorithmic",
    trend: "Needs focus",
    color: "red",
    puzzleIds: ["index-boundary", "predict-output", "choose-invariant"],
    snapshots: [
      {
        assignmentId: "binary-search",
        assignmentTitle: "Assignment 4: Binary Search & Bounds",
        timestamp: "2 days ago",
        highlightLine: 3,
        note: "Used low < high instead of low <= high, skipping single-element slices.",
        snippet: `def binary_search(nums, target):\n    low, high = 0, len(nums) - 1\n    while low < high:\n        mid = (low + high) // 2`,
      },
    ],
    evidence: {
      independentAttempts: 1,
      assistedAttempts: 2,
      confidence: "high",
      lastDemonstratedAt: "2 days ago",
      remediationHistory: [],
    },
  },
  {
    id: "null-base-case",
    title: "Unhandled null / base cases",
    tag: "Recursion",
    desc: "Traversal paths dereference a node before checking whether it is None.",
    triggerCount: 1,
    state: "suspected",
    category: "implementation",
    trend: "Improving",
    color: "amber",
    puzzleIds: ["fix-base-case", "null-path"],
    snapshots: [
      {
        assignmentId: "bst",
        assignmentTitle: "Assignment 3: Binary Search Tree",
        timestamp: "4 days ago",
        highlightLine: 2,
        note: "Accessed node.value before checking if node is None.",
        snippet: `def _search(self, node, value):\n    if node.value == value:\n        return True`,
      },
    ],
    evidence: {
      independentAttempts: 2,
      assistedAttempts: 1,
      confidence: "low",
      lastDemonstratedAt: "4 days ago",
      remediationHistory: ["Completed Null path drill"],
    },
  },
  {
    id: "traversal-ref",
    title: "Losing traversal references",
    tag: "Data structures",
    desc: "Pointer updates reassign a local variable to None instead of linking the new child to its parent.",
    triggerCount: 1,
    state: "suspected",
    category: "conceptual",
    trend: "New pattern",
    color: "amber",
    puzzleIds: ["pointer-trace", "choose-invariant"],
    snapshots: [
      {
        assignmentId: "bst",
        assignmentTitle: "Assignment 3: Binary Search Tree",
        timestamp: "Yesterday",
        highlightLine: 4,
        note: "Reassigned local variable current instead of linking current.left = Node(value).",
        snippet: `current = self.root\nwhile current:\n    if value < current.value:\n        current = current.left`,
      },
    ],
    evidence: {
      independentAttempts: 1,
      assistedAttempts: 1,
      confidence: "low",
      lastDemonstratedAt: "Yesterday",
      remediationHistory: [],
    },
  },
];

export const DEFAULT_CALENDAR_EVENTS: CalendarEvent[] = [
  {
    id: "ev-review-1",
    year: 2026,
    month: 11,
    day: 14,
    title: "5-min recursion & pointer review",
    time: "6:00 PM",
    kind: "review",
    recommendedFocus: "Pointer attachment and None base cases",
    blindSpotIds: ["traversal-ref", "null-base-case"],
  },
  {
    id: "ev-assess-1",
    year: 2026,
    month: 11,
    day: 16,
    title: "BST Verification Quiz",
    time: "10:00 AM",
    kind: "assessment",
    recommendedFocus: "Traversal references and recursion base cases.",
    blindSpotIds: ["traversal-ref", "null-base-case"],
  },
  {
    id: "ev-deadline-1",
    year: 2026,
    month: 11,
    day: 21,
    title: "Binary Search assignment due",
    time: "11:59 PM",
    kind: "deadline",
    recommendedFocus: "Inclusive vs. exclusive loop bounds.",
    blindSpotIds: ["loop-bounds"],
  },
];

export const DEFAULT_SPACED_REVIEWS: SpacedReviewItem[] = [
  {
    id: "sr-bst-1",
    conceptId: "traversal-ref",
    conceptTitle: "BST Pointer Attachment",
    blindSpotId: "traversal-ref",
    intervalDays: 1,
    dueDateIso: "2026-12-13",
    format: "trace",
    puzzleId: "pointer-trace",
  },
  {
    id: "sr-bs-1",
    conceptId: "loop-bounds",
    conceptTitle: "Inclusive Loop Bounds",
    blindSpotId: "loop-bounds",
    intervalDays: 3,
    dueDateIso: "2026-12-15",
    format: "predict",
    puzzleId: "index-boundary",
  },
];

export const DEFAULT_LEARNING_PROFILE: LearningProfile = {
  accuracy: { passedSteps: 2, totalRuns: 3 },
  independence: { independentSolves: 2, assistedSolves: 1, totalHintsUsed: 1 },
  understanding: { dissectCorrect: 2, dissectTotal: 3 },
  retention: { retrievalPassed: 1, retrievalTotal: 2 },
  transfer: { independentTransfers: 0, assistedTransfers: 0, totalTransfers: 0 },
};

export function createInitialState(starterByAssignment: Record<string, string>): PersistedState {
  return {
    version: 2,
    activeAssignmentId: "bst",
    codeByAssignment: { ...starterByAssignment },
    blindSpots: DEFAULT_BLIND_SPOTS,
    completedPuzzleIds: [],
    receipts: [],
    calendarEvents: DEFAULT_CALENDAR_EVENTS,
    spacedReviews: DEFAULT_SPACED_REVIEWS,
    learningProfile: DEFAULT_LEARNING_PROFILE,
    prerequisiteDoneIds: [],
    customAssignments: [],
    apiKey: "",
    totalTokensUsed: 0,
    guideMode: "on",
  };
}

/** Migrates older localStorage records safely without wiping user code drafts */
function normalizeBlindSpots(raw?: Partial<BlindSpotRecord>[]): BlindSpotRecord[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_BLIND_SPOTS;
  return raw.map((b, i) => {
    const fallback = DEFAULT_BLIND_SPOTS[i] ?? DEFAULT_BLIND_SPOTS[0];
    return {
      ...fallback,
      ...b,
      state: b.state ?? ((b.triggerCount ?? 0) >= 2 ? "confirmed" : "suspected"),
      category: b.category ?? fallback.category,
      evidence: {
        ...fallback.evidence,
        ...(b.evidence ?? {}),
      },
    };
  });
}

export function loadState(starterByAssignment: Record<string, string>): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState(starterByAssignment);
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const base = createInitialState(starterByAssignment);
    return {
      ...base,
      ...parsed,
      version: 2,
      codeByAssignment: {
        ...starterByAssignment,
        ...(parsed.codeByAssignment ?? {}),
      },
      blindSpots: normalizeBlindSpots(parsed.blindSpots),
      spacedReviews: parsed.spacedReviews ?? base.spacedReviews,
      learningProfile: {
        ...base.learningProfile,
        ...(parsed.learningProfile ?? {}),
      },
      prerequisiteDoneIds: parsed.prerequisiteDoneIds ?? [],
      customAssignments: parsed.customAssignments ?? [],
    };
  } catch {
    return createInitialState(starterByAssignment);
  }
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * 3-state Misconception Classification:
 * - 1st miss -> "suspected" (low confidence — never over-labels a single slip)
 * - 2nd+ miss (or repeated across stages) -> "confirmed" (medium/high confidence)
 */
export function recordBlindSpotTrigger(
  blindSpots: BlindSpotRecord[],
  blindSpotId: string,
  snapshot: CodeSnapshot,
  category?: DifficultyCategory,
  wasAssisted = false,
): BlindSpotRecord[] {
  return blindSpots.map((bs) => {
    if (bs.id !== blindSpotId) return bs;
    const nextCount = bs.triggerCount + 1;
    const nextState: BlindSpotRecord["state"] = nextCount >= 2 ? "confirmed" : "suspected";
    const nextConfidence: BlindSpotRecord["evidence"]["confidence"] =
      nextCount >= 3 ? "high" : nextCount === 2 ? "medium" : "low";
    return {
      ...bs,
      triggerCount: nextCount,
      state: nextState,
      category: category ?? bs.category,
      trend: nextState === "confirmed" ? "Needs focus" : "New pattern",
      color: nextState === "confirmed" ? "red" : "amber",
      snapshots: [snapshot, ...bs.snapshots].slice(0, 5),
      evidence: {
        ...bs.evidence,
        independentAttempts: bs.evidence.independentAttempts + (wasAssisted ? 0 : 1),
        assistedAttempts: bs.evidence.assistedAttempts + (wasAssisted ? 1 : 0),
        confidence: nextConfidence,
        lastDemonstratedAt: "Just now",
      },
    };
  });
}

export function markBlindSpotImproved(
  blindSpots: BlindSpotRecord[],
  blindSpotId: string,
  remediationNote?: string,
): BlindSpotRecord[] {
  return blindSpots.map((bs) => {
    if (bs.id !== blindSpotId) return bs;
    return {
      ...bs,
      state: "improving",
      trend: "Improving",
      color: "amber",
      evidence: {
        ...bs.evidence,
        lastDemonstratedAt: "Just now",
        remediationHistory: remediationNote
          ? [remediationNote, ...bs.evidence.remediationHistory].slice(0, 5)
          : bs.evidence.remediationHistory,
      },
    };
  });
}

export function appendReceipt(
  receipts: OwnershipReceipt[],
  receipt: OwnershipReceipt,
): OwnershipReceipt[] {
  return [receipt, ...receipts.filter((r) => r.id !== receipt.id)];
}

/**
 * Adaptive Spaced Retrieval scheduler:
 * - Independent success -> expand interval (1 -> 3 -> 7 -> 14 days) and rotate format
 * - Assisted success -> keep shorter interval (1 or 3 days)
 * - Failure -> schedule earlier targeted review (Day 1)
 */
const NEXT_FORMAT: Record<SpacedReviewItem["format"], SpacedReviewItem["format"]> = {
  trace: "predict",
  predict: "find-mistake",
  "find-mistake": "explain",
  explain: "transfer",
  transfer: "trace",
};

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(baseIso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function updateSpacedRetrieval(
  reviews: SpacedReviewItem[],
  blindSpotId: string,
  conceptTitle: string,
  outcome: "independent" | "assisted" | "failed",
  todayIso = "2026-12-12",
  puzzleId?: string,
): SpacedReviewItem[] {
  const existing = reviews.find((r) => r.blindSpotId === blindSpotId);
  const nextInterval = (curr: number) => {
    if (outcome === "failed") return 1;
    if (outcome === "assisted") return Math.min(3, Math.max(1, curr));
    if (curr <= 1) return 3;
    if (curr <= 3) return 7;
    return 14;
  };

  if (existing) {
    const days = nextInterval(existing.intervalDays);
    return reviews.map((r) =>
      r.id === existing.id
        ? {
            ...r,
            intervalDays: days,
            dueDateIso: addDaysIso(todayIso, days),
            format: NEXT_FORMAT[r.format],
            lastOutcome: outcome,
          }
        : r,
    );
  }

  const days = outcome === "independent" ? 3 : 1;
  return [
    ...reviews,
    {
      id: `sr-${blindSpotId}-${Date.now()}`,
      conceptId: blindSpotId,
      conceptTitle,
      blindSpotId,
      intervalDays: days,
      dueDateIso: addDaysIso(todayIso, days),
      format: "predict",
      puzzleId,
      lastOutcome: outcome,
    },
  ];
}

function safeRegex(pattern: string, fallback: RegExp): RegExp {
  try {
    return new RegExp(pattern);
  } catch {
    return fallback;
  }
}

/** Converts a JSON-stored teacher-created assignment into a live runnable OWN Assignment */
export function hydrateCustomAssignment(s: SerializedCustomAssignment): Assignment {
  return {
    id: s.id,
    course: s.course,
    title: s.title,
    filename: s.filename,
    estimatedMinutes: s.estimatedMinutes,
    visualizerKind: s.visualizerKind,
    isCustom: true,
    brief: s.brief,
    starterCode: s.starterCode,
    referenceSolution: s.referenceSolution,
    referenceHintNote: s.brief,
    traceEntrypoint: s.traceEntrypoint,
    traceDescription: s.traceDescription,
    remediationTwist: s.remediationTwist,
    transferChallenge: s.transferChallenge,
    findMistake: s.findMistake,
    prerequisiteCheck: s.prerequisiteCheck,
    steps: s.steps.map((st) => ({
      id: st.id,
      title: st.title,
      desc: st.desc,
      goal: st.goal,
      example: st.example,
      doneWhen: st.doneWhen,
      codeRegionPattern: safeRegex(st.codeRegionRegex, /def /),
      whyItWorks: st.whyItWorks,
      selfExplain: {
        prompt: st.selfExplain.prompt,
        validLinePattern: safeRegex(st.selfExplain.validLineRegex, /return/),
        explanation: st.selfExplain.explanation,
        blindSpotId: st.selfExplain.blindSpotId || "traversal-ref",
      },
      misconceptions: st.misconceptions,
      conceptHint: st.conceptHint,
      starterSteps: st.starterSteps,
      syntaxPattern: st.syntaxPattern,
      parsons: st.parsons,
      snapshotProbe: st.snapshotProbe,
      probeInputLabel: st.probeInputLabel,
      distractorSnapshot: st.distractorSnapshot,
      conceptBrief: st.goal,
      quickChips: [],
      learningObjective: st.learningObjective,
    })),
    tests: s.tests,
    deterministicRules: [],
  };
}
