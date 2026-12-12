import { useEffect, useState } from "react";
import type {
  Assignment,
  BlindSpotRecord,
  CalendarEvent,
  CodeSnapshot,
  DifficultyCategory,
  DissectAnswerRecord,
  DissectChallenge,
  DissectSession,
  ExecutionResult,
  GuideMode,
  LearningProfile,
  OwnershipReceipt,
  Stage,
} from "../../types/own";
import {
  isPyodideReady,
  runAssignmentPython,
  runStandalonePythonTests,
} from "../../services/pyodideRunner";
import { generateDissectSession } from "../../services/aiService";
import { Icon } from "../icons";
import { CodeEditorEngine, type EditorOverlayProps } from "../interactive/CodeEditorEngine";
import { TaskCard } from "./TaskCard";
import { GuidedWalkthroughPanel, type WalkthroughPhase } from "./GuidedWalkthroughPanel";
import { DissectPanel } from "./DissectPanel";
import { TransferChallengePanel } from "./TransferChallengePanel";
import { RemediatePanel } from "./RemediatePanel";
import { VerifiedPanel } from "./VerifiedPanel";
import { AskPopover } from "./AskPopover";
import { DockedMentorChat } from "./DockedMentorChat";

type LeftPanelMode = "task" | "walkthrough" | "ownership" | "transfer" | "remediate" | "verified";

interface WorkspaceViewProps {
  assignments: Assignment[];
  assignment: Assignment;
  code: string;
  onChangeCode: (next: string) => void;
  onResetStarter: () => void;
  onSelectAssignment: (id: string) => void;
  guideMode: GuideMode;
  onToggleGuideMode: (mode: GuideMode) => void;
  blindSpots: BlindSpotRecord[];
  learningProfile: LearningProfile;
  prerequisiteDone: boolean;
  onCompletePrerequisite: (assignmentId: string, correct: boolean, blindSpotId?: string) => void;
  onRecordRunMetric: (passedStep: boolean, usedHints: boolean) => void;
  onRecordDissectMetric: (correct: boolean) => void;
  onRecordTransferMetric: (outcome: "independent" | "assisted" | "pending") => void;
  apiKey?: string;
  onTokensUsed: (n: number) => void;
  onLogBlindSpot: (
    blindSpotId: string,
    snapshot: CodeSnapshot,
    category?: DifficultyCategory,
    wasAssisted?: boolean,
  ) => void;
  onMarkBlindSpotImproved: (blindSpotId: string, note?: string) => void;
  onSaveReceipt: (receipt: OwnershipReceipt) => void;
  upcomingEvents: CalendarEvent[];
  onJumpCalendar: () => void;
}

