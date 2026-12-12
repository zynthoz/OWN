export type View = "workspace" | "blind" | "puzzles" | "calendar" | "teacher";
export type Stage = "build" | "dissect" | "remediate" | "verified";
export type GuideMode = "on" | "light";
export type MentorAssistanceLevel = 1 | 2 | 3 | 4;
export type BlindSpotState = "suspected" | "confirmed" | "improving";
export type DifficultyCategory =
  | "conceptual"
  | "syntax"
  | "implementation"
  | "algorithmic"
  | "prerequisite"
  | "careless";

export interface TransferChallenge {
  id: string;
  title: string;
  prompt: string;
  filename: string;
  starterCode: string;
  conceptTag: string;
  blindSpotId: string;
  tests: { id: string; label: string; pythonTest: string }[];
  /** Shown only AFTER a failed independent attempt */
  remediationNote: string;
  remediationPattern: string;
}

export interface FindMistakeActivity {
  id: string;
  title: string;
  prompt: string;
  buggyCode: string;
  choices: { id: string; text: string }[];
  correctChoiceId: string;
  explanation: string;
}

export interface PrerequisiteCheck {
  id: string;
  question: string;
  choices: { id: string; text: string }[];
  correctChoiceId: string;
  refresher: string;
  blindSpotId: string;
}

// ---------- Interactive Visual Dry-Run & Snapshot Types (0 tokens, fixed React templates) ----------

export interface TreeNodeSpec {
  id: string;
  value: number;
  left?: string;
  right?: string;
}

/** Compact recursive tree snapshot produced by Pyodide probe: [value, left, right] | null */
export type TreeSnapshotNode = [number, TreeSnapshotNode | null, TreeSnapshotNode | null];

export interface ArrayIterSnapshot {
  iter: number;
  low: number;
  mid: number;
  high: number;
  returned?: number;
  stuck?: boolean;
}

export interface CallStackFrame {
  call: string;
  depth: number;
  note?: string;
  returns?: string;
}

export interface IoRowSnapshot {
  input: string;
  output: string;
  passed?: boolean;
}

export type StructureSnapshot =
  | {
      kind: "tree";
      root: TreeSnapshotNode | null;
      label?: string;
      returned?: string;
    }
  | {
      kind: "array";
      array: number[];
      target: number;
      iterations: ArrayIterSnapshot[];
      returned?: number | null;
      stuck?: boolean;
    }
  | {
      kind: "call-stack";
      label?: string;
      frames: CallStackFrame[];
      returned?: string;
    }
  | {
      kind: "io-table";
      label?: string;
      rows: IoRowSnapshot[];
    };

export interface NodePointerDryRunConfig {
  kind: "node-pointer";
  title: string;
  prompt: string;
  nodes: Record<string, TreeNodeSpec>;
  rootId: string;
  candidateValues: number[];
  mode: "insert" | "search";
}

export interface ArrayLoopDryRunConfig {
  kind: "array-loop";
  title: string;
  prompt: string;
  array: number[];
  candidateTargets: number[];
  mode: "binary-search" | "bound-check";
}

export type DryRunConfig = NodePointerDryRunConfig | ArrayLoopDryRunConfig;

// ---------- v2 Subgoal Step Types ----------

export interface StepExample {
  inputLabel: string;
  outputLabel: string;
  snapshot: StructureSnapshot;
}

export interface StepMisconception {
  id: string;
  label: string;
  explanation: string;
  blindSpotId: string;
  /** Optional regex matched against student code or error to identify the best-fit misconception */
  codePattern?: RegExp;
  matchWhenAbsent?: boolean;
  errorPattern?: RegExp;
}

export interface StepParsonsLine {
  id: string;
  text: string;
  indent: number;
  isDistractor?: boolean;
}

export interface StepParsonsConfig {
  prompt: string;
  lines: StepParsonsLine[];
  correctOrder: string[];
}

export interface StepSelfExplain {
  prompt: string;
  validLinePattern: RegExp;
  explanation: string;
  blindSpotId: string;
}

