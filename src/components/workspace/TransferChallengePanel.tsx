import { useState } from "react";
import type { TransferChallenge } from "../../types/own";
import { Icon } from "../icons";

interface TransferTestResult {
  id: string;
  label: string;
  passed: boolean;
  error?: string;
}

interface TransferChallengePanelProps {
  challenge: TransferChallenge;
  running: boolean;
  results: TransferTestResult[] | null;
  syntaxError?: string;
  attempts: number;
  usedRemediation: boolean;
  onRunTransfer: () => void;
  onUnlockRemediation: () => void;
  onComplete: (outcome: "independent" | "assisted" | "pending") => void;
}

export function TransferChallengePanel({
  challenge,
  running,
  results,
  syntaxError,
  attempts,
  usedRemediation,
  onRunTransfer,
  onUnlockRemediation,
  onComplete,
}: TransferChallengePanelProps) {
  const [showPattern, setShowPattern] = useState(false);

  const allPassed = Boolean(results && results.length > 0 && results.every((r) => r.passed) && !syntaxError);
  const failedAtLeastOnce = attempts > 0 && !allPassed;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-[#292929] p-4">
        <div className="flex items-center justify-between">
          <span className="rounded-full border border-[#5b3f8f] bg-[#221a33] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#d8b4fe]">
            CHECK 4 OF 4 · TRANSFER CHALLENGE
          </span>
          <span className="font-mono text-[10px] text-[#888]">
            {attempts === 0 ? "Independent attempt" : `Attempt ${attempts}`}
          </span>
        </div>
        <h3 className="mt-2.5 text-base font-semibold text-white">{challenge.title}</h3>
        <p className="mt-1.5 text-[13px] leading-5 text-[#c0c0c0]">{challenge.prompt}</p>
        <p className="mt-2 text-[11px] text-[#888]">
          Your main assignment code is safely saved. Edit{" "}
          <code className="text-[#c4b5fd]">{challenge.filename}</code> on the right and run tests.
        </p>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {/* Test results */}
        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-[#777]">
            TRANSFER CHECKS
          </p>
          {syntaxError && (
            <div className="rounded-lg border border-[#5b3f8f] bg-[#221a33] p-3 text-[12px] text-[#e9d5ff]">
              {syntaxError}
            </div>
          )}
          {(
            results ??
            challenge.tests.map(
              (t): TransferTestResult => ({ id: t.id, label: t.label, passed: false }),
            )
          ).map(
            (t) => {
              const ran = results !== null;
              return (
                <div
                  key={t.id}
                  className={`rounded-lg border px-3 py-2 text-[12px] ${
                    !ran
                      ? "border-[#2a2a2a] bg-[#171717] text-[#bbb]"
                      : t.passed
                        ? "border-[#25432d] bg-[#142018] text-[#8fd9a3]"
                        : "border-[#523a80] bg-[#201930] text-[#e2d4ff]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px]">
                      {!ran ? "·" : t.passed ? "✓" : "✕"}
                    </span>
                    <span>{t.label}</span>
                  </div>
                  {ran && !t.passed && t.error && (
                    <p className="mt-1 pl-4 font-mono text-[11px] text-[#c4b5fd]">{t.error}</p>
                  )}
                </div>
              );
            },
          )}
        </div>

        {/* Targeted remediation ONLY after an initial failed independent attempt */}
        {failedAtLeastOnce && !usedRemediation && (
          <div className="rounded-xl border border-[#4c3575] bg-[#1b1529] p-3.5">
            <p className="text-[12px] font-medium text-[#e2d4ff]">
              Transfer takes practice — want a targeted conceptual prep before retrying?
            </p>
            <button
              type="button"
              onClick={onUnlockRemediation}
              className="mt-2.5 w-full rounded-lg border border-[#6d46b8] bg-[#261c3d] py-2 text-[12px] font-semibold text-white hover:bg-[#31234f]"
            >
              Unlock targeted transfer prep
            </button>
          </div>
        )}

        {usedRemediation && !allPassed && (
          <div className="rounded-xl border border-[#4c3575] bg-[#1a1426] p-3.5 text-[12px] leading-5 text-[#d4c7f0]">
            <p className="font-mono text-[10px] font-semibold uppercase text-[#a78bfa]">
              TRANSFER PREPARATION
            </p>
            <p className="mt-1.5">{challenge.remediationNote}</p>
            <button
              type="button"
              onClick={() => setShowPattern((v) => !v)}
              className="mt-2 font-mono text-[11px] text-[#c4b5fd] underline underline-offset-2 hover:text-white"
            >
              {showPattern ? "Hide pattern" : "Show fill-in-the-blank pattern"}
            </button>
            {showPattern && (
              <pre className="mt-2 overflow-x-auto rounded-lg border border-[#362854] bg-[#110d1a] p-2.5 font-mono text-[12px] text-[#e9d5ff]">
                {challenge.remediationPattern}
              </pre>
            )}
          </div>
        )}

        {allPassed && (
          <div className="rounded-xl border border-[#25432d] bg-[#132017] p-4">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#5ed47d]">
              <Icon name="check" size={14} />
              {usedRemediation
                ? "Transfer demonstrated (assisted)"
                : "Transfer demonstrated independently!"}
            </div>
            <p className="mt-1.5 text-[12px] leading-5 text-[#a7cfb1]">
              You applied the underlying concept to an unfamiliar problem without copying from your
              previous solution.
            </p>
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div className="mt-auto space-y-2 border-t border-[#292929] p-4">
        {allPassed ? (
          <button
            type="button"
            onClick={() => onComplete(usedRemediation ? "assisted" : "independent")}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#22c55e] py-2.5 text-[13px] font-semibold text-[#0b1f12] hover:bg-[#4ade80]"
          >
            Continue to Verification Receipt <Icon name="arrow" size={14} />
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={running}
              onClick={onRunTransfer}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8b5cf6] py-2.5 text-[13px] font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-50"
            >
              <Icon name="play" size={13} />
              {running ? "Running Python 3.12..." : "Run transfer tests"}
            </button>
            {failedAtLeastOnce && (
              <button
                type="button"
                onClick={() => onComplete("pending")}
                className="w-full rounded-lg border border-[#333] bg-[#191919] py-2 text-[11px] text-[#aaa] hover:border-[#555] hover:text-white"
              >
                Save progress & continue (Transfer pending — retry later)
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
