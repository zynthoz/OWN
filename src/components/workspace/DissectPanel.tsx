import { useState } from "react";
import type { DissectAnswerRecord, DissectChallenge, DissectSession } from "../../types/own";
import { Icon } from "../icons";

interface DissectPanelProps {
  session: DissectSession;
  currentIndex: number;
  selectedLine: number | null;
  answers: DissectAnswerRecord[];
  onSubmitAnswer: (challenge: DissectChallenge, isCorrect: boolean) => void;
  onFocusLine: (line: number) => void;
  onFinishDissect: () => void;
}

export function DissectPanel({
  session,
  currentIndex,
  selectedLine,
  answers,
  onSubmitAnswer,
  onFocusLine,
  onFinishDissect,
}: DissectPanelProps) {
  const [selectedChoice, setSelectedChoice] = useState<string>("");
  const [lastResult, setLastResult] = useState<{ correct: boolean; explanation: string } | null>(
    null,
  );

  const challenge = session.challenges[currentIndex];
  const retainedCount = answers.filter((a) => a.correct).length;
  const gapCount = answers.filter((a) => !a.correct).length;
  const isAllDone = answers.length >= session.challenges.length;

  const canSubmit =
    !lastResult &&
    challenge &&
    (challenge.kind === "pinpoint" ? selectedLine !== null : selectedChoice !== "");

  const handleCheck = () => {
    if (!challenge || lastResult) return;
    let correct = false;
    if (challenge.kind === "play-computer") {
      correct = selectedChoice === challenge.correctChoice;
    } else if (challenge.kind === "pinpoint") {
      correct = selectedLine !== null && challenge.validLines.includes(selectedLine);
    } else if (challenge.kind === "mutation") {
      correct = selectedChoice === challenge.correctChoiceId;
    }
    setLastResult({ correct, explanation: challenge.explanation });
  };

  const handleContinue = () => {
    if (!challenge || !lastResult) return;
    const wasCorrect = lastResult.correct;
    setLastResult(null);
    setSelectedChoice("");
    onSubmitAnswer(challenge, wasCorrect);
  };

  if (isAllDone || !challenge) {
    return (
      <div className="flex h-full flex-col justify-between p-4">
        <div>
          <span className="rounded-full border border-[#3a3a3a] bg-[#1e1e1e] px-2.5 py-1 text-[9px] text-[#ccc]">
            Dissection complete
          </span>
          <h3 className="mt-3 text-sm font-semibold text-white">
            {gapCount === 0
              ? "All concepts retained!"
              : `${gapCount} concept${gapCount > 1 ? "s" : ""} need locking in`}
          </h3>
          <p className="mt-1.5 text-[10px] leading-4 text-[#888]">
            {gapCount === 0
              ? "You traced state, pinpointed the exact lines, and predicted mutations on your own code."
              : "OWN logged the gaps to your Blind Spots and prepared a guided walkthrough so you can lock them in."}
          </p>
        </div>
        <button
          type="button"
          onClick={onFinishDissect}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-[#8b5cf6] py-2.5 text-[10px] font-semibold text-white hover:bg-[#7c3aed]"
        >
          {gapCount === 0 ? "Unlock Ownership Verified" : "Start Guided Remediation"}{" "}
          <Icon name="arrow" size={13} />
        </button>
      </div>
    );
  }

  const modeLabel =
    challenge.kind === "play-computer"
      ? "PLAY COMPUTER · TRACE STATE"
      : challenge.kind === "pinpoint"
        ? "PINPOINT · CLICK THE LINE"
        : "WHAT IF? · MUTATION CHECK";

  return (
    <div className="flex h-full flex-col">
      {/* Retention meter */}
      <div className="border-b border-[#292929] p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[10px] font-semibold text-white">Retention meter</span>
          <span className="font-mono text-[9px] text-[#777]">
            {answers.length} OF {session.challenges.length} CHECKED
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border border-[#285437] bg-[#17271c] px-2 py-1 text-[9px] text-[#61ca7d]">
            {retainedCount} Retained
          </span>
          <span className="rounded-full border border-[#5b4521] bg-[#292015] px-2 py-1 text-[9px] text-[#e5a83c]">
            {gapCount} Needs locking in
          </span>
          <span className="ml-auto font-mono text-[8px] text-[#555]">
            {session.source === "llm" ? `AI · ${session.tokensUsed} tok` : "0-tok local"}
          </span>
        </div>
      </div>

      {/* Active Challenge */}
      <div className="flex-1 overflow-y-auto p-4">
        <p className="text-[9px] font-semibold tracking-[.14em] text-[#666]">
          CHECK {currentIndex + 1} OF {session.challenges.length} · {modeLabel}
        </p>
        <h3 className="mt-2.5 text-[13px] font-medium leading-5 text-white">{challenge.prompt}</h3>

        {challenge.kind === "play-computer" && (
          <>
            <button
              type="button"
              onClick={() => onFocusLine(challenge.focusLine)}
              className="mt-2 font-mono text-[9px] text-[#c4b5fd] underline underline-offset-2"
            >
              Focus line {challenge.focusLine}
            </button>
            <div className="mt-4 space-y-2">
              {challenge.choices.map((val) => (
                <button
                  type="button"
                  key={val}
                  disabled={!!lastResult}
                  onClick={() => setSelectedChoice(val)}
                  className={`flex w-full items-center justify-between rounded-lg border p-3 text-left font-mono text-[11px] transition ${
                    selectedChoice === val
                      ? "border-[#7c3aed] bg-[#241b36] text-white"
                      : "border-[#303030] bg-[#181818] text-[#aaa] hover:border-[#444]"
                  }`}
                >
                  <span>
                    {challenge.variableName} == {val}
                  </span>
                  {selectedChoice === val && <Icon name="check" size={12} />}
                </button>
              ))}
            </div>
          </>
        )}

        {challenge.kind === "pinpoint" && (
          <div className="mt-4 rounded-lg border border-[#303030] bg-[#181818] p-3">
            <p className="text-[9px] font-semibold uppercase tracking-[.12em] text-[#777]">
              SELECTED LINE IN EDITOR
            </p>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-mono text-xs text-white">
                {selectedLine !== null ? `Line ${selectedLine}` : "Click any line on the left →"}
              </span>
              {selectedLine !== null && (
                <span className="rounded bg-[#243142] px-2 py-0.5 font-mono text-[9px] text-[#93c5fd]">
                  ready
                </span>
              )}
            </div>
          </div>
        )}

        {challenge.kind === "mutation" && (
          <>
            <button
              type="button"
              onClick={() => onFocusLine(challenge.targetLine)}
              className="mt-2 font-mono text-[9px] text-[#c4b5fd] underline underline-offset-2"
            >
              Inspect diff on line {challenge.targetLine}
            </button>
            <div className="mt-4 space-y-2">
              {challenge.choices.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  disabled={!!lastResult}
                  onClick={() => setSelectedChoice(c.id)}
                  className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left text-[10px] leading-4 transition ${
                    selectedChoice === c.id
                      ? "border-[#7c3aed] bg-[#241b36] text-white"
                      : "border-[#303030] bg-[#181818] text-[#aaa] hover:border-[#444]"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[9px] uppercase ${
                      selectedChoice === c.id ? "border-[#8b5cf6] bg-[#8b5cf6] text-white" : "border-[#444]"
                    }`}
                  >
                    {c.id}
                  </span>
                  {c.text}
                </button>
              ))}
            </div>
          </>
        )}

        {lastResult && (
          <div
            className={`mt-4 rounded-lg border p-3 text-[10px] leading-4 ${
              lastResult.correct
                ? "border-[#25432d] bg-[#152019] text-[#8fd9a3]"
                : "border-[#5e2a33] bg-[#27171a] text-[#f08c9a]"
            }`}
          >
            <p className="mb-1 font-semibold">
              {lastResult.correct ? "Concept retained" : "Gap identified"}
            </p>
            <p>{lastResult.explanation}</p>
          </div>
        )}
      </div>

      {/* Action footer */}
      <div className="mt-auto border-t border-[#292929] p-4">
        {!lastResult ? (
          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleCheck}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#8b5cf6] py-2.5 text-[10px] font-semibold text-white hover:bg-[#7c3aed] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Check my reasoning <Icon name="arrow" size={13} />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleContinue}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#8b5cf6] py-2.5 text-[10px] font-semibold text-white hover:bg-[#7c3aed]"
          >
            {currentIndex + 1 < session.challenges.length ? "Next check" : "View result"}{" "}
            <Icon name="arrow" size={13} />
          </button>
        )}
        <p className="mt-2 text-center text-[8px] text-[#555]">
          Graded locally on your own code (0 extra tokens).
        </p>
      </div>
    </div>
  );
}