export interface QuickHelpChip {
  label: string;
  answer: string;
}

export interface DeterministicRule {
  id: string;
  blindSpotId: string;
  pattern: RegExp;
  matchMeansTriggered: boolean;
  title: string;
  message: string;
  hintLinePattern?: RegExp;
}

export interface UnitTestCase {
  id: string;
  stepIndex: number;
  label: string;
  pythonTest: string;
  blindSpotId?: string;
}

export interface RoadmapStep {
  id: string;
  title: string;
  desc: string;
  /** 1-sentence clear objective shown on the Task Card */
  goal: string;
  /** Concrete visual example (input → expected output) */
  example: StepExample;
  /** Checklist tied to this step's tests */
  doneWhen: { testId: string; text: string }[];
  /** Regex matching the region of code this step edits (for subtle highlight) */
  codeRegionPattern: RegExp;
  /** 1-line explanation shown when this step passes */
  whyItWorks: string;
  /** 1-tap self-explanation check before unlocking next step */
  selfExplain: StepSelfExplain;
  /** Authored misconceptions for Hypothesis step (0 tokens) */
  misconceptions: StepMisconception[];
  /** Targeted conceptual hint shown on attempt 3 */
  conceptHint: string;
  /** Plain-English 1-2-3 recipe for students who don't know how to start */
  starterSteps?: string[];
  /** Fill-in-the-blank Python syntax pattern (uses ___ blanks, never copy-paste answers) */
  syntaxPattern?: string;
  /** Reorder-the-lines fallback shown on demand or attempt 4+ (0 tokens) */
  parsons: StepParsonsConfig;
  /** Python snippet run on BOTH student & reference code to capture snapshots for this step's walkthrough */
  snapshotProbe: string;
  /** Human-readable description of the probe input */
  probeInputLabel: string;
  /** 3rd distractor snapshot for Predict step */
  distractorSnapshot: StructureSnapshot;
  conceptBrief: string;
  quickChips: QuickHelpChip[];
  dryRun?: DryRunConfig;
  learningObjective: string;
}

export interface Assignment {
  id: string;
  course: string;
  title: string;
  filename: string;
  estimatedMinutes: number;
  /** Which interactive visualizer OWN adapts to for this assignment */
  visualizerKind?: "tree" | "array" | "call-stack" | "io-table";
  /** True for assignments generated by a teacher from uploaded material */
  isCustom?: boolean;
  /** Full assignment brief shown in the 'Full brief' modal */
  brief: string;
  /** Clean starting workspace: signatures + docstrings + '# your code here' (no pre-written bugs) */
  starterCode: string;
  /** Hidden working reference solution run alongside student code in Pyodide (0 tokens, never shown) */
  referenceSolution: string;
  referenceHintNote: string;
  traceEntrypoint: string;
  traceDescription: string;
  remediationTwist: {
    title: string;
    instruction: string;
    pythonTest: string;
    blindSpotId: string;
    twistHints?: { tier: string; text: string; pattern?: string }[];
  };
  /** Check 4: Independent transfer challenge using the same concept in an unfamiliar context */
  transferChallenge: TransferChallenge;
  /** Pre-validated buggy implementation for the optional "Find the Mistake" activity (0 tokens) */
  findMistake: FindMistakeActivity;
  /** Lightweight 1-question prerequisite diagnostic (optional, non-blocking) */
  prerequisiteCheck?: PrerequisiteCheck;
  steps: RoadmapStep[];
  tests: UnitTestCase[];
  deterministicRules: DeterministicRule[];
}

// ---------- Pyodide Execution, Trace & Divergence ----------

export interface TraceFrame {
  step: number;
  line: number;
  func: string;
  locals: Record<string, string>;
}

export interface TestRunResult {
  id: string;
  stepIndex: number;
  label: string;
  passed: boolean;
  error?: string;
  plainError?: string;
  errorLine?: number;
  blindSpotId?: string;
}

export interface LogicFeedbackItem {
  kind: "pass" | "warn";
  title: string;
  message: string;
  line?: number;
}

