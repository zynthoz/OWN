import { useState } from "react";
import type { Assignment, DissectAnswerRecord, RemediationHint } from "../../types/own";
import { Icon } from "../icons";

interface RemediatePanelProps {
  assignment: Assignment;
  hints: RemediationHint[];
  failedChecks: DissectAnswerRecord[];
  testsAlreadyPassed: boolean;
  reverifyError: string | null;
  verifying: boolean;
  onReverify: () => void;
}

export function RemediatePanel({
  assignment,
  hints,
  failedChecks,
  testsAlreadyPassed,
  reverifyError,
  verifying,
  onReverify,
}: RemediatePanelProps) {
  const [openHint, setOpenHint] = useState<number>(0);

  const primaryGap = failedChecks[0]?.conceptTag ?? "Core logic";
  const displayHints: { tier: string; text: string; pattern?: string }[] =
    testsAlreadyPassed && assignment.remediationTwist.twistHints
      ? assignment.remediationTwist.twistHints
      : hints;

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#292929] p-5">
        <span className="rounded-full border border-[#5b3f8f] bg-[#221a33] px-2.5 py-1 text-[11px] font-medium text-[#d8b4fe]">
          {testsAlreadyPassed ? "Concept gap · Hands-on twist" : "Knowledge gap found"}
        </span>
        <h3 className="mt-3 text-base font-semibold text-white">
          {testsAlreadyPassed ? assignment.remediationTwist.title : primaryGap}
        </h3>
        <p className="mt-1.5 text-[13px] leading-5 text-[#a8a8a8]">
          {testsAlreadyPassed
            ? assignment.remediationTwist.instruction
            : "Your check surfaced a gap in how this block behaves. Walk through the hints below, edit the highlighted lines yourself, and re-verify."}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        <p className="mb-3 text-[11px] font-semibold tracking-[.12em] text-[#777]">
          PROGRESSIVE HINTS
        </p>
        <div className="space-y-2.5">
          {displayHints.map((hint, i) => (
            <div
              key={hint.tier}
              className={`overflow-hidden rounded-xl border ${
                openHint === i
                  ? "border-[#5b3f8f] bg-[#1e182c]"
                  : "border-[#303030] bg-[#181818]"
              }`}
            >
              <button
                type="button"
                onClick={() => setOpenHint(openHint === i ? -1 : i)}
                className="flex w-full items-center justify-between p-3.5 text-left text-[13px] font-medium text-[#e5e5e5]"
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] ${
                      i <= openHint ? "bg-[#8b5cf6] text-white" : "bg-[#292929] text-[#888]"
                    }`}
                  >
                    {i + 1}
                  </span>
                  {hint.tier}
                </span>
                <Icon name="chevron" size={14} className={openHint === i ? "rotate-180" : ""} />
              </button>
              {openHint === i && (
                <div className="border-t border-[#34264f] px-4 pb-4 pt-3 text-[13px] leading-5 text-[#d4c7f0]">
                  <p>{hint.text}</p>
                  {hint.pattern && (
                    <pre className="mt-3 overflow-x-auto rounded-lg border border-[#3d2d5c] bg-[#120e1c] p-3 font-mono text-[12px] leading-5 text-[#e9d5ff]">
                      {hint.pattern}
                    </pre>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-[#2d2d2d] bg-[#171717] p-3.5">
          <p className="text-[12px] font-medium text-[#ccc]">Your turn</p>
          <p className="mt-1 text-[12px] leading-5 text-[#888]">
            {testsAlreadyPassed
              ? "Edit your code in the editor on the right, then click Re-verify fix."
              : "Edit the highlighted lines in the editor. OWN will run Python 3.12 tests to verify your fix."}
          </p>
        </div>

        {reverifyError && (
          <div className="mt-3 rounded-xl border border-[#5b3f8f] bg-[#221a33] p-3.5 text-[12px] leading-5 text-[#e9d5ff]">
            <p className="font-semibold text-[#c4b5fd]">Not quite verified yet</p>
            <p className="mt-1">{reverifyError}</p>
          </div>
        )}
      </div>

      <div className="mt-auto border-t border-[#292929] p-4">
        <button
          type="button"
          disabled={verifying}
          onClick={onReverify}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8b5cf6] py-2.5 text-[13px] font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-50"
        >
          <Icon name="play" size={13} />{" "}
          {verifying ? "Verifying with Python 3.12..." : "Re-verify fix"}
        </button>
      </div>
    </div>
  );
}
