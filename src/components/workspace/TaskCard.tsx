import { useEffect, useState } from "react";
import type { Assignment, ExecutionResult, GuideMode } from "../../types/own";
import { Icon } from "../icons";
import { StructureSnapshotView } from "../interactive/StructureSnapshotView";
import { ParsonsFallback } from "../interactive/ParsonsFallback";

interface TaskCardProps {
  assignment: Assignment;
  stepIndex: number;
  execution: ExecutionResult | null;
  guideMode: GuideMode;
  onToggleGuideMode: (mode: GuideMode) => void;
  stepPassed: boolean;
  selfExplainState: "idle" | "selecting" | "passed" | "missed";
  selectedLine: number | null;
  targetEditLine: number;
  onFocusEditLine: () => void;
  /** Adaptive starting guidance level computed from student's history (0..3); student retains full control */
  recommendedGuideLevel?: 0 | 1 | 2 | 3;
  recommendedGuideReason?: string;
  onGuideLevelChange?: (level: 0 | 1 | 2 | 3) => void;
  prerequisiteDone?: boolean;
  onCompletePrerequisite?: (correct: boolean) => void;
  onStartSelfExplain: () => void;
  onConfirmSelfExplain: () => void;
  onAdvanceStep: () => void;
  onStartOwnershipGate: () => void;
  allStepsPassed: boolean;
  onOpenWalkthrough?: () => void;
  hasFailure: boolean;
}

