import { useEffect, useState } from "react";
import type {
  CalendarEvent,
  CodeSnapshot,
  DifficultyCategory,
  OwnershipReceipt,
  PersistedState,
  PuzzleDefinition,
  SerializedCustomAssignment,
  SpacedReviewItem,
  View,
} from "./types/own";
import { ASSIGNMENTS, getStarterCodeMap } from "./data/assignments";
import { PUZZLES } from "./data/puzzles";
import {
  appendReceipt,
  hydrateCustomAssignment,
  loadState,
  markBlindSpotImproved,
  recordBlindSpotTrigger,
  saveState,
  updateSpacedRetrieval,
} from "./services/storage";
import { Icon, type IconName } from "./components/icons";
import { WorkspaceView } from "./components/workspace/WorkspaceView";
import { BlindSpotsView } from "./components/blindspots/BlindSpotsView";
import { PuzzlesView } from "./components/puzzles/PuzzlesView";
import { CalendarView } from "./components/calendar/CalendarView";
import { TeacherView } from "./components/teacher/TeacherView";

function Rail({
  view,
  setView,
  hasApiKey,
  onOpenSettings,
}: {
  view: View;
  setView: (v: View) => void;
  hasApiKey: boolean;
  onOpenSettings: () => void;
}) {
  const items: { id: View; icon: IconName; label: string }[] = [
    { id: "workspace", icon: "braces", label: "Workspace" },
    { id: "blind", icon: "target", label: "Profile & Blind Spots" },
    { id: "puzzles", icon: "puzzle", label: "Skill Puzzles" },
    { id: "calendar", icon: "calendar", label: "Study Calendar" },
    { id: "teacher", icon: "book", label: "Teacher Studio" },
  ];
  return (
    <aside className="z-20 flex w-14 shrink-0 flex-col items-center border-r border-[#292929] bg-[#111] py-3">
      <button
        type="button"
        onClick={() => setView("workspace")}
        className="mb-7 flex h-9 w-9 items-center justify-center rounded-[9px] bg-[#8b5cf6] font-mono text-[13px] font-bold tracking-tight text-white"
      >
        O
      </button>
      <nav className="flex flex-1 flex-col gap-2">
        {items.map((item) => (
          <button
            type="button"
            key={item.id}
            onClick={() => setView(item.id)}
            aria-label={item.label}
            className={`group relative flex h-10 w-10 items-center justify-center rounded-lg transition ${
              view === item.id
                ? "bg-[#231c33] text-white"
                : "text-[#737373] hover:bg-[#1c1c1c] hover:text-[#d5d5d5]"
            }`}
          >
            {view === item.id && (
              <span className="absolute -left-[7px] h-5 w-0.5 rounded-r bg-[#8b5cf6]" />
            )}
            <Icon name={item.icon} />
            <span className="pointer-events-none absolute left-12 z-50 hidden whitespace-nowrap rounded-md border border-[#333] bg-[#202020] px-2.5 py-1.5 text-xs text-white shadow-xl group-hover:block">
              {item.label}
            </span>
          </button>
        ))}
      </nav>
      <button
        type="button"
        onClick={onOpenSettings}
        title="AI Mode & API Key Settings"
        className={`relative mb-3 flex h-8 w-8 items-center justify-center rounded-lg border transition ${
          hasApiKey
            ? "border-[#2e7843] bg-[#16271c] text-[#5ed47d]"
            : "border-[#2f2f2f] bg-[#1a1a1a] text-[#777] hover:text-white"
        }`}
      >
        <Icon name="key" size={14} />
      </button>
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#343434] text-[10px] font-semibold text-[#dedede]">
        AK
      </div>
    </aside>
  );
}

