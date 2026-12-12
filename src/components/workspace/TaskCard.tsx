import { useEffect, useState } from "react";
import type { Assignment, DivergenceReport, ExecutionResult } from "../../types/own";
import { Icon } from "../icons";
import { InlineCodeText } from "../InlineCodeText";
import { StructureSnapshotView } from "../interactive/StructureSnapshotView";
import { ParsonsFallback } from "../interactive/ParsonsFallback";

interface TaskCardProps {
  assignment: Assignment;
  stepIndex: number;
  execution: ExecutionResult | null;
  hasRunThisStep: boolean;
  attemptsOnStep: number;
  divergence: DivergenceReport | null;
  stepPassed: boolean;
  /** True if the student solved this step cleanly on try 1 without hints */
  solvedCleanly: boolean;
  selfExplainState: "idle" | "selecting" | "passed" | "missed";
  selectedLine: number | null;
  targetEditLine: number;
  onFocusEditLine: () => void;
  recommendedGuideLevel?: 0 | 1 | 2 | 3;
  onGuideLevelChange?: (level: 0 | 1 | 2 | 3) => void;
  onStartSelfExplain: () => void;
  onConfirmSelfExplain: () => void;
  onAdvanceStep: () => void;
  onStartOwnershipGate: () => void;
  allStepsPassed: boolean;
  onOpenWalkthrough?: () => void;
}

