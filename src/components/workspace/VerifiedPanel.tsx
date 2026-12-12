import { useState } from "react";
import type { OwnershipReceipt } from "../../types/own";
import { Icon } from "../icons";

interface VerifiedPanelProps {
  receipt: OwnershipReceipt;
  submitted: boolean;
  onSubmitAssignment: () => void;
  onRetryTransfer?: () => void;
}

export function VerifiedPanel({
  receipt,
  submitted,
  onSubmitAssignment,
  onRetryTransfer,
}: VerifiedPanelProps) {
  const [copied, setCopied] = useState(false);

  const outcomes = receipt.outcomes ?? {
    implementationVerified: true,
    understandingDemonstrated: true,
    transferDemonstrated: "pending" as const,
  };

  const transferLabel =
    outcomes.transferDemonstrated === "independent"
      ? "Demonstrated (Independent)"
      : outcomes.transferDemonstrated === "assisted"
        ? "Demonstrated (Assisted)"
        : "Pending (Needs practice)";

  const copyReceipt = async () => {
    const md = [
      `# OWN Instructor Ownership Receipt`,
      `- **Course:** ${receipt.course}`,
      `- **Assignment:** ${receipt.assignmentTitle}`,
      `- **Verified At:** ${receipt.verifiedAt}`,
      `- **1. Implementation Verified:** ${outcomes.implementationVerified ? "Yes" : "No"}`,
      `- **2. Understanding Demonstrated:** ${outcomes.understandingDemonstrated ? "Yes" : "Needs review"} (Dissection ${receipt.dissectScore})`,
      `- **3. Transfer Demonstrated:** ${transferLabel}`,
      `- **Max Progressive Guide Level Used:** Level ${receipt.maxGuideLevelUsed ?? 0}/3`,
      `- **Remediated Gaps:** ${receipt.remediatedGaps.length > 0 ? receipt.remediatedGaps.join(", ") : "None"}`,
      `- **AI Tokens Used:** ${receipt.tokensUsed}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-5">
      <div className="flex flex-col items-center pt-2 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#2e7843] bg-[#173522] text-[#58d17b]">
          <Icon name="check" size={24} />
        </span>
        <p className="mt-3 text-[11px] font-semibold tracking-[.14em] text-[#4eaf69]">
          VERIFICATION SUMMARY
        </p>
        <h3 className="mt-1.5 text-lg font-semibold text-white">
          {outcomes.transferDemonstrated === "pending"
            ? "Implementation & understanding verified."
            : "Full competency demonstrated."}
        </h3>
        <p className="mt-1 text-[12px] leading-5 text-[#888]">
          {outcomes.transferDemonstrated === "pending"
            ? "Your code and explanation are verified. Transfer is marked pending so you can practice applying it to a new problem."
            : "You implemented, explained, and transferred the concept to an unfamiliar problem."}
        </p>

        {/* 3 Separate Verification Indicators */}
        <div className="mt-4 w-full space-y-2 text-left">
          <div className="flex items-center justify-between rounded-lg border border-[#25432d] bg-[#142018] px-3.5 py-2.5 text-[12px]">
            <span className="font-medium text-[#ddd]">1. Implementation Verified</span>
            <span className="font-mono text-[11px] font-semibold text-[#5ed47d]">
              {outcomes.implementationVerified ? "✓ Passed" : "Pending"}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#25432d] bg-[#142018] px-3.5 py-2.5 text-[12px]">
            <span className="font-medium text-[#ddd]">2. Understanding Demonstrated</span>
            <span className="font-mono text-[11px] font-semibold text-[#5ed47d]">
              ✓ {receipt.dissectScore}
            </span>
          </div>
          <div
            className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-[12px] ${
              outcomes.transferDemonstrated === "pending"
                ? "border-[#51401f] bg-[#221c13]"
                : "border-[#25432d] bg-[#142018]"
            }`}
          >
            <span className="font-medium text-[#ddd]">3. Transfer Demonstrated</span>
            <span
              className={`font-mono text-[11px] font-semibold ${
                outcomes.transferDemonstrated === "pending"
                  ? "text-[#e5a83c]"
                  : "text-[#5ed47d]"
              }`}
            >
              {outcomes.transferDemonstrated === "independent"
                ? "✓ Independent"
                : outcomes.transferDemonstrated === "assisted"
                  ? "✓ Assisted"
                  : "Pending"}
            </span>
          </div>
        </div>

        {outcomes.transferDemonstrated === "pending" && onRetryTransfer && (
          <button
            type="button"
            onClick={onRetryTransfer}
            className="mt-3 w-full rounded-lg border border-[#5b3f8f] bg-[#221a33] py-2 text-[12px] font-semibold text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white"
          >
            Retry Transfer Challenge
          </button>
        )}

        {/* Exportable Instructor Ownership Receipt */}
        <div className="mt-4 w-full rounded-xl border border-[#2c2c2c] bg-[#181818] p-4 text-left">
          <div className="flex items-center justify-between border-b border-[#272727] pb-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#888]">
              INSTRUCTOR OWNERSHIP RECEIPT
            </span>
            <button
              type="button"
              onClick={copyReceipt}
              className="flex items-center gap-1 rounded border border-[#333] bg-[#212121] px-2 py-0.5 text-[10px] text-[#bbb] hover:text-white"
            >
              <Icon name={copied ? "check" : "copy"} size={11} />
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="mt-3 space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#777]">Guide independence</span>
              <span className="font-mono text-white">
                Max Level {receipt.maxGuideLevelUsed ?? 0}/3
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#777]">Gaps remediated</span>
              <span className="font-mono text-[#e5a83c]">{receipt.remediatedGaps.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#777]">LLM tokens used</span>
              <span className="font-mono text-[#aaa]">{receipt.tokensUsed}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 border-t border-[#292929] pt-4">
        <button
          type="button"
          onClick={onSubmitAssignment}
          className={`flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-[12px] font-semibold transition ${
            submitted
              ? "border border-[#2e7843] bg-[#173522] text-[#66d182]"
              : "bg-[#8b5cf6] text-white hover:bg-[#7c3aed]"
          }`}
        >
          <Icon name="check" size={14} />
          {submitted ? "Submitted & scheduled for Spaced Retrieval" : "Submit verified assignment"}
        </button>
      </div>
    </div>
  );
}