export interface DivergenceReport {
  kind: "wrong-state" | "crash" | "infinite-loop" | "syntax";
  stepIndex: number;
  testId: string;
  testLabel: string;
  operationLabel: string;
  expectedSnapshot: StructureSnapshot;
  actualSnapshot: StructureSnapshot;
  distractorSnapshot: StructureSnapshot;
  plainError?: string;
  rawError?: string;
  divergenceLine: number;
  divergenceFrameIndex: number;
  frames: TraceFrame[];
  matchedMisconceptionId: string;
}

export interface ExecutionResult {
  ok: boolean;
  syntaxError?: { message: string; plainMessage: string; line?: number };
  tests: TestRunResult[];
  stdout: string;
  trace: TraceFrame[];
  feedback: LogicFeedbackItem[];
  divergence?: DivergenceReport | null;
}

// ---------- Dissect & Remediation (Ownership Gate) ----------

export interface PlayComputerChallenge {
  kind: "play-computer";
  id: string;
  conceptTag: string;
  blindSpotId: string;
  prompt: string;
  focusLine: number;
  traceSnapshot: TraceFrame;
  variableName: string;
  choices: string[];
  correctChoice: string;
  explanation: string;
}

export interface PinpointChallenge {
  kind: "pinpoint";
  id: string;
  conceptTag: string;
  blindSpotId: string;
  prompt: string;
  validLines: number[];
  focusRange: [number, number];
  explanation: string;
}

export interface MutationChallenge {
  kind: "mutation";
  id: string;
  conceptTag: string;
  blindSpotId: string;
  prompt: string;
  targetLine: number;
  originalLine: string;
  mutatedLine: string;
  choices: { id: string; text: string }[];
  correctChoiceId: string;
  explanation: string;
}

export type DissectChallenge = PlayComputerChallenge | PinpointChallenge | MutationChallenge;

export interface RemediationHint {
  tier: string;
  text: string;
}

export interface DissectSession {
  source: "llm" | "deterministic";
  tokensUsed: number;
  challenges: DissectChallenge[];
  remediationHints: RemediationHint[];
  focusLines: number[];
}

export interface DissectAnswerRecord {
  challengeId: string;
  conceptTag: string;
  blindSpotId: string;
  correct: boolean;
}

// ---------- Blind Spots, Ownership Receipts, Puzzles, Calendar ----------

export interface CodeSnapshot {
  assignmentId: string;
  assignmentTitle: string;
  timestamp: string;
  snippet: string;
  highlightLine: number;
  note: string;
}

export interface BlindSpotEvidence {
  independentAttempts: number;
  assistedAttempts: number;
  confidence: "low" | "medium" | "high";
  lastDemonstratedAt: string;
  remediationHistory: string[];
}

export interface BlindSpotRecord {
  id: string;
  title: string;
  tag: string;
  desc: string;
  triggerCount: number;
  state: BlindSpotState;
  category: DifficultyCategory;
  trend: "Needs focus" | "Improving" | "New pattern";
  color: "red" | "amber";
  puzzleIds: string[];
  snapshots: CodeSnapshot[];
  evidence: BlindSpotEvidence;
}

export interface VerificationOutcomes {
  implementationVerified: boolean;
  understandingDemonstrated: boolean;
  transferDemonstrated: "independent" | "assisted" | "pending";
}

export interface OwnershipReceipt {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  course: string;
  verifiedAt: string;
  conceptsVerified: string[];
  dissectScore: string;
  remediatedGaps: string[];
  tokensUsed: number;
  codeLineCount: number;
  outcomes: VerificationOutcomes;
  /** Max Progressive Guide level pulled across the assignment (0 = fully independent) */
  maxGuideLevelUsed?: number;
}

export type PuzzleKind = "pointer-trace" | "line-pinpoint" | "array-bounds" | "output-predict";

