import { useMemo, useState } from "react";
import type {
  Assignment,
  DivergenceReport,
  RoadmapStep,
  StructureSnapshot,
  TraceFrame,
} from "../../types/own";
import { askSocraticMentor } from "../../services/aiService";
import { Icon } from "../icons";
import { StructureSnapshotView } from "../interactive/StructureSnapshotView";
import { ParsonsFallback } from "../interactive/ParsonsFallback";

export type WalkthroughPhase = "predict" | "observe" | "investigate" | "explain" | "repair";

const PHASE_ORDER: WalkthroughPhase[] = ["predict", "observe", "investigate", "explain", "repair"];
const PHASE_LABELS: Record<WalkthroughPhase, string> = {
  predict: "1. Predict",
  observe: "2. Observe",
  investigate: "3. Trace",
  explain: "4. Explain",
  repair: "5. Repair",
};

interface GuidedWalkthroughPanelProps {
  assignment: Assignment;
  step: RoadmapStep;
  code: string;
  divergence: DivergenceReport;
  attemptsOnStep: number;
  phase: WalkthroughPhase;
  setPhase: (p: WalkthroughPhase) => void;
  traceIndex: number;
  setTraceIndex: (i: number) => void;
  onExitWalkthrough: () => void;
  onOpenAsk: () => void;
  onRunFix: () => void;
  running: boolean;
  apiKey?: string;
  onTokensUsed: (n: number) => void;
}