export default function App() {
  const [view, setView] = useState<View>("workspace");
  const [state, setState] = useState<PersistedState>(() => loadState(getStarterCodeMap()));
  const [puzzleQueue, setPuzzleQueue] = useState<string[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState(state.apiKey ?? "");

  useEffect(() => {
    saveState(state);
  }, [state]);

  const allAssignments = [
    ...ASSIGNMENTS,
    ...(state.customAssignments ?? []).map(hydrateCustomAssignment),
  ];
  const activeAssignment =
    allAssignments.find((a) => a.id === state.activeAssignmentId) ?? allAssignments[0];
  const activeCode = state.codeByAssignment[activeAssignment.id] ?? activeAssignment.starterCode;

  const handleAddCustomAssignment = (created: SerializedCustomAssignment) => {
    setState((prev) => ({
      ...prev,
      customAssignments: [created, ...(prev.customAssignments ?? [])],
      codeByAssignment: {
        ...prev.codeByAssignment,
        [created.id]: created.starterCode,
      },
    }));
  };

  const handleDeleteCustomAssignment = (id: string) => {
    setState((prev) => ({
      ...prev,
      customAssignments: (prev.customAssignments ?? []).filter((a) => a.id !== id),
      activeAssignmentId: prev.activeAssignmentId === id ? "bst" : prev.activeAssignmentId,
    }));
  };

  const updateCode = (next: string) => {
    setState((prev) => ({
      ...prev,
      codeByAssignment: {
        ...prev.codeByAssignment,
        [activeAssignment.id]: next,
      },
    }));
  };

  const resetStarter = () => {
    updateCode(activeAssignment.starterCode);
  };

  const handleLogBlindSpot = (
    blindSpotId: string,
    snapshot: CodeSnapshot,
    category?: DifficultyCategory,
    wasAssisted?: boolean,
  ) => {
    setState((prev) => ({
      ...prev,
      blindSpots: recordBlindSpotTrigger(
        prev.blindSpots,
        blindSpotId,
        snapshot,
        category,
        wasAssisted,
      ),
    }));
  };

  const handleMarkImproved = (blindSpotId: string, note?: string) => {
    setState((prev) => ({
      ...prev,
      blindSpots: markBlindSpotImproved(prev.blindSpots, blindSpotId, note),
    }));
  };

  const handleSaveReceipt = (receipt: OwnershipReceipt) => {
    setState((prev) => ({
      ...prev,
      receipts: appendReceipt(prev.receipts, receipt),
      spacedReviews: updateSpacedRetrieval(
        prev.spacedReviews,
        receipt.assignmentId === "bst" ? "traversal-ref" : "loop-bounds",
        receipt.assignmentTitle,
        receipt.outcomes.transferDemonstrated === "independent" ? "independent" : "assisted",
      ),
    }));
  };

  const handleCompletePrerequisite = (
    assignmentId: string,
    correct: boolean,
    blindSpotId?: string,
  ) => {
    setState((prev) => ({
      ...prev,
      prerequisiteDoneIds: prev.prerequisiteDoneIds.includes(assignmentId)
        ? prev.prerequisiteDoneIds
        : [...prev.prerequisiteDoneIds, assignmentId],
      blindSpots:
        !correct && blindSpotId
          ? recordBlindSpotTrigger(
              prev.blindSpots,
              blindSpotId,
              {
                assignmentId,
                assignmentTitle: activeAssignment.title,
                timestamp: "Just now",
                snippet: "# Prerequisite readiness check",
                highlightLine: 1,
                note: "Missed quick readiness check before starting assignment.",
              },
              "prerequisite",
              false,
            )
          : prev.blindSpots,
    }));
  };

  const handleRecordRunMetric = (passedStep: boolean, usedHints: boolean) => {
    setState((prev) => ({
      ...prev,
      learningProfile: {
        ...prev.learningProfile,
        accuracy: {
          passedSteps: prev.learningProfile.accuracy.passedSteps + (passedStep ? 1 : 0),
          totalRuns: prev.learningProfile.accuracy.totalRuns + 1,
        },
        independence: passedStep
          ? {
              independentSolves:
                prev.learningProfile.independence.independentSolves + (usedHints ? 0 : 1),
              assistedSolves:
                prev.learningProfile.independence.assistedSolves + (usedHints ? 1 : 0),
              totalHintsUsed:
                prev.learningProfile.independence.totalHintsUsed + (usedHints ? 1 : 0),
            }
          : prev.learningProfile.independence,
      },
    }));
  };

  const handleRecordDissectMetric = (correct: boolean) => {
    setState((prev) => ({
      ...prev,
      learningProfile: {
        ...prev.learningProfile,
        understanding: {
          dissectCorrect: prev.learningProfile.understanding.dissectCorrect + (correct ? 1 : 0),
          dissectTotal: prev.learningProfile.understanding.dissectTotal + 1,
        },
      },
    }));
  };

  const handleRecordTransferMetric = (outcome: "independent" | "assisted" | "pending") => {
    setState((prev) => ({
      ...prev,
      learningProfile: {
        ...prev.learningProfile,
        transfer: {
          independentTransfers:
            prev.learningProfile.transfer.independentTransfers +
            (outcome === "independent" ? 1 : 0),
          assistedTransfers:
            prev.learningProfile.transfer.assistedTransfers + (outcome === "assisted" ? 1 : 0),
          totalTransfers: prev.learningProfile.transfer.totalTransfers + 1,
        },
      },
    }));
  };

  const handleCompleteSpacedReview = (
    item: SpacedReviewItem,
    outcome: "independent" | "assisted" | "failed",
  ) => {
    setState((prev) => ({
      ...prev,
      spacedReviews: updateSpacedRetrieval(
        prev.spacedReviews,
        item.blindSpotId,
        item.conceptTitle,
        outcome,
        undefined,
        item.puzzleId,
      ),
      learningProfile: {
        ...prev.learningProfile,
        retention: {
          retrievalPassed:
            prev.learningProfile.retention.retrievalPassed + (outcome === "failed" ? 0 : 1),
          retrievalTotal: prev.learningProfile.retention.retrievalTotal + 1,
        },
      },
    }));
  };

  const handleTokensUsed = (n: number) => {
    setState((prev) => ({ ...prev, totalTokensUsed: prev.totalTokensUsed + n }));
  };

  const handlePracticePuzzle = (puzzleId: string) => {
    setPuzzleQueue([puzzleId]);
    setView("puzzles");
  };

  const handleCompletePuzzle = (puzzle: PuzzleDefinition) => {
    setState((prev) => ({
      ...prev,
      completedPuzzleIds: prev.completedPuzzleIds.includes(puzzle.id)
        ? prev.completedPuzzleIds
        : [...prev.completedPuzzleIds, puzzle.id],
      blindSpots: markBlindSpotImproved(prev.blindSpots, puzzle.blindSpotId),
    }));
    setPuzzleQueue((prev) => prev.slice(1));
  };

  const handleAddCalendarEvent = (ev: CalendarEvent) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: [...prev.calendarEvents, ev],
    }));
  };

  const handleStartFiveMinReview = (blindSpotIds?: string[]) => {
    const targeted = PUZZLES.filter(
      (p) => !blindSpotIds || blindSpotIds.length === 0 || blindSpotIds.includes(p.blindSpotId),
    );
    const burst = (targeted.length >= 2 ? targeted : PUZZLES).slice(0, 2).map((p) => p.id);
    setPuzzleQueue(burst);
    setView("puzzles");
  };

  return (
    <div className="flex h-screen min-h-[720px] w-full overflow-hidden bg-[#0f0f0f] text-[#f5f5f5]">
      <Rail
        view={view}
        setView={setView}
        hasApiKey={Boolean(state.apiKey?.trim())}
        onOpenSettings={() => {
          setKeyDraft(state.apiKey ?? "");
          setSettingsOpen(true);
        }}
      />

      {view === "workspace" && (
        <WorkspaceView
          assignments={allAssignments}
          assignment={activeAssignment}
          code={activeCode}
          onChangeCode={updateCode}
          onResetStarter={resetStarter}
          onSelectAssignment={(id) => setState((prev) => ({ ...prev, activeAssignmentId: id }))}
          guideMode={state.guideMode ?? "on"}
          onToggleGuideMode={(guideMode) => setState((prev) => ({ ...prev, guideMode }))}
          blindSpots={state.blindSpots}
          learningProfile={state.learningProfile}
          prerequisiteDone={state.prerequisiteDoneIds.includes(activeAssignment.id)}
          onCompletePrerequisite={handleCompletePrerequisite}
          onRecordRunMetric={handleRecordRunMetric}
          onRecordDissectMetric={handleRecordDissectMetric}
          onRecordTransferMetric={handleRecordTransferMetric}
          apiKey={state.apiKey}
          onTokensUsed={handleTokensUsed}
          onLogBlindSpot={handleLogBlindSpot}
          onMarkBlindSpotImproved={handleMarkImproved}
          onSaveReceipt={handleSaveReceipt}
          upcomingEvents={state.calendarEvents}
          onJumpCalendar={() => setView("calendar")}
        />
      )}

      {view === "blind" && (
        <BlindSpotsView
          blindSpots={state.blindSpots}
          receipts={state.receipts}
          upcomingEvents={state.calendarEvents}
          learningProfile={state.learningProfile}
          onPracticePuzzle={handlePracticePuzzle}
        />
      )}

      {view === "puzzles" && (
        <PuzzlesView
          puzzles={PUZZLES}
          blindSpots={state.blindSpots}
          completedPuzzleIds={state.completedPuzzleIds}
          activeQueue={puzzleQueue}
          onStartPuzzle={(id) => setPuzzleQueue([id])}
          onClosePlayer={() => setPuzzleQueue([])}
          onCompletePuzzle={handleCompletePuzzle}
          onApplyInWorkspace={(bsId) => {
            const targetId = bsId === "loop-bounds" ? "binary-search" : "bst";
            setState((prev) => ({ ...prev, activeAssignmentId: targetId }));
            setView("workspace");
          }}
        />
      )}

      {view === "calendar" && (
        <CalendarView
          events={state.calendarEvents}
          spacedReviews={state.spacedReviews}
          onAddEvent={handleAddCalendarEvent}
          onStartFiveMinReview={handleStartFiveMinReview}
          onCompleteSpacedReview={handleCompleteSpacedReview}
        />
      )}

      {view === "teacher" && (
        <TeacherView
          assignments={allAssignments}
          receipts={state.receipts}
          apiKey={state.apiKey}
          onTokensUsed={handleTokensUsed}
          onAddCustomAssignment={handleAddCustomAssignment}
          onDeleteCustomAssignment={handleDeleteCustomAssignment}
          onPreviewAsStudent={(id) => {
            setState((prev) => ({ ...prev, activeAssignmentId: id }));
            setView("workspace");
          }}
        />
      )}

      {/* Optional Gemini BYOK Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#333] bg-[#161616] p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[.15em] text-[#a78bfa]">
                  TOKEN-MINIMIZED AI ENGINE
                </p>
                <h2 className="mt-1 text-base font-semibold text-white">AI Mode & API Key</h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-[#777] hover:text-white"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-[#888]">
              OWN works out-of-the-box with <strong className="text-[#ddd]">0 tokens</strong> using
              Pyodide traces and deterministic analyzers. Optionally paste a Gemini API key to
              enable 1-call batched LLM Dissection and Socratic micro-replies.
            </p>
            <input
              type="password"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="Optional: Gemini API Key (AIza...)"
              className="mt-4 w-full rounded-lg border border-[#333] bg-[#101010] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#8b5cf6]"
            />
            <div className="mt-4 flex items-center justify-between text-[10px] text-[#777]">
              <span>Session tokens used: {state.totalTokensUsed}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setKeyDraft("");
                    setState((prev) => ({ ...prev, apiKey: "" }));
                    setSettingsOpen(false);
                  }}
                  className="rounded-md border border-[#333] px-3 py-1.5 text-[#aaa] hover:text-white"
                >
                  Use 0-token local
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setState((prev) => ({ ...prev, apiKey: keyDraft.trim() }));
                    setSettingsOpen(false);
                  }}
                  className="rounded-md bg-[#8b5cf6] px-3.5 py-1.5 font-semibold text-white hover:bg-[#7c3aed]"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