export interface PuzzleDefinition {
  id: string;
  title: string;
  desc: string;
  conceptTag: string;
  blindSpotId: string;
  durationMin: number;
  kind: PuzzleKind;
  payload:
    | {
        kind: "pointer-trace";
        nodes: Record<string, TreeNodeSpec>;
        rootId: string;
        targetValue: number;
        mode: "insert" | "search";
        takeaway: string;
      }
    | {
        kind: "line-pinpoint";
        filename: string;
        code: string[];
        prompt: string;
        validLines: number[];
        takeaway: string;
      }
    | {
        kind: "array-bounds";
        array: number[];
        target: number;
        prompt: string;
        correctOperator: "<" | "<=";
        correctInitHigh: "len(arr)" | "len(arr) - 1";
        takeaway: string;
      }
    | {
        kind: "output-predict";
        filename: string;
        code: string[];
        array: number[];
        steps: { label: string; low: number; mid: number; high: number }[];
        prompt: string;
        choices: string[];
        correctChoice: string;
        takeaway: string;
      };
}

export interface CalendarEvent {
  id: string;
  year: number;
  month: number;
  day: number;
  title: string;
  time?: string;
  kind: "assessment" | "review" | "deadline";
  recommendedFocus?: string;
  blindSpotIds?: string[];
}

export interface SpacedReviewItem {
  id: string;
  conceptId: string;
  conceptTitle: string;
  blindSpotId: string;
  intervalDays: number;
  dueDateIso: string; // YYYY-MM-DD
  format: "predict" | "trace" | "find-mistake" | "explain" | "transfer";
  puzzleId?: string;
  lastOutcome?: "independent" | "assisted" | "failed";
}

export interface LearningProfile {
  accuracy: { passedSteps: number; totalRuns: number };
  independence: { independentSolves: number; assistedSolves: number; totalHintsUsed: number };
  understanding: { dissectCorrect: number; dissectTotal: number };
  retention: { retrievalPassed: number; retrievalTotal: number };
  transfer: { independentTransfers: number; assistedTransfers: number; totalTransfers: number };
}

export interface PersistedState {
  version: number;
  activeAssignmentId: string;
  codeByAssignment: Record<string, string>;
  blindSpots: BlindSpotRecord[];
  completedPuzzleIds: string[];
  receipts: OwnershipReceipt[];
  calendarEvents: CalendarEvent[];
  spacedReviews: SpacedReviewItem[];
  learningProfile: LearningProfile;
  prerequisiteDoneIds: string[];
  /** Teacher-generated custom assignments (persisted as JSON, 0 tokens per student!) */
  customAssignments: SerializedCustomAssignment[];
  apiKey?: string;
  totalTokensUsed: number;
  guideMode: GuideMode;
}

/** JSON-serializable custom assignment stored in localStorage (RegExp fields stored as strings) */
export interface SerializedCustomAssignment {
  id: string;
  course: string;
  title: string;
  filename: string;
  estimatedMinutes: number;
  visualizerKind: "tree" | "array" | "call-stack" | "io-table";
  brief: string;
  starterCode: string;
  referenceSolution: string;
  traceEntrypoint: string;
  traceDescription: string;
  remediationTwist: Assignment["remediationTwist"];
  transferChallenge: Assignment["transferChallenge"];
  findMistake: Assignment["findMistake"];
  prerequisiteCheck?: Assignment["prerequisiteCheck"];
  steps: {
    id: string;
    title: string;
    desc: string;
    goal: string;
    example: Assignment["steps"][number]["example"];
    doneWhen: { testId: string; text: string }[];
    codeRegionRegex: string;
    whyItWorks: string;
    selfExplain: {
      prompt: string;
      validLineRegex: string;
      explanation: string;
      blindSpotId: string;
    };
    misconceptions: {
      id: string;
      label: string;
      explanation: string;
      blindSpotId: string;
    }[];
    conceptHint: string;
    starterSteps: string[];
    syntaxPattern: string;
    parsons: Assignment["steps"][number]["parsons"];
    snapshotProbe: string;
    probeInputLabel: string;
    distractorSnapshot: StructureSnapshot;
    learningObjective: string;
  }[];
  tests: Assignment["tests"];
}
