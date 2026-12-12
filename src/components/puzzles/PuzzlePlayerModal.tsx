import { useState } from "react";
import type { PuzzleDefinition } from "../../types/own";
import { Icon } from "../icons";
import { NodePointerVisualizer } from "../interactive/NodePointerVisualizer";
import { ArrayLoopStepper } from "../interactive/ArrayLoopStepper";
import { CodeEditorEngine } from "../interactive/CodeEditorEngine";

interface PuzzlePlayerModalProps {
  puzzle: PuzzleDefinition;
  queueLabel?: string;
  onClose: () => void;
  onComplete: (puzzle: PuzzleDefinition) => void;
  onApplyInWorkspace?: (blindSpotId: string) => void;
}

export function PuzzlePlayerModal({
  puzzle,
  queueLabel,
  onClose,
  onComplete,
  onApplyInWorkspace,
}: PuzzlePlayerModalProps) {
  const [solved, setSolved] = useState(false);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [pinpointErr, setPinpointErr] = useState<string | null>(null);

  const [selectedOutput, setSelectedOutput] = useState<string>("");
  const [outputStep, setOutputStep] = useState<number>(0);
  const [outputErr, setOutputErr] = useState<string | null>(null);

  const markSolved = () => {
    setSolved(true);
  };

  const handlePinpointCheck = () => {
    if (puzzle.payload.kind !== "line-pinpoint" || selectedLine === null) return;
    if (puzzle.payload.validLines.includes(selectedLine)) {
      setPinpointErr(null);
      markSolved();
    } else {
      setPinpointErr(`Line ${selectedLine} isn't the culprit—trace what happens at each line.`);
    }
  };

  const handleOutputCheck = () => {
    if (puzzle.payload.kind !== "output-predict" || !selectedOutput) return;
    if (selectedOutput === puzzle.payload.correctChoice) {
      setOutputErr(null);
      setOutputStep(puzzle.payload.steps.length - 1);
      markSolved();
    } else {
      setOutputErr(`Not ${selectedOutput}. Step through the array below to see where low stops.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#333] bg-[#151515] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#292929] px-6 py-4">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[#e5a83c]">
              {queueLabel ? `${queueLabel} · ` : ""}ZERO-TYPING MICRO-GAME · {puzzle.durationMin} MIN
            </p>
            <h2 className="mt-1 text-base font-semibold text-white">{puzzle.title}</h2>
            <p className="mt-1 text-[11px] text-[#888]">{puzzle.desc}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#777] hover:bg-[#242424] hover:text-white"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="p-6">
          {/* Template 1: Pointer Trace */}
          {puzzle.payload.kind === "pointer-trace" && (
            <NodePointerVisualizer
              nodes={puzzle.payload.nodes}
              rootId={puzzle.payload.rootId}
              targetValue={puzzle.payload.targetValue}
              mode={puzzle.payload.mode}
              onComplete={markSolved}
            />
          )}

          {/* Template 2: Array Bounds */}
          {puzzle.payload.kind === "array-bounds" && (
            <div>
              <p className="mb-3 text-xs text-[#bbb]">{puzzle.payload.prompt}</p>
              <ArrayLoopStepper
                mode="bound-check"
                array={puzzle.payload.array}
                target={puzzle.payload.target}
                correctOperator={puzzle.payload.correctOperator}
                correctInitHigh={puzzle.payload.correctInitHigh}
                onComplete={markSolved}
              />
            </div>
          )}

          {/* Template 3: Line Pinpoint */}
          {puzzle.payload.kind === "line-pinpoint" && (
            <div>
              <p className="mb-3 text-xs text-[#bbb]">{puzzle.payload.prompt}</p>
              <div className="overflow-hidden rounded-xl border border-[#2b2b2b]">
                <CodeEditorEngine
                  filename={puzzle.payload.filename}
                  code={puzzle.payload.code.join("\n")}
                  stage="dissect"
                  pyodideStatus="ready"
                  hideConsole
                  overlay={{
                    mode: "pinpoint",
                    selectedLine,
                    onSelectLine: (n) => {
                      setSelectedLine(n);
                      setPinpointErr(null);
                    },
                  }}
                />
              </div>
              {pinpointErr && (
                <p className="mt-3 rounded-md border border-[#5e2a33] bg-[#27171a] px-3 py-2 text-[10px] text-[#f08c9a]">
                  {pinpointErr}
                </p>
              )}
              {!solved && (
                <button
                  type="button"
                  disabled={selectedLine === null}
                  onClick={handlePinpointCheck}
                  className="mt-3 w-full rounded-md bg-[#8b5cf6] py-2 text-[11px] font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-40"
                >
                  {selectedLine ? `Lock in line ${selectedLine}` : "Click a line above"}
                </button>
              )}
            </div>
          )}

          {/* Output Predict + Visual Array Replay */}
          {puzzle.payload.kind === "output-predict" &&
            (() => {
              const op = puzzle.payload;
              const st = op.steps[outputStep];
              return (
                <div className="space-y-4">
                  <p className="text-xs text-[#bbb]">{op.prompt}</p>
                  <pre className="rounded-lg border border-[#2b2b2b] bg-[#101010] p-3 font-mono text-[11px] leading-5 text-[#d4d4d4]">
                    {op.code.join("\n")}
                  </pre>
                  <div className="rounded-lg border border-[#2b2b2b] bg-[#181818] p-3">
                    <div className="mb-2 flex items-center justify-between text-[9px] text-[#888]">
                      <span>VISUAL TRACE REPLAY: {st.label}</span>
                      <div className="flex gap-1.5">
                        {op.steps.map((s, idx) => (
                          <button
                            type="button"
                            key={s.label}
                            onClick={() => setOutputStep(idx)}
                            className={`rounded px-2 py-0.5 font-mono text-[9px] ${
                              outputStep === idx
                                ? "bg-[#8b5cf6] text-white"
                                : "bg-[#242424] text-[#888] hover:text-white"
                            }`}
                          >
                            Step {idx + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-center gap-2">
                      {op.array.map((v, i) => (
                        <div key={i} className="flex flex-col items-center gap-1">
                          <span className="font-mono text-[8px] text-[#666]">{i}</span>
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded border font-mono text-[11px] ${
                              i === st.mid
                                ? "border-[#8b5cf6] bg-[#241b36] text-white"
                                : i >= st.low && i <= st.high
                                  ? "border-[#3c3c3c] bg-[#1f1f1f] text-[#ddd]"
                                  : "border-[#232323] text-[#444] opacity-40"
                            }`}
                          >
                            {v}
                          </span>
                          <span className="font-mono text-[8px] text-[#e5a83c]">
                            {i === st.low && i === st.high
                              ? "L=H"
                              : i === st.low
                                ? "L"
                                : i === st.high
                                  ? "H"
                                  : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {op.choices.map((c) => (
                      <button
                        type="button"
                        key={c}
                        disabled={solved}
                        onClick={() => {
                          setSelectedOutput(c);
                          setOutputErr(null);
                        }}
                        className={`rounded-lg border py-2 font-mono text-xs transition ${
                          selectedOutput === c
                            ? "border-[#8b5cf6] bg-[#241b36] text-white"
                            : "border-[#303030] bg-[#181818] text-[#aaa] hover:border-[#444]"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  {outputErr && (
                    <p className="rounded-md border border-[#5e2a33] bg-[#27171a] px-3 py-2 text-[10px] text-[#f08c9a]">
                      {outputErr}
                    </p>
                  )}
                  {!solved && (
                    <button
                      type="button"
                      disabled={!selectedOutput}
                      onClick={handleOutputCheck}
                      className="w-full rounded-md bg-[#8b5cf6] py-2 text-[11px] font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-40"
                    >
                      Check prediction
                    </button>
                  )}
                </div>
              );
            })()}

          {/* Takeaway Banner */}
          {solved && (
            <div className="mt-4 rounded-xl border border-[#25432d] bg-[#152019] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#5ed47d]">
                <Icon name="check" size={14} /> Concept locked in (0 tokens used)
              </div>
              <p className="mt-1.5 text-[11px] leading-5 text-[#9bc4a5]">
                {puzzle.payload.takeaway}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onComplete(puzzle)}
                  className="rounded-md bg-[#22c55e] px-4 py-1.5 text-[11px] font-semibold text-[#0b1f12] hover:bg-[#4ade80]"
                >
                  {queueLabel ? "Next review puzzle →" : "Done · Update Blind Spot"}
                </button>
                {onApplyInWorkspace && (
                  <button
                    type="button"
                    onClick={() => {
                      onComplete(puzzle);
                      onApplyInWorkspace(puzzle.blindSpotId);
                    }}
                    className="rounded-md border border-[#5b3f8f] bg-[#221a33] px-3.5 py-1.5 text-[11px] font-medium text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white"
                  >
                    Apply in code →
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