export function TaskCard({
  assignment,
  stepIndex,
  execution,
  guideMode,
  onToggleGuideMode,
  stepPassed,
  selfExplainState,
  selectedLine,
  targetEditLine,
  onFocusEditLine,
  recommendedGuideLevel = 0,
  recommendedGuideReason,
  onGuideLevelChange,
  prerequisiteDone = true,
  onCompletePrerequisite,
  onStartSelfExplain,
  onConfirmSelfExplain,
  onAdvanceStep,
  onStartOwnershipGate,
  allStepsPassed,
  onOpenWalkthrough,
  hasFailure,
}: TaskCardProps) {
  const [briefOpen, setBriefOpen] = useState(false);
  /** 0 = Productive struggle (try first), 1 = Plain-English plan, 2 = Fill-in-the-blank Python, 3 = Line-order Parsons */
  const [guideLevel, setGuideLevel] = useState<0 | 1 | 2 | 3>(recommendedGuideLevel);
  const [prereqPick, setPrereqPick] = useState<string | null>(null);

  const step = assignment.steps[stepIndex] ?? assignment.steps[0];
  const isLastStep = stepIndex >= assignment.steps.length - 1;

  // Adapt starting guide level per step based on student evidence (still manually adjustable)
  useEffect(() => {
    setGuideLevel(recommendedGuideLevel);
    onGuideLevelChange?.(recommendedGuideLevel);
  }, [assignment.id, stepIndex, recommendedGuideLevel]);

  const updateGuideLevel = (lvl: 0 | 1 | 2 | 3) => {
    setGuideLevel(lvl);
    onGuideLevelChange?.(lvl);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {/* Header + Body scroll together cleanly so nothing gets clipped */}
      <div className="space-y-5 p-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[.12em] text-[#a78bfa]">
              Step {stepIndex + 1} of {assignment.steps.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBriefOpen(true)}
                className="rounded border border-[#2f2f2f] bg-[#1a1a1a] px-2.5 py-1 text-[11px] text-[#aaa] hover:border-[#444] hover:text-white"
              >
                Full brief
              </button>
              <button
                type="button"
                onClick={() => onToggleGuideMode(guideMode === "on" ? "light" : "on")}
                title="Light mode skips auto-walkthroughs so experienced coders can move faster"
                className={`rounded border px-2.5 py-1 text-[11px] font-medium transition ${
                  guideMode === "on"
                    ? "border-[#523a80] bg-[#201930] text-[#c4b5fd]"
                    : "border-[#333] bg-[#1b1b1b] text-[#aaa] hover:text-white"
                }`}
              >
                Guide: {guideMode === "on" ? "On" : "Light"}
              </button>
            </div>
          </div>
          <h2 className="mt-2.5 text-lg font-semibold tracking-[-.02em] text-white">
            {step.title}
          </h2>
          <p className="mt-1.5 text-[13px] leading-6 text-[#c8c8c8]">{step.goal}</p>

          {!stepPassed && (
            <button
              type="button"
              onClick={onFocusEditLine}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-[#3a2d5c] bg-[#1b1529] px-2.5 py-1 font-mono text-[11px] text-[#c4b5fd] hover:border-[#8b5cf6] hover:text-white"
            >
              <Icon name="arrow" size={12} />
              Write your code around line {targetEditLine}
            </button>
          )}
        </div>
        {/* Lightweight 1-question Prerequisite Diagnostic (only on Step 1 when not yet checked, non-blocking) */}
        {stepIndex === 0 && !prerequisiteDone && assignment.prerequisiteCheck && (
          <div className="rounded-xl border border-[#4c3575] bg-[#1a1428] p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-[#a78bfa]">
                QUICK READINESS CHECK
              </span>
              <button
                type="button"
                onClick={() => onCompletePrerequisite?.(true)}
                className="text-[10px] text-[#777] hover:text-white"
              >
                Skip
              </button>
            </div>
            <p className="mt-1.5 text-[12px] font-medium text-white">
              {assignment.prerequisiteCheck.question}
            </p>
            <div className="mt-2 space-y-1.5">
              {assignment.prerequisiteCheck.choices.map((c) => {
                const picked = prereqPick === c.id;
                const isCorrect = c.id === assignment.prerequisiteCheck!.correctChoiceId;
                return (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => {
                      setPrereqPick(c.id);
                      if (isCorrect) {
                        setTimeout(() => onCompletePrerequisite?.(true), 600);
                      } else {
                        onCompletePrerequisite?.(false);
                      }
                    }}
                    className={`w-full rounded-lg border px-3 py-1.5 text-left text-[12px] transition ${
                      picked
                        ? isCorrect
                          ? "border-[#2e7843] bg-[#142419] text-[#8fd9a3]"
                          : "border-[#63481d] bg-[#241d12] text-[#f1bd58]"
                        : "border-[#2f2842] bg-[#14101f] text-[#ccc] hover:border-[#8b5cf6]"
                    }`}
                  >
                    {c.text}
                  </button>
                );
              })}
            </div>
            {prereqPick && prereqPick !== assignment.prerequisiteCheck.correctChoiceId && (
              <p className="mt-2 text-[11px] leading-4 text-[#e2d4ff]">
                Refresher: {assignment.prerequisiteCheck.refresher}
              </p>
            )}
          </div>
        )}

        {/* Concrete visual example */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="font-semibold uppercase tracking-[.1em] text-[#888]">EXAMPLE</span>
            <span className="font-mono text-[#aaa]">{step.example.inputLabel}</span>
          </div>
          <StructureSnapshotView
            snapshot={step.example.snapshot}
            title={step.example.outputLabel}
          />
        </div>

        {/* Done when checklist */}
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.1em] text-[#888]">
            DONE WHEN
          </p>
          <div className="space-y-1.5">
            {step.doneWhen.map((item) => {
              const res = execution?.tests.find((t) => t.id === item.testId);
              const passed = res?.passed ?? false;
              const failed = res !== undefined && !res.passed;
              return (
                <div
                  key={item.testId}
                  className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] ${
                    passed
                      ? "border-[#25432d] bg-[#142018] text-[#8fd9a3]"
                      : failed
                        ? "border-[#523a80] bg-[#201930] text-[#e2d4ff]"
                        : "border-[#2a2a2a] bg-[#171717] text-[#ccc]"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                      passed
                        ? "border-[#2e7843] bg-[#1a3a24] text-[#5ed47d]"
                        : failed
                          ? "border-[#8b5cf6] bg-[#2c1f4a] text-[#d8b4fe]"
                          : "border-[#444] text-[#666]"
                    }`}
                  >
                    {passed ? <Icon name="check" size={10} /> : failed ? "!" : "·"}
                  </span>
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* TRUE 3-LEVEL PROGRESSIVE GUIDE (Productive struggle first, pull one level at a time) */}
        {!stepPassed && (
          <div className="rounded-xl border border-[#3a2d5c] bg-[#171324] p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-[#a78bfa]">
                <Icon name="spark" size={13} />
                PROGRESSIVE GUIDE
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map((lvl) => (
                  <button
                    type="button"
                    key={lvl}
                    onClick={() => updateGuideLevel(lvl as 1 | 2 | 3)}
                    title={`Level ${lvl}`}
                    className={`h-2 w-5 rounded-full transition ${
                      guideLevel >= lvl ? "bg-[#8b5cf6]" : "bg-[#2c2540] hover:bg-[#433663]"
                    }`}
                  />
                ))}
                <span className="ml-1 font-mono text-[10px] text-[#888]">{guideLevel}/3</span>
              </div>
            </div>

            {recommendedGuideReason && guideLevel > 0 && (
              <div className="mt-2 flex items-center justify-between text-[10px] text-[#a78bfa]">
                <span>{recommendedGuideReason}</span>
                <button
                  type="button"
                  onClick={() => updateGuideLevel(0)}
                  className="text-[#888] underline hover:text-white"
                >
                  Hide hints
                </button>
              </div>
            )}

            {guideLevel === 0 && (
              <button
                type="button"
                onClick={() => updateGuideLevel(1)}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#5b3f8f] bg-[#231a38] py-2 text-[12px] font-medium text-[#e2d4ff] hover:border-[#8b5cf6] hover:bg-[#2c2047]"
              >
                Need a nudge? Unlock Level 1 · Plain-English plan <Icon name="arrow" size={13} />
              </button>
            )}

            {/* Level 1: Plain-English 1-2-3 Plan */}
            {guideLevel >= 1 && step.starterSteps && (
              <div className="mt-3 rounded-lg border border-[#2f254a] bg-[#120e1d] p-3">
                <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-[#c4b5fd]">
                  LEVEL 1 · PLAIN-ENGLISH PLAN
                </p>
                <ol className="space-y-1.5 text-[12px] leading-5 text-[#dbd4eb]">
                  {step.starterSteps.map((s, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-mono font-semibold text-[#a78bfa]">{idx + 1}.</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
                {guideLevel === 1 && (
                  <button
                    type="button"
                    onClick={() => updateGuideLevel(2)}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#4c3575] bg-[#1e1730] py-1.5 text-[11px] font-medium text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white"
                  >
                    Still unsure of the Python syntax? Unlock Level 2 <Icon name="arrow" size={12} />
                  </button>
                )}
              </div>
            )}

            {/* Level 2: Fill-in-the-blank Python Syntax Pattern */}
            {guideLevel >= 2 && step.syntaxPattern && (
              <div className="mt-2.5 rounded-lg border border-[#3a2c59] bg-[#120e1d] p-3">
                <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-[#c4b5fd]">
                  LEVEL 2 · PYTHON PATTERN (FILL IN THE BLANKS)
                </p>
                <pre className="overflow-x-auto rounded-md border border-[#2d2345] bg-[#0c0914] p-2.5 font-mono text-[12px] leading-5 text-[#e9d5ff]">
                  {step.syntaxPattern}
                </pre>
                {guideLevel === 2 && (
                  <button
                    type="button"
                    onClick={() => updateGuideLevel(3)}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#4c3575] bg-[#1e1730] py-1.5 text-[11px] font-medium text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white"
                  >
                    Want hands-on practice first? Unlock Level 3 · Reorder lines{" "}
                    <Icon name="arrow" size={12} />
                  </button>
                )}
              </div>
            )}

            {/* Level 3: Interactive Parsons Line-Order Practice */}
            {guideLevel >= 3 && (
              <div className="mt-2.5">
                <ParsonsFallback config={step.parsons} />
              </div>
            )}
          </div>
        )}

        {/* Light-mode optional walkthrough trigger when failing */}
        {guideMode === "light" && hasFailure && onOpenWalkthrough && (
          <button
            type="button"
            onClick={onOpenWalkthrough}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#523a80] bg-[#201930] py-2.5 text-[12px] font-medium text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white"
          >
            <Icon name="target" size={14} /> Walk me through what went wrong
          </button>
        )}

        {/* Pass moment: Why this works + 1-tap self-explanation */}
        {stepPassed && (
          <div className="rounded-xl border border-[#25432d] bg-[#132017] p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#5ed47d]">
              <Icon name="check" size={14} /> STEP PASSED · WHY THIS WORKS
            </div>
            <p className="mt-1.5 text-[13px] leading-5 text-[#b5d9be]">{step.whyItWorks}</p>

            {selfExplainState === "idle" && !allStepsPassed && (
              <button
                type="button"
                onClick={onStartSelfExplain}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#22c55e] py-2 text-[12px] font-semibold text-[#0b1f12] hover:bg-[#4ade80]"
              >
                Quick check to unlock next step <Icon name="arrow" size={13} />
              </button>
            )}

            {selfExplainState === "selecting" && (
              <div className="mt-3 rounded-lg border border-[#2d583a] bg-[#0f1a13] p-3">
                <p className="text-[12px] font-medium text-white">{step.selfExplain.prompt}</p>
                <p className="mt-1.5 font-mono text-[11px] text-[#8fd9a3]">
                  {selectedLine
                    ? `Selected line ${selectedLine}`
                    : "Click a line in the editor on the right →"}
                </p>
                <button
                  type="button"
                  disabled={!selectedLine}
                  onClick={onConfirmSelfExplain}
                  className="mt-2.5 w-full rounded-lg bg-[#8b5cf6] py-2 text-[12px] font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-40"
                >
                  Confirm line {selectedLine ?? ""}
                </button>
              </div>
            )}

            {(selfExplainState === "passed" || selfExplainState === "missed") && (
              <div className="mt-3 space-y-2.5 border-t border-[#213b29] pt-3">
                <p
                  className={`text-[12px] leading-5 ${
                    selfExplainState === "passed" ? "text-[#6ee794]" : "text-[#e5a83c]"
                  }`}
                >
                  {selfExplainState === "passed" ? "Spot on — " : "Close — "}
                  {step.selfExplain.explanation}
                </p>
                {!isLastStep ? (
                  <button
                    type="button"
                    onClick={onAdvanceStep}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#8b5cf6] py-2 text-[12px] font-semibold text-white hover:bg-[#7c3aed]"
                  >
                    Continue to Step {stepIndex + 2} <Icon name="arrow" size={13} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStartOwnershipGate}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#8b5cf6] py-2 text-[12px] font-semibold text-white hover:bg-[#7c3aed]"
                  >
                    Prove you own it (3 quick checks) <Icon name="arrow" size={13} />
                  </button>
                )}
              </div>
            )}

            {allStepsPassed && selfExplainState === "idle" && (
              <button
                type="button"
                onClick={onStartOwnershipGate}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#8b5cf6] py-2 text-[12px] font-semibold text-white hover:bg-[#7c3aed]"
              >
                All tests pass — prove you own it (3 quick checks) <Icon name="arrow" size={13} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Full Brief Modal */}
      {briefOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#333] bg-[#161616] p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-[#a78bfa]">
                  {assignment.course}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-white">{assignment.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setBriefOpen(false)}
                className="text-[#777] hover:text-white"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <p className="mt-3 text-[13px] leading-6 text-[#ccc]">{assignment.brief}</p>
            <div className="mt-4 space-y-2 border-t border-[#292929] pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[.12em] text-[#888]">
                STEPS IN THIS ASSIGNMENT
              </p>
              {assignment.steps.map((s, i) => (
                <div key={s.id} className="flex gap-2.5 text-[13px] text-[#ccc]">
                  <span className="font-mono text-[#a78bfa]">{i + 1}.</span>
                  <div>
                    <span className="font-medium text-white">{s.title}</span>
                    <span className="text-[#888]"> — {s.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