export function TaskCard({
  assignment,
  stepIndex,
  execution,
  hasRunThisStep,
  attemptsOnStep,
  divergence,
  stepPassed,
  solvedCleanly,
  selfExplainState,
  selectedLine,
  targetEditLine,
  onFocusEditLine,
  recommendedGuideLevel = 0,
  onGuideLevelChange,
  onStartSelfExplain,
  onConfirmSelfExplain,
  onAdvanceStep,
  onStartOwnershipGate,
  allStepsPassed,
  onOpenWalkthrough,
}: TaskCardProps) {
  const [briefOpen, setBriefOpen] = useState(false);
  const [guideLevel, setGuideLevel] = useState<0 | 1 | 2 | 3>(recommendedGuideLevel);

  const step = assignment.steps[stepIndex] ?? assignment.steps[0];
  const isLastStep = stepIndex >= assignment.steps.length - 1;

  // Reset guide level cleanly per step; adapt automatically as attempts increase
  useEffect(() => {
    setGuideLevel(recommendedGuideLevel);
    onGuideLevelChange?.(recommendedGuideLevel);
  }, [assignment.id, stepIndex, recommendedGuideLevel]);

  // Live behavioral adaptation: after 2 failures on the same step, gently open Level 1; after 3+, Level 2
  useEffect(() => {
    if (stepPassed) return;
    if (attemptsOnStep >= 3 && guideLevel < 2) {
      setGuideLevel(2);
      onGuideLevelChange?.(2);
    } else if (attemptsOnStep === 2 && guideLevel < 1) {
      setGuideLevel(1);
      onGuideLevelChange?.(1);
    }
  }, [attemptsOnStep, stepPassed]);

  const updateGuideLevel = (lvl: 0 | 1 | 2 | 3) => {
    setGuideLevel(lvl);
    onGuideLevelChange?.(lvl);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="space-y-5 p-5">
        {/* INSTANT PASS BANNER — pinned at the VERY TOP so it's NEVER hidden below the fold */}
        {stepPassed && (
          <div className="rounded-xl border border-[#254d32] bg-[#132218] p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.1em] text-[#5ed47d]">
                <Icon name="check" size={14} /> Step {stepIndex + 1} passed
              </span>
              {solvedCleanly && (
                <span className="rounded-full bg-[#1a3a24] px-2 py-0.5 font-mono text-[9px] text-[#86efac]">
                  1st try
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[13px] leading-5 text-[#c2e3cb]">
              <InlineCodeText text={step.whyItWorks} />
            </p>

            {/* Fast path: solved cleanly on try 1 -> 1-click Next Step (respects experienced coders!) */}
            {solvedCleanly && selfExplainState === "idle" && (
              <div className="mt-3">
                {allStepsPassed ? (
                  <button
                    type="button"
                    onClick={onStartOwnershipGate}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#8b5cf6] py-2.5 text-[13px] font-semibold text-white hover:bg-[#7c3aed]"
                  >
                    All steps pass — Prove you own it <Icon name="arrow" size={14} />
                  </button>
                ) : !isLastStep ? (
                  <button
                    type="button"
                    onClick={onAdvanceStep}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#22c55e] py-2.5 text-[13px] font-semibold text-[#0b1f12] hover:bg-[#4ade80]"
                  >
                    Next step: {assignment.steps[stepIndex + 1]?.title}{" "}
                    <Icon name="arrow" size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStartOwnershipGate}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#8b5cf6] py-2.5 text-[13px] font-semibold text-white hover:bg-[#7c3aed]"
                  >
                    Prove you own it <Icon name="arrow" size={14} />
                  </button>
                )}
              </div>
            )}

            {/* Assisted / retried pass: quick 1-tap self-explanation right in the top banner */}
            {!solvedCleanly && selfExplainState === "idle" && (
              <button
                type="button"
                onClick={onStartSelfExplain}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#22c55e] py-2 text-[12px] font-semibold text-[#0b1f12] hover:bg-[#4ade80]"
              >
                Quick check to lock it in <Icon name="arrow" size={13} />
              </button>
            )}

            {selfExplainState === "selecting" && (
              <div className="mt-3 rounded-lg border border-[#2d583a] bg-[#0f1a13] p-3">
                <p className="text-[12px] font-medium text-white">
                  <InlineCodeText text={step.selfExplain.prompt} />
                </p>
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
                  <InlineCodeText text={step.selfExplain.explanation} />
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
                    Prove you own it <Icon name="arrow" size={13} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* 1. STEP GOAL (Ultra-clean, zero clutter) */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[.12em] text-[#a78bfa]">
              Step {stepIndex + 1} of {assignment.steps.length}
            </span>
            <button
              type="button"
              onClick={() => setBriefOpen(true)}
              className="rounded border border-[#2f2f2f] bg-[#1a1a1a] px-2.5 py-1 text-[11px] text-[#aaa] hover:border-[#444] hover:text-white"
            >
              Full brief
            </button>
          </div>
          <h2 className="mt-2 text-lg font-semibold tracking-[-.02em] text-white">{step.title}</h2>
          <p className="mt-1.5 text-[13px] leading-6 text-[#c8c8c8]">
            <InlineCodeText text={step.goal} />
          </p>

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

        {/* 2. CONCRETE VISUAL EXAMPLE */}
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

        {/* 3. DONE WHEN CHECKLIST (Only shows red FAIL after student actually runs on this step!) */}
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.1em] text-[#888]">
            DONE WHEN
          </p>
          <div className="space-y-1.5">
            {step.doneWhen.map((item) => {
              const res = execution?.tests.find((t) => t.id === item.testId);
              const passed = res?.passed ?? false;
              const failed = hasRunThisStep && res !== undefined && !res.passed;
              return (
                <div
                  key={item.testId}
                  className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] ${
                    passed
                      ? "border-[#25432d] bg-[#142018] text-[#8fd9a3]"
                      : failed
                        ? "border-[#6e2a39] bg-[#261419] text-[#fecdd3]"
                        : "border-[#2a2a2a] bg-[#171717] text-[#ccc]"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                      passed
                        ? "border-[#2e7843] bg-[#1a3a24] text-[#5ed47d]"
                        : failed
                          ? "border-[#e11d48] bg-[#3b1621] text-[#fda4af]"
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

        {/* PROGRESSIVE IN-PLACE FAILURE HELP (Appears calmly on Fail #1 without locking the editor!) */}
        {!stepPassed && hasRunThisStep && divergence && (
          <div className="rounded-xl border border-[#6e2a39] bg-[#1f1317] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-[#fda4af]">
                WHAT HAPPENED (ATTEMPT {attemptsOnStep})
              </span>
              {onOpenWalkthrough && (
                <button
                  type="button"
                  onClick={onOpenWalkthrough}
                  className="text-[11px] font-medium text-[#c4b5fd] underline underline-offset-2 hover:text-white"
                >
                  Walk me through it →
                </button>
              )}
            </div>
            {divergence.plainError && (
              <p className="mt-2 text-[12px] leading-5 text-[#fecdd3]">
                <InlineCodeText text={divergence.plainError} />
              </p>
            )}
            <div className="mt-3">
              <StructureSnapshotView
                snapshot={divergence.actualSnapshot}
                compareWith={divergence.expectedSnapshot}
                title="What your code produced"
                compact
              />
            </div>
          </div>
        )}

        {/* ON-DEMAND / AUTO-ADAPTED HINTS (Slim button at Level 0; expands cleanly as needed) */}
        {!stepPassed && (
          <div>
            {guideLevel === 0 ? (
              <button
                type="button"
                onClick={() => updateGuideLevel(1)}
                className="flex w-full items-center justify-between rounded-xl border border-[#2f2842] bg-[#171422] px-4 py-2.5 text-[12px] font-medium text-[#c4b5fd] hover:border-[#8b5cf6] hover:text-white"
              >
                <span className="flex items-center gap-2">
                  <Icon name="spark" size={14} className="text-[#a78bfa]" />
                  Need a hint? Show step-by-step plan
                </span>
                <span className="font-mono text-[10px] text-[#777]">1 / 3</span>
              </button>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-[#3a2d5c] bg-[#171324] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-[#a78bfa]">
                    HINT LEVEL {guideLevel} OF 3
                  </span>
                  <button
                    type="button"
                    onClick={() => updateGuideLevel(0)}
                    className="text-[10px] text-[#888] hover:text-white"
                  >
                    Hide hints
                  </button>
                </div>

                {guideLevel >= 1 && step.starterSteps && (
                  <div className="rounded-lg border border-[#2f254a] bg-[#120e1d] p-3">
                    <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase text-[#c4b5fd]">
                      1. Plain-English plan
                    </p>
                    <ol className="space-y-1.5 text-[12px] leading-5 text-[#dbd4eb]">
                      {step.starterSteps.map((s, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="font-mono font-semibold text-[#a78bfa]">{idx + 1}.</span>
                          <span>
                            <InlineCodeText text={s} />
                          </span>
                        </li>
                      ))}
                    </ol>
                    {guideLevel === 1 && (
                      <button
                        type="button"
                        onClick={() => updateGuideLevel(2)}
                        className="mt-2.5 w-full rounded-lg border border-[#4c3575] bg-[#1e1730] py-1.5 text-[11px] font-medium text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white"
                      >
                        Show Python fill-in-the-blank pattern →
                      </button>
                    )}
                  </div>
                )}

                {guideLevel >= 2 && step.syntaxPattern && (
                  <div className="rounded-lg border border-[#3a2c59] bg-[#120e1d] p-3">
                    <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase text-[#c4b5fd]">
                      2. Python pattern (fill in the blanks)
                    </p>
                    <pre className="overflow-x-auto rounded-md border border-[#2d2345] bg-[#0c0914] p-2.5 font-mono text-[12px] leading-5 text-[#e9d5ff]">
                      {step.syntaxPattern}
                    </pre>
                    {guideLevel === 2 && (
                      <button
                        type="button"
                        onClick={() => updateGuideLevel(3)}
                        className="mt-2.5 w-full rounded-lg border border-[#4c3575] bg-[#1e1730] py-1.5 text-[11px] font-medium text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white"
                      >
                        Practice putting the lines in order →
                      </button>
                    )}
                  </div>
                )}

                {guideLevel >= 3 && <ParsonsFallback config={step.parsons} />}
              </div>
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