export function GuidedWalkthroughPanel({
  assignment,
  step,
  code,
  divergence,
  attemptsOnStep,
  phase,
  setPhase,
  traceIndex,
  setTraceIndex,
  onExitWalkthrough,
  onOpenAsk,
  onRunFix,
  running,
  apiKey,
  onTokensUsed,
}: GuidedWalkthroughPanelProps) {
  const [predictPick, setPredictPick] = useState<"actual" | "expected" | "distractor" | null>(null);
  const [showExpectedDiff, setShowExpectedDiff] = useState(false);
  const [hypothesisPick, setHypothesisPick] = useState<string | null>(null);
  const [showChoices, setShowChoices] = useState(false);
  const [customText, setCustomText] = useState("");
  const [customReply, setCustomReply] = useState<string | null>(null);
  const [customLoading, setCustomLoading] = useState(false);

  const predictOptions = useMemo(() => {
    const items: { id: "actual" | "expected" | "distractor"; snapshot: StructureSnapshot }[] = [
      { id: "expected", snapshot: divergence.expectedSnapshot },
      { id: "actual", snapshot: divergence.actualSnapshot },
      { id: "distractor", snapshot: divergence.distractorSnapshot },
    ];
    const shift = step.id.length % 3;
    return [...items.slice(shift), ...items.slice(0, shift)];
  }, [divergence, step.id]);

  const activeFrame: TraceFrame | null =
    divergence.frames[traceIndex] ?? divergence.frames[0] ?? null;

  const matchedMisconception =
    step.misconceptions.find((m) => m.id === divergence.matchedMisconceptionId) ??
    step.misconceptions[0];

  const handleCustomHypothesis = async () => {
    if (!customText.trim() || customLoading) return;
    setCustomLoading(true);
    try {
      const res = await askSocraticMentor({
        assignment,
        stepTitle: step.title,
        stepBrief: step.goal,
        code,
        failingTest: `${divergence.testLabel} (line ${divergence.divergenceLine})`,
        recentTurns: [],
        question: `My explanation for why this happened: ${customText.trim()}. Is my reasoning on track?`,
        userApiKey: apiKey,
        assistanceLevel: 2,
      });
      if (res.tokensUsed > 0) onTokensUsed(res.tokensUsed);
      setCustomReply(res.reply);
    } finally {
      setCustomLoading(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header + 5-step bar: Predict → Observe → Trace → Explain → Repair */}
      <div className="border-b border-[#292929] p-4">
        <div className="flex items-center justify-between">
          <span className="rounded-full border border-[#5b3f8f] bg-[#221a33] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#d8b4fe]">
            {divergence.kind === "crash"
              ? "CRASH WALKTHROUGH"
              : divergence.kind === "infinite-loop"
                ? "LOOP STUCK · WALKTHROUGH"
                : "GUIDED WALKTHROUGH"}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenAsk}
              className="rounded border border-[#343434] bg-[#1c1c1c] px-2 py-0.5 text-[10px] text-[#bbb] hover:border-[#8b5cf6] hover:text-white"
            >
              Ask about this
            </button>
            <button
              type="button"
              onClick={onExitWalkthrough}
              title="Back to Task Card"
              className="text-[10px] text-[#777] hover:text-white"
            >
              Task
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-5 gap-1">
          {PHASE_ORDER.map((p) => {
            const active = phase === p;
            const past = PHASE_ORDER.indexOf(p) < PHASE_ORDER.indexOf(phase);
            return (
              <button
                type="button"
                key={p}
                onClick={() => setPhase(p)}
                className={`rounded py-1 text-center font-mono text-[9px] transition ${
                  active
                    ? "bg-[#8b5cf6] font-semibold text-white"
                    : past
                      ? "bg-[#213326] text-[#66d182]"
                      : "bg-[#1d1d1d] text-[#666] hover:text-[#aaa]"
                }`}
              >
                {PHASE_LABELS[p]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-step body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {/* 1. PREDICT (Before revealing reference output!) */}
        {phase === "predict" && (
          <>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Before seeing the output: what do you expect YOUR code to produce?
              </h3>
              <p className="mt-1 font-mono text-[11px] text-[#a78bfa]">
                Input: {divergence.operationLabel}
              </p>
              <p className="mt-1 text-[12px] leading-5 text-[#999]">
                Read your code carefully and pick what you think Python actually produced.
              </p>
            </div>

            <div className="space-y-2">
              {predictOptions.map((opt, idx) => {
                const picked = predictPick === opt.id;
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => setPredictPick(opt.id)}
                    className={`block w-full rounded-xl border p-1.5 text-left transition ${
                      picked
                        ? "border-[#8b5cf6] bg-[#241b36]"
                        : "border-[#2b2b2b] bg-[#171717] hover:border-[#444]"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between px-1.5 pt-0.5 text-[10px]">
                      <span className="font-mono text-[#aaa]">
                        Option {String.fromCharCode(65 + idx)}
                      </span>
                      {picked && <span className="text-[#c4b5fd]">Selected prediction</span>}
                    </div>
                    <StructureSnapshotView snapshot={opt.snapshot} compact />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!predictPick}
              onClick={() => {
                setShowExpectedDiff(false);
                setPhase("observe");
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8b5cf6] py-2.5 text-[12px] font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-40"
            >
              Observe what your code actually did <Icon name="arrow" size={13} />
            </button>
          </>
        )}

        {/* 2. OBSERVE (Actual output first, then compare with expected) */}
        {phase === "observe" && (
          <>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Here is what your code actually produced
              </h3>
              <p className="mt-1 text-[12px] leading-5 text-[#aaa]">
                {predictPick === "actual"
                  ? "Your prediction matched what Python ran! Now compare it against the goal."
                  : "Notice how what Python actually produced differed from your prediction."}
              </p>
            </div>

            {divergence.plainError && (
              <div className="rounded-lg border border-[#5b3f8f] bg-[#221a33] p-3 text-[12px] leading-5 text-[#e9d5ff]">
                <span className="font-mono text-[10px] font-semibold uppercase text-[#c4b5fd]">
                  Line {divergence.divergenceLine} ·{" "}
                </span>
                {divergence.plainError}
              </div>
            )}

            <StructureSnapshotView
              snapshot={divergence.actualSnapshot}
              compareWith={showExpectedDiff ? divergence.expectedSnapshot : undefined}
              title="Actual (your code's output)"
              compact
            />

            {!showExpectedDiff ? (
              <button
                type="button"
                onClick={() => setShowExpectedDiff(true)}
                className="w-full rounded-lg border border-[#4c3575] bg-[#1e1730] py-2 text-[12px] font-medium text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white"
              >
                Compare against expected target
              </button>
            ) : (
              <StructureSnapshotView
                snapshot={divergence.expectedSnapshot}
                title="Expected (target output)"
                compact
              />
            )}

            <button
              type="button"
              onClick={() => {
                setTraceIndex(0);
                setPhase("investigate");
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8b5cf6] py-2.5 text-[12px] font-semibold text-white hover:bg-[#7c3aed]"
            >
              Investigate your execution trace <Icon name="arrow" size={13} />
            </button>
          </>
        )}

        {/* 3. INVESTIGATE (Synced Execution Trace Scrubber) */}
        {phase === "investigate" && (
          <>
            <div>
              <h3 className="text-sm font-semibold text-white">Investigate your trace</h3>
              <p className="mt-1 text-[12px] leading-5 text-[#999]">
                Step through your own execution below. The highlighted line and variables on the
                right update at every step.
              </p>
            </div>

            {divergence.frames.length === 0 ? (
              <div className="rounded-lg border border-[#2f2f2f] bg-[#181818] p-3 text-[12px] text-[#aaa]">
                Your function exited on line {divergence.divergenceLine} before entering a loop.
              </div>
            ) : (
              <div className="rounded-xl border border-[#2f2f2f] bg-[#161616] p-3.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#888]">
                  <span>
                    STEP {traceIndex + 1} / {divergence.frames.length}
                  </span>
                  <span className="text-[#c4b5fd]">
                    {activeFrame ? `line ${activeFrame.line} · ${activeFrame.func}()` : ""}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={traceIndex <= 0}
                    onClick={() => setTraceIndex(Math.max(0, traceIndex - 1))}
                    className="rounded border border-[#333] bg-[#202020] px-2.5 py-1.5 font-mono text-[11px] text-[#ddd] hover:border-[#555] disabled:opacity-35"
                  >
                    ◀ Prev
                  </button>
                  <button
                    type="button"
                    disabled={traceIndex >= divergence.frames.length - 1}
                    onClick={() =>
                      setTraceIndex(Math.min(divergence.frames.length - 1, traceIndex + 1))
                    }
                    className="rounded border border-[#333] bg-[#202020] px-2.5 py-1.5 font-mono text-[11px] text-[#ddd] hover:border-[#555] disabled:opacity-35"
                  >
                    Next ▶
                  </button>
                  <button
                    type="button"
                    onClick={() => setTraceIndex(divergence.divergenceFrameIndex)}
                    className="ml-auto rounded border border-[#523a80] bg-[#211930] px-2.5 py-1.5 text-[10px] font-medium text-[#d8b4fe] hover:border-[#8b5cf6]"
                  >
                    Jump to divergence
                  </button>
                </div>

                {activeFrame && (
                  <div className="mt-3 border-t border-[#262626] pt-2.5">
                    <p className="mb-1.5 font-mono text-[9px] uppercase text-[#777]">
                      VARIABLES AT LINE {activeFrame.line}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.keys(activeFrame.locals).length === 0 ? (
                        <span className="font-mono text-[11px] text-[#666]">
                          no local variables yet
                        </span>
                      ) : (
                        Object.entries(activeFrame.locals).map(([k, v]) => (
                          <span
                            key={k}
                            className="rounded border border-[#4c3575] bg-[#1f1730] px-2 py-0.5 font-mono text-[11px] text-[#e2d4ff]"
                          >
                            {k} = {v}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setPhase("explain")}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8b5cf6] py-2.5 text-[12px] font-semibold text-white hover:bg-[#7c3aed]"
            >
              Next: Explain why it happened <Icon name="arrow" size={13} />
            </button>
          </>
        )}

        {/* 4. EXPLAIN (Own attempt first, then misconception choices) */}
        {phase === "explain" && (
          <>
            <div>
              <h3 className="text-sm font-semibold text-white">Why did this happen?</h3>
              <p className="mt-1 text-[12px] leading-5 text-[#999]">
                State your hypothesis in one sentence — or open common causes if you&apos;re unsure.
              </p>
            </div>

            <div className="space-y-2 rounded-lg border border-[#303030] bg-[#181818] p-3">
              <textarea
                rows={2}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="I think it behaved this way because..."
                className="w-full resize-none rounded border border-[#333] bg-[#111] p-2 text-[12px] text-white outline-none focus:border-[#8b5cf6]"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={!customText.trim() || customLoading}
                  onClick={() => void handleCustomHypothesis()}
                  className="rounded-md bg-[#2b2047] px-3 py-1.5 text-[11px] font-medium text-[#e2d4ff] hover:bg-[#3a2b5e] disabled:opacity-40"
                >
                  {customLoading ? "Checking..." : "Check my explanation"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowChoices((v) => !v)}
                  className="text-[11px] text-[#a78bfa] underline underline-offset-2 hover:text-white"
                >
                  {showChoices ? "Hide common causes" : "Show common causes"}
                </button>
              </div>
              {customReply && (
                <p className="rounded border border-[#3c2e5c] bg-[#1d172b] p-2.5 text-[12px] leading-5 text-[#e2d4ff]">
                  {customReply}
                </p>
              )}
            </div>

            {showChoices && (
              <div className="space-y-2">
                {step.misconceptions.map((m) => {
                  const picked = hypothesisPick === m.id;
                  const isBest = m.id === matchedMisconception?.id;
                  return (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => setHypothesisPick(m.id)}
                      className={`w-full rounded-lg border p-3 text-left text-[12px] leading-5 transition ${
                        picked
                          ? isBest
                            ? "border-[#2e7843] bg-[#15241a] text-white"
                            : "border-[#63481d] bg-[#241d12] text-white"
                          : "border-[#2e2e2e] bg-[#181818] text-[#ccc] hover:border-[#444]"
                      }`}
                    >
                      <p className="font-medium">{m.label}</p>
                      {picked && (
                        <p
                          className={`mt-1.5 text-[11px] ${
                            isBest ? "text-[#8fd9a3]" : "text-[#e5a83c]"
                          }`}
                        >
                          {isBest
                            ? `Spot on! ${m.explanation}`
                            : `Look closer: ${matchedMisconception?.explanation ?? m.explanation}`}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={!hypothesisPick && !customReply && !customText.trim()}
              onClick={() => setPhase("repair")}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8b5cf6] py-2.5 text-[12px] font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-40"
            >
              Unlock editor & repair <Icon name="arrow" size={13} />
            </button>
          </>
        )}

        {/* 5. REPAIR (+ Escalation Ladder) */}
        {phase === "repair" && (
          <>
            <div>
              <h3 className="text-sm font-semibold text-white">Repair your implementation</h3>
              <p className="mt-1 text-[12px] leading-5 text-[#999]">
                Line <span className="font-mono text-[#c4b5fd]">{divergence.divergenceLine}</span>{" "}
                is highlighted in the editor. Make your edit and click{" "}
                <strong className="text-white">Run & check fix</strong>.
              </p>
            </div>

            {matchedMisconception && (
              <div className="rounded-lg border border-[#2d4a36] bg-[#142018] p-3 text-[12px] leading-5 text-[#a3d4b0]">
                <p className="font-semibold text-[#5ed47d]">Key takeaway</p>
                <p className="mt-1">{matchedMisconception.explanation}</p>
              </div>
            )}

            {attemptsOnStep >= 3 && (
              <div className="rounded-lg border border-[#51401f] bg-[#221c13] p-3 text-[12px] leading-5 text-[#d6be8c]">
                <p className="font-mono text-[10px] font-semibold uppercase text-[#e5a83c]">
                  CONCEPTUAL HINT (ATTEMPT {attemptsOnStep})
                </p>
                <p className="mt-1">{step.conceptHint}</p>
              </div>
            )}

            {attemptsOnStep >= 4 && <ParsonsFallback config={step.parsons} />}

            <button
              type="button"
              disabled={running}
              onClick={onRunFix}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8b5cf6] py-2.5 text-[13px] font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-50"
            >
              <Icon name="play" size={13} />
              {running ? "Running Python 3.12..." : "Run & check fix"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