export function WorkspaceView({
  assignments,
  assignment,
  code,
  onChangeCode,
  onResetStarter,
  onSelectAssignment,
  guideMode,
  onToggleGuideMode,
  blindSpots,
  learningProfile,
  prerequisiteDone,
  onCompletePrerequisite,
  onRecordRunMetric,
  onRecordDissectMetric,
  onRecordTransferMetric,
  apiKey,
  onTokensUsed,
  onLogBlindSpot,
  onMarkBlindSpotImproved,
  onSaveReceipt,
  upcomingEvents,
  onJumpCalendar,
}: WorkspaceViewProps) {
  const [panelMode, setPanelMode] = useState<LeftPanelMode>("task");
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [execution, setExecution] = useState<ExecutionResult | null>(null);
  const [running, setRunning] = useState(false);
  const [pyodideStatus, setPyodideStatus] = useState<"idle" | "loading" | "ready" | "error">(
    isPyodideReady() ? "ready" : "idle",
  );

  // Walkthrough state (Predict -> Observe -> Investigate -> Explain -> Repair)
  const [walkthroughPhase, setWalkthroughPhase] = useState<WalkthroughPhase>("predict");
  const [traceIndex, setTraceIndex] = useState(0);
  const [attemptsByStep, setAttemptsByStep] = useState<Record<number, number>>({});
  const [currentGuideLevel, setCurrentGuideLevel] = useState<0 | 1 | 2 | 3>(0);
  const [maxGuideLevelUsed, setMaxGuideLevelUsed] = useState<0 | 1 | 2 | 3>(0);

  // Pass moment 1-tap self-explain state
  const [selfExplainState, setSelfExplainState] = useState<
    "idle" | "selecting" | "passed" | "missed"
  >("idle");

  // Ownership gate (Dissect -> Transfer -> Remediate -> Verified)
  const [dissectSession, setDissectSession] = useState<DissectSession | null>(null);
  const [dissectLoading, setDissectLoading] = useState(false);
  const [dissectIndex, setDissectIndex] = useState(0);
  const [dissectAnswers, setDissectAnswers] = useState<DissectAnswerRecord[]>([]);
  const [reverifyError, setReverifyError] = useState<string | null>(null);
  const [remediatedGaps, setRemediatedGaps] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  // Check 4: Transfer Challenge state (isolated code so main assignment code is never overwritten)
  const [transferCode, setTransferCode] = useState(assignment.transferChallenge.starterCode);
  const [transferResults, setTransferResults] = useState<
    { id: string; label: string; passed: boolean; error?: string }[] | null
  >(null);
  const [transferSyntaxError, setTransferSyntaxError] = useState<string | undefined>(undefined);
  const [transferAttempts, setTransferAttempts] = useState(0);
  const [transferUsedRemediation, setTransferUsedRemediation] = useState(false);
  const [transferOutcome, setTransferOutcome] = useState<"independent" | "assisted" | "pending">(
    "pending",
  );

  // Contextual Ask popover, notifications & full-height mentor chat toggle
  const [askOpen, setAskOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [mentorExpanded, setMentorExpanded] = useState(false);

  useEffect(() => {
    setPanelMode("task");
    setActiveStepIndex(0);
    setSelectedLine(null);
    setExecution(null);
    setWalkthroughPhase("predict");
    setTraceIndex(0);
    setAttemptsByStep({});
    setMaxGuideLevelUsed(0);
    setSelfExplainState("idle");
    setDissectSession(null);
    setDissectIndex(0);
    setDissectAnswers([]);
    setReverifyError(null);
    setRemediatedGaps([]);
    setSubmitted(false);
    setTransferCode(assignment.transferChallenge.starterCode);
    setTransferResults(null);
    setTransferSyntaxError(undefined);
    setTransferAttempts(0);
    setTransferUsedRemediation(false);
    setTransferOutcome("pending");
    setAskOpen(false);
  }, [assignment.id, assignment.transferChallenge.starterCode]);

  const activeStep = assignment.steps[activeStepIndex] ?? assignment.steps[0];

  // Adaptive Progressive Guidance: compute recommended starting level from evidence
  const confirmedBlindSpots = blindSpots.filter((b) => b.state === "confirmed");
  const { recommendedGuideLevel, recommendedGuideReason } = (() => {
    if (guideMode === "light") {
      return { recommendedGuideLevel: 0 as const, recommendedGuideReason: undefined };
    }
    const syntaxConfirmed = confirmedBlindSpots.some((b) => b.category === "syntax");
    if (syntaxConfirmed) {
      return {
        recommendedGuideLevel: 2 as const,
        recommendedGuideReason: "Adapted to Level 2 (syntax pattern) based on recent syntax checks",
      };
    }
    if (confirmedBlindSpots.length >= 2) {
      return {
        recommendedGuideLevel: 1 as const,
        recommendedGuideReason: "Adapted to Level 1 (plain-English plan) based on confirmed gaps",
      };
    }
    const { independentSolves, assistedSolves } = learningProfile.independence;
    if (assistedSolves >= 3 && assistedSolves > independentSolves * 2) {
      return {
        recommendedGuideLevel: 1 as const,
        recommendedGuideReason: "Started at Level 1 — lower to 0 anytime for full independence",
      };
    }
    return { recommendedGuideLevel: 0 as const, recommendedGuideReason: undefined };
  })();

  const targetEditLine = (() => {
    const lines = code.split("\n");
    const regionIdx = lines.findIndex((l) => activeStep.codeRegionPattern.test(l));
    if (regionIdx >= 0) {
      const todoOffset = lines
        .slice(regionIdx, regionIdx + 10)
        .findIndex((l) => /# your code here|\bpass\b/.test(l));
      return todoOffset >= 0 ? regionIdx + todoOffset + 1 : regionIdx + 1;
    }
    return 1;
  })();

  const isStepPassed = (idx: number, exec: ExecutionResult | null = execution) => {
    if (!exec || exec.syntaxError) return false;
    const stepTests = exec.tests.filter((t) => t.stepIndex === idx);
    return stepTests.length > 0 && stepTests.every((t) => t.passed);
  };

  const currentStepPassed = isStepPassed(activeStepIndex);
  const allStepsPassed = Boolean(execution?.ok && !execution.syntaxError);

  const handleSelectStep = (idx: number) => {
    setActiveStepIndex(idx);
    setPanelMode("task");
    setSelfExplainState("idle");
    setSelectedLine(null);
  };

  const handleRunCode = async (): Promise<ExecutionResult | null> => {
    setRunning(true);
    setSelfExplainState("idle");
    if (!isPyodideReady()) setPyodideStatus("loading");
    try {
      const res = await runAssignmentPython(code, assignment, { activeStepIndex });
      setPyodideStatus("ready");
      setExecution(res);

      if (res.syntaxError) {
        setPanelMode("task");
        onRecordRunMetric(false, currentGuideLevel > 0);
        return res;
      }

      const passedNow = isStepPassed(activeStepIndex, res);
      onRecordRunMetric(passedNow, currentGuideLevel > 0);

      if (passedNow) {
        setPanelMode("task");
        setSelectedLine(null);
      } else if (res.divergence) {
        const nextAttempts = (attemptsByStep[activeStepIndex] ?? 0) + 1;
        setAttemptsByStep((prev) => ({ ...prev, [activeStepIndex]: nextAttempts }));
        setTraceIndex(res.divergence.divergenceFrameIndex);
        setWalkthroughPhase("predict");
        if (guideMode === "on" || panelMode === "walkthrough") {
          setPanelMode("walkthrough");
        }
      }
      return res;
    } catch {
      setPyodideStatus("error");
      return null;
    } finally {
      setRunning(false);
    }
  };

  const handleConfirmSelfExplain = () => {
    if (!selectedLine) return;
    const codeLines = code.split("\n");
    const clickedText = codeLines[selectedLine - 1] ?? "";
    const matched = activeStep.selfExplain.validLinePattern.test(clickedText);
    if (matched) {
      setSelfExplainState("passed");
    } else {
      setSelfExplainState("missed");
      const start = Math.max(0, selectedLine - 2);
      onLogBlindSpot(
        activeStep.selfExplain.blindSpotId,
        {
          assignmentId: assignment.id,
          assignmentTitle: assignment.title,
          timestamp: "Just now",
          snippet: codeLines.slice(start, start + 5).join("\n"),
          highlightLine: selectedLine - start,
          note: `Self-explanation check on "${activeStep.title}": ${activeStep.selfExplain.explanation}`,
        },
        "conceptual",
        currentGuideLevel > 0,
      );
    }
  };

  const startOwnershipGate = async () => {
    setDissectLoading(true);
    try {
      const latestExec = execution ?? (await handleRunCode());
      const session = await generateDissectSession(assignment, code, latestExec, apiKey);
      if (session.tokensUsed > 0) onTokensUsed(session.tokensUsed);
      setDissectSession(session);
      setDissectIndex(0);
      setDissectAnswers([]);
      setSelectedLine(null);
      setPanelMode("ownership");
    } finally {
      setDissectLoading(false);
    }
  };

  const handleDissectAnswer = (challenge: DissectChallenge, isCorrect: boolean) => {
    const record: DissectAnswerRecord = {
      challengeId: challenge.id,
      conceptTag: challenge.conceptTag,
      blindSpotId: challenge.blindSpotId,
      correct: isCorrect,
    };
    setDissectAnswers((prev) => [...prev, record]);
    onRecordDissectMetric(isCorrect);

    if (!isCorrect) {
      const highlightLine =
        challenge.kind === "play-computer"
          ? challenge.focusLine
          : challenge.kind === "mutation"
            ? challenge.targetLine
            : challenge.validLines[0] ?? 1;
      const codeLines = code.split("\n");
      const start = Math.max(0, highlightLine - 3);
      onLogBlindSpot(
        challenge.blindSpotId,
        {
          assignmentId: assignment.id,
          assignmentTitle: assignment.title,
          timestamp: "Just now",
          snippet: codeLines.slice(start, start + 6).join("\n"),
          highlightLine: highlightLine - start,
          note: `Missed "${challenge.conceptTag}" during Ownership Check: ${challenge.explanation}`,
        },
        challenge.kind === "play-computer" ? "algorithmic" : "conceptual",
        false,
      );
    }

    setSelectedLine(null);
    if (dissectSession && dissectIndex + 1 < dissectSession.challenges.length) {
      setDissectIndex((i) => i + 1);
    }
  };

  const handleFinishDissect = () => {
    const failed = dissectAnswers.filter((a) => !a.correct);
    if (failed.length === 0 && allStepsPassed) {
      // Proceed to Check 4: Transfer Challenge!
      setPanelMode("transfer");
    } else {
      setReverifyError(null);
      setPanelMode("remediate");
    }
  };

  const handleRunTransfer = async () => {
    setRunning(true);
    setTransferSyntaxError(undefined);
    if (!isPyodideReady()) setPyodideStatus("loading");
    try {
      const res = await runStandalonePythonTests(transferCode, assignment.transferChallenge.tests);
      setPyodideStatus("ready");
      setTransferAttempts((a) => a + 1);
      setTransferSyntaxError(res.syntaxError);
      setTransferResults(res.results);
    } catch {
      setPyodideStatus("error");
      setTransferSyntaxError("Could not run Python runtime.");
    } finally {
      setRunning(false);
    }
  };

  const handleCompleteTransfer = (outcome: "independent" | "assisted" | "pending") => {
    setTransferOutcome(outcome);
    onRecordTransferMetric(outcome);
    if (outcome === "pending") {
      onLogBlindSpot(
        assignment.transferChallenge.blindSpotId,
        {
          assignmentId: assignment.id,
          assignmentTitle: `${assignment.title} (Transfer)`,
          timestamp: "Just now",
          snippet: transferCode.slice(0, 320),
          highlightLine: 1,
          note: `Transfer challenge "${assignment.transferChallenge.title}" marked pending for follow-up.`,
        },
        "algorithmic",
        transferUsedRemediation,
      );
    } else {
      onMarkBlindSpotImproved(
        assignment.transferChallenge.blindSpotId,
        `Completed transfer challenge (${outcome})`,
      );
    }
    setPanelMode("verified");
  };

  const handleReverify = async () => {
    setRunning(true);
    setReverifyError(null);
    if (!isPyodideReady()) setPyodideStatus("loading");
    try {
      const testsAlreadyPassed = execution?.ok ?? false;
      const res = await runAssignmentPython(code, assignment, {
        activeStepIndex,
        extraTest: testsAlreadyPassed
          ? {
              id: "twist-reverify",
              label: assignment.remediationTwist.title,
              pythonTest: assignment.remediationTwist.pythonTest,
              blindSpotId: assignment.remediationTwist.blindSpotId,
            }
          : undefined,
      });
      setPyodideStatus("ready");
      setExecution(res);

      if (res.ok) {
        const failed = dissectAnswers.filter((a) => !a.correct);
        setRemediatedGaps(failed.map((f) => f.conceptTag));
        failed.forEach((f) =>
          onMarkBlindSpotImproved(f.blindSpotId, `Remediated ${f.conceptTag}`),
        );
        // After remediation passes, invite them to Check 4: Transfer Challenge
        setPanelMode("transfer");
      } else {
        const firstFail = res.tests.find((t) => !t.passed);
        setReverifyError(
          res.syntaxError?.plainMessage ??
            firstFail?.plainError ??
            "Tests still failing — review the hints and adjust your code.",
        );
      }
    } catch {
      setPyodideStatus("error");
      setReverifyError("Python runtime could not run tests. Check network connection for Pyodide.");
    } finally {
      setRunning(false);
    }
  };

  // Compute CodeEditorEngine stage + overlay
  const editorStage: Stage =
    panelMode === "ownership"
      ? "dissect"
      : panelMode === "remediate"
        ? "remediate"
        : panelMode === "verified"
          ? "verified"
          : "build";

  const activeDissectChallenge =
    panelMode === "ownership" && dissectSession ? dissectSession.challenges[dissectIndex] : null;

  const firstCurrentStepFail = execution?.tests.find(
    (t) => t.stepIndex === activeStepIndex && !t.passed,
  );

  let editorOverlay: EditorOverlayProps = {
    mode: "edit",
    selectedLine,
    onSelectLine: setSelectedLine,
    diagnosticTag:
      panelMode === "task" && !currentStepPassed
        ? { line: targetEditLine, label: `Step ${activeStepIndex + 1} · edit here` }
        : null,
    inlineError: execution?.syntaxError
      ? {
          line: execution.syntaxError.line ?? 1,
          message: execution.syntaxError.plainMessage,
          onAsk: () => setAskOpen(true),
        }
      : firstCurrentStepFail && execution?.divergence && panelMode !== "walkthrough"
        ? {
            line: execution.divergence.divergenceLine,
            message:
              execution.divergence.plainError ??
              firstCurrentStepFail.plainError ??
              firstCurrentStepFail.label,
            onAsk: () => setAskOpen(true),
          }
        : null,
  };

  if (panelMode === "transfer") {
    editorOverlay = {
      mode: "edit",
      selectedLine: null,
    };
  } else if (panelMode === "task" && selfExplainState === "selecting") {
    editorOverlay = {
      mode: "pinpoint",
      selectedLine,
      onSelectLine: setSelectedLine,
    };
  } else if (panelMode === "walkthrough" && execution?.divergence) {
    const div = execution.divergence;
    if (walkthroughPhase === "investigate") {
      const frame = div.frames[traceIndex] ?? div.frames[0] ?? null;
      editorOverlay = {
        mode: "walkthrough",
        focusLines: frame ? [frame.line] : [div.divergenceLine],
        traceFrame: frame,
        selectedLine,
        onSelectLine: setSelectedLine,
      };
    } else if (walkthroughPhase === "repair") {
      editorOverlay = {
        mode: "edit",
        focusLines: [div.divergenceLine],
        diagnosticTag: { line: div.divergenceLine, label: "repair around here" },
        inlineError: div.plainError
          ? {
              line: div.divergenceLine,
              message: div.plainError,
              onAsk: () => setAskOpen(true),
            }
          : null,
      };
    } else {
      editorOverlay = {
        mode: "edit",
        focusLines: [div.divergenceLine],
        inlineError: div.plainError
          ? {
              line: div.divergenceLine,
              message: div.plainError,
              onAsk: () => setAskOpen(true),
            }
          : null,
      };
    }
  } else if (panelMode === "ownership" && activeDissectChallenge) {
    if (activeDissectChallenge.kind === "play-computer") {
      editorOverlay = {
        mode: "play-computer",
        focusLines: [activeDissectChallenge.focusLine],
        traceFrame: activeDissectChallenge.traceSnapshot,
        selectedLine,
        onSelectLine: setSelectedLine,
      };
    } else if (activeDissectChallenge.kind === "pinpoint") {
      editorOverlay = {
        mode: "pinpoint",
        selectedLine,
        onSelectLine: setSelectedLine,
      };
    } else if (activeDissectChallenge.kind === "mutation") {
      editorOverlay = {
        mode: "mutation",
        focusLines: [activeDissectChallenge.targetLine],
        mutation: {
          targetLine: activeDissectChallenge.targetLine,
          originalLine: activeDissectChallenge.originalLine,
          mutatedLine: activeDissectChallenge.mutatedLine,
        },
        selectedLine,
        onSelectLine: setSelectedLine,
      };
    }
  } else if (panelMode === "remediate") {
    const focusLines = dissectSession?.focusLines ?? [];
    editorOverlay = {
      mode: "remediate",
      focusLines,
      selectedLine,
      onSelectLine: setSelectedLine,
      diagnosticTag:
        focusLines[0] !== undefined ? { line: focusLines[0], label: "remediate here" } : null,
    };
  }

  const receipt: OwnershipReceipt = {
    id: `${assignment.id}-${new Date().toISOString().slice(0, 10)}`,
    assignmentId: assignment.id,
    assignmentTitle: assignment.title,
    course: assignment.course,
    verifiedAt: new Date().toLocaleString(),
    conceptsVerified: assignment.steps.map((s) => s.title),
    dissectScore: `${dissectAnswers.filter((a) => a.correct).length} / ${
      dissectSession?.challenges.length ?? 3
    }`,
    remediatedGaps,
    tokensUsed: dissectSession?.tokensUsed ?? 0,
    codeLineCount: code.split("\n").length,
    outcomes: {
      implementationVerified: allStepsPassed,
      understandingDemonstrated:
        dissectAnswers.every((a) => a.correct) || remediatedGaps.length > 0,
      transferDemonstrated: transferOutcome,
    },
    maxGuideLevelUsed,
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Slim Top Bar */}
      <header className="relative z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#292929] bg-[#121212] px-4">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#777]">{assignment.course}</span>
          <span className="text-[#444]">/</span>
          <select
            aria-label="Select coding assignment"
            value={assignment.id}
            onChange={(e) => onSelectAssignment(e.target.value)}
            className="rounded-md border border-[#2c2c2c] bg-[#181818] px-2 py-1 text-xs font-medium text-[#e5e5e5] outline-none hover:border-[#444] focus:border-[#8b5cf6]"
          >
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </div>

        {/* Plain-language step progress dots */}
        <div className="flex items-center gap-3 rounded-lg border border-[#2a2a2a] bg-[#181818] px-3 py-1.5">
          {panelMode === "ownership" || panelMode === "remediate" ? (
            <span className="text-[11px] font-medium text-[#c4b5fd]">
              Ownership check · {dissectAnswers.length} / {dissectSession?.challenges.length ?? 3}
            </span>
          ) : panelMode === "transfer" ? (
            <span className="text-[11px] font-medium text-[#d8b4fe]">
              Check 4 of 4 · Transfer Challenge
            </span>
          ) : panelMode === "verified" ? (
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#5ed47d]">
              <Icon name="check" size={13} /> Verification summary
            </span>
          ) : (
            <>
              <div className="flex items-center gap-1.5">
                {assignment.steps.map((s, idx) => {
                  const done = isStepPassed(idx);
                  const active = idx === activeStepIndex;
                  return (
                    <button
                      type="button"
                      key={s.id}
                      title={`Step ${idx + 1}: ${s.title}`}
                      onClick={() => handleSelectStep(idx)}
                      className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[9px] transition ${
                        done
                          ? "bg-[#1a3a24] text-[#5ed47d]"
                          : active
                            ? "bg-[#8b5cf6] font-semibold text-white"
                            : "bg-[#262626] text-[#777] hover:text-white"
                      }`}
                    >
                      {done ? <Icon name="check" size={10} /> : idx + 1}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-medium text-[#ddd]">
                Step {activeStepIndex + 1} of {assignment.steps.length} ·{" "}
                <span className="text-white">{activeStep.title}</span>
              </span>
            </>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          {panelMode !== "transfer" && (
            <button
              type="button"
              onClick={onResetStarter}
              title="Reset editor to clean starter code"
              className="rounded-md border border-[#2c2c2c] bg-[#181818] px-2.5 py-1.5 text-[10px] text-[#888] hover:border-[#444] hover:text-white"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              void (panelMode === "transfer" ? handleRunTransfer() : handleRunCode())
            }
            disabled={running}
            className="flex h-8 items-center gap-1.5 rounded-md bg-[#8b5cf6] px-3.5 text-xs font-semibold text-white transition hover:bg-[#7c3aed] disabled:opacity-50"
          >
            <Icon name="play" size={12} />
            {running ? "Running..." : "Run"}
          </button>
          {allStepsPassed &&
            panelMode !== "ownership" &&
            panelMode !== "transfer" &&
            panelMode !== "verified" && (
              <button
                type="button"
                disabled={dissectLoading}
                onClick={() => void startOwnershipGate()}
                className="h-8 rounded-md border border-[#2e7843] bg-[#173522] px-3 text-xs font-semibold text-[#66d182] hover:bg-[#1e462c] disabled:opacity-50"
              >
                {dissectLoading ? "Preparing..." : "Prove you own it"}
              </button>
            )}
          <div className="relative">
            <button
              type="button"
              aria-label="Study notifications"
              onClick={() => setBellOpen((o) => !o)}
              className="relative ml-0.5 flex h-8 w-8 items-center justify-center rounded-md text-[#888] hover:bg-[#222] hover:text-white"
            >
              <Icon name="bell" size={17} />
              {upcomingEvents.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#8b5cf6]" />
              )}
            </button>
            {bellOpen && (
              <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-[#333] bg-[#181818] p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#888]">
                    Upcoming assessments
                  </span>
                  <button
                    type="button"
                    onClick={() => setBellOpen(false)}
                    className="text-[#666] hover:text-white"
                  >
                    <Icon name="close" size={13} />
                  </button>
                </div>
                <div className="space-y-2">
                  {upcomingEvents.slice(0, 3).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-[#2a2a2a] bg-[#131313] p-2.5"
                    >
                      <p className="text-[11px] font-medium text-[#eee]">{ev.title}</p>
                      <p className="mt-0.5 text-[9px] text-[#777]">
                        Day {ev.day} {ev.time ? `· ${ev.time}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    onJumpCalendar();
                  }}
                  className="mt-3 w-full rounded-md border border-[#333] bg-[#222] py-1.5 text-[10px] font-medium text-[#ddd] hover:border-[#555]"
                >
                  Open Study Calendar
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 2-ZONE WORKSPACE */}
      <main className="flex min-h-0 flex-1">
        <aside className="flex w-[440px] shrink-0 flex-col border-r border-[#292929] bg-[#141414]">
          {/* Clean 2-tab switch when AI mentor is available so Task & Chat never fight for vertical space */}
          {panelMode !== "verified" && !(panelMode === "transfer" && transferAttempts === 0) && (
            <div className="flex h-10 shrink-0 items-center border-b border-[#252525] bg-[#121212] px-4">
              <button
                type="button"
                onClick={() => setMentorExpanded(false)}
                className={`mr-5 flex h-full items-center border-b-2 text-[11px] font-semibold uppercase tracking-[.1em] transition ${
                  !mentorExpanded
                    ? "border-[#8b5cf6] text-white"
                    : "border-transparent text-[#777] hover:text-[#ccc]"
                }`}
              >
                {panelMode === "walkthrough"
                  ? "Walkthrough"
                  : panelMode === "ownership"
                    ? "Ownership Check"
                    : panelMode === "transfer"
                      ? "Transfer"
                      : panelMode === "remediate"
                        ? "Remediation"
                        : "Task"}
              </button>
              <button
                type="button"
                onClick={() => setMentorExpanded(true)}
                className={`flex h-full items-center gap-1.5 border-b-2 text-[11px] font-semibold uppercase tracking-[.1em] transition ${
                  mentorExpanded
                    ? "border-[#8b5cf6] text-white"
                    : "border-transparent text-[#777] hover:text-[#ccc]"
                }`}
              >
                <Icon name="spark" size={12} className="text-[#a78bfa]" /> AI Mentor
              </button>
            </div>
          )}

          {!mentorExpanded && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {panelMode === "task" && (
              <TaskCard
                assignment={assignment}
                stepIndex={activeStepIndex}
                execution={execution}
                guideMode={guideMode}
                onToggleGuideMode={onToggleGuideMode}
                stepPassed={currentStepPassed}
                selfExplainState={selfExplainState}
                selectedLine={selectedLine}
                targetEditLine={targetEditLine}
                onFocusEditLine={() => setSelectedLine(targetEditLine)}
                recommendedGuideLevel={recommendedGuideLevel}
                recommendedGuideReason={recommendedGuideReason}
                onGuideLevelChange={(lvl) => {
                  setCurrentGuideLevel(lvl);
                  setMaxGuideLevelUsed((prev) => (lvl > prev ? lvl : prev));
                }}
                prerequisiteDone={prerequisiteDone}
                onCompletePrerequisite={(correct) =>
                  onCompletePrerequisite(
                    assignment.id,
                    correct,
                    assignment.prerequisiteCheck?.blindSpotId,
                  )
                }
                onStartSelfExplain={() => {
                  setSelectedLine(null);
                  setSelfExplainState("selecting");
                }}
                onConfirmSelfExplain={handleConfirmSelfExplain}
                onAdvanceStep={() => {
                  setActiveStepIndex((i) => Math.min(assignment.steps.length - 1, i + 1));
                  setSelfExplainState("idle");
                  setSelectedLine(null);
                }}
                onStartOwnershipGate={() => void startOwnershipGate()}
                allStepsPassed={allStepsPassed}
                hasFailure={Boolean(execution?.divergence && !currentStepPassed)}
                onOpenWalkthrough={() => {
                  setWalkthroughPhase("predict");
                  setPanelMode("walkthrough");
                }}
              />
            )}

            {panelMode === "walkthrough" && execution?.divergence && (
              <GuidedWalkthroughPanel
                key={`${activeStep.id}-${attemptsByStep[activeStepIndex] ?? 0}`}
                assignment={assignment}
                step={activeStep}
                code={code}
                divergence={execution.divergence}
                attemptsOnStep={attemptsByStep[activeStepIndex] ?? 1}
                phase={walkthroughPhase}
                setPhase={setWalkthroughPhase}
                traceIndex={traceIndex}
                setTraceIndex={setTraceIndex}
                onExitWalkthrough={() => setPanelMode("task")}
                onOpenAsk={() => setAskOpen(true)}
                onRunFix={() => void handleRunCode()}
                running={running}
                apiKey={apiKey}
                onTokensUsed={onTokensUsed}
              />
            )}

            {panelMode === "ownership" && dissectSession && (
              <DissectPanel
                session={dissectSession}
                currentIndex={dissectIndex}
                selectedLine={selectedLine}
                answers={dissectAnswers}
                onSubmitAnswer={handleDissectAnswer}
                onFocusLine={setSelectedLine}
                onFinishDissect={handleFinishDissect}
              />
            )}

            {panelMode === "transfer" && (
              <TransferChallengePanel
                challenge={assignment.transferChallenge}
                running={running}
                results={transferResults}
                syntaxError={transferSyntaxError}
                attempts={transferAttempts}
                usedRemediation={transferUsedRemediation}
                onRunTransfer={() => void handleRunTransfer()}
                onUnlockRemediation={() => setTransferUsedRemediation(true)}
                onComplete={handleCompleteTransfer}
              />
            )}

            {panelMode === "remediate" && dissectSession && (
              <RemediatePanel
                assignment={assignment}
                hints={dissectSession.remediationHints}
                failedChecks={dissectAnswers.filter((a) => !a.correct)}
                testsAlreadyPassed={allStepsPassed}
                reverifyError={reverifyError}
                verifying={running}
                onReverify={() => void handleReverify()}
              />
            )}

            {panelMode === "verified" && (
              <VerifiedPanel
                receipt={receipt}
                submitted={submitted}
                onSubmitAssignment={() => {
                  onSaveReceipt(receipt);
                  setSubmitted(true);
                }}
                onRetryTransfer={() => setPanelMode("transfer")}
              />
            )}
            </div>
          )}

          {/* Always-visible 4-level policy AI mentor chat + Find the Mistake (hidden during initial unassisted transfer attempt) */}
          {panelMode !== "verified" && !(panelMode === "transfer" && transferAttempts === 0) && (
            <DockedMentorChat
              assignment={assignment}
              stepTitle={activeStep.title}
              stepBrief={activeStep.goal}
              code={panelMode === "transfer" ? transferCode : code}
              failingTest={firstCurrentStepFail?.label}
              focusLine={execution?.divergence?.divergenceLine ?? execution?.syntaxError?.line}
              confirmedBlindSpots={confirmedBlindSpots.map((b) => b.title)}
              revealedGuideLevel={currentGuideLevel}
              attemptsOnStep={attemptsByStep[activeStepIndex] ?? 0}
              apiKey={apiKey}
              onTokensUsed={onTokensUsed}
              expanded={mentorExpanded}
              onExpandedChange={setMentorExpanded}
            />
          )}
        </aside>

        <CodeEditorEngine
          filename={
            panelMode === "transfer" ? assignment.transferChallenge.filename : assignment.filename
          }
          code={panelMode === "transfer" ? transferCode : code}
          onChange={panelMode === "transfer" ? setTransferCode : onChangeCode}
          stage={editorStage}
          activeStepIndex={activeStepIndex}
          overlay={editorOverlay}
          execution={panelMode === "transfer" ? null : execution}
          pyodideStatus={pyodideStatus}
        />
      </main>

      {askOpen && (
        <AskPopover
          assignment={assignment}
          stepTitle={activeStep.title}
          stepBrief={activeStep.goal}
          code={code}
          failingTest={firstCurrentStepFail?.label}
          focusLine={execution?.divergence?.divergenceLine ?? execution?.syntaxError?.line}
          apiKey={apiKey}
          onTokensUsed={onTokensUsed}
          onClose={() => setAskOpen(false)}
        />
      )}
    </div>
  );
}
