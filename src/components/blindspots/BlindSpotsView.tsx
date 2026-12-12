import { useState } from "react";
import type {
  BlindSpotRecord,
  CalendarEvent,
  LearningProfile,
  OwnershipReceipt,
} from "../../types/own";
import { Icon } from "../icons";

interface BlindSpotsViewProps {
  blindSpots: BlindSpotRecord[];
  receipts: OwnershipReceipt[];
  upcomingEvents: CalendarEvent[];
  learningProfile: LearningProfile;
  onPracticePuzzle: (puzzleId: string) => void;
}

const STATE_BADGE: Record<BlindSpotRecord["state"], { label: string; cls: string }> = {
  suspected: {
    label: "Suspected",
    cls: "border-[#5b4521] bg-[#292015] text-[#e5a83c]",
  },
  confirmed: {
    label: "Confirmed",
    cls: "border-[#6e2a39] bg-[#2d161c] text-[#ff8fa3]",
  },
  improving: {
    label: "Improving",
    cls: "border-[#254d32] bg-[#142419] text-[#61ca7d]",
  },
};

export function BlindSpotsView({
  blindSpots,
  receipts,
  learningProfile,
  onPracticePuzzle,
}: BlindSpotsViewProps) {
  const [inspecting, setInspecting] = useState<BlindSpotRecord | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const accPct = learningProfile.accuracy.totalRuns
    ? Math.round((learningProfile.accuracy.passedSteps / learningProfile.accuracy.totalRuns) * 100)
    : 0;
  const totalSolves =
    learningProfile.independence.independentSolves + learningProfile.independence.assistedSolves;
  const indPct = totalSolves
    ? Math.round((learningProfile.independence.independentSolves / totalSolves) * 100)
    : 100;
  const undPct = learningProfile.understanding.dissectTotal
    ? Math.round(
        (learningProfile.understanding.dissectCorrect /
          learningProfile.understanding.dissectTotal) *
          100,
      )
    : 0;
  const retPct = learningProfile.retention.retrievalTotal
    ? Math.round(
        (learningProfile.retention.retrievalPassed / learningProfile.retention.retrievalTotal) *
          100,
      )
    : 0;
  const trStatus =
    learningProfile.transfer.totalTransfers === 0
      ? "Not yet tested"
      : `${learningProfile.transfer.independentTransfers}/${learningProfile.transfer.totalTransfers} indep.`;

  const dimensions = [
    {
      label: "1. Accuracy",
      value: `${accPct}%`,
      sub: `${learningProfile.accuracy.passedSteps} steps passed`,
      color: "text-[#5ed47d]",
    },
    {
      label: "2. Independence",
      value: `${indPct}%`,
      sub: `${learningProfile.independence.independentSolves} unassisted · ${learningProfile.independence.assistedSolves} assisted`,
      color: "text-[#c4b5fd]",
    },
    {
      label: "3. Understanding",
      value: `${undPct}%`,
      sub: `${learningProfile.understanding.dissectCorrect}/${learningProfile.understanding.dissectTotal} ownership checks`,
      color: "text-[#60a5fa]",
    },
    {
      label: "4. Retention",
      value: `${retPct}%`,
      sub: `${learningProfile.retention.retrievalPassed}/${learningProfile.retention.retrievalTotal} delayed retrievals`,
      color: "text-[#e5a83c]",
    },
    {
      label: "5. Transfer",
      value: trStatus,
      sub: "Unfamiliar problems",
      color: "text-[#f472b6]",
    },
  ];

  const recommendation =
    learningProfile.transfer.totalTransfers === 0 ||
    learningProfile.transfer.independentTransfers === 0
      ? "Focus next on independent Transfer Challenges (Check 4) — try solving without hints first."
      : indPct < 60
        ? "Try starting the next step at Progressive Guide Level 0 to build independent recall."
        : "Strong independence — keep your spaced retrieval intervals active in Study Calendar.";

  return (
    <div className="min-w-0 flex-1 overflow-y-auto bg-[#101010]">
      <div className="border-b border-[#292929] px-8 py-6">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-[#a78bfa]">
          Multidimensional learning profile
        </p>
        <h1 className="text-2xl font-semibold tracking-[-.03em] text-white">
          Competency &amp; blind spots
        </h1>
        <p className="mt-1.5 text-xs text-[#888]">
          Five separate learning dimensions — never collapsed into a single score.
        </p>
      </div>

      <div className="mx-auto max-w-6xl p-8">
        {/* 5 Independent Learning Dimensions */}
        <div className="grid grid-cols-5 gap-3">
          {dimensions.map((d) => (
            <div key={d.label} className="rounded-xl border border-[#2b2b2b] bg-[#171717] p-4">
              <p className="text-[11px] font-medium text-[#888]">{d.label}</p>
              <strong className={`mt-2 block text-xl font-semibold ${d.color}`}>{d.value}</strong>
              <span className="mt-1 block text-[10px] text-[#666]">{d.sub}</span>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-xl border border-[#3a2d5c] bg-[#191426] px-4 py-3 text-[12px] text-[#d8b4fe]">
          <strong className="text-white">Next recommendation: </strong>
          {recommendation}
        </div>

        <div className="mt-8 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Misconception &amp; difficulty tracker
            </h2>
            <p className="mt-1 text-[11px] text-[#777]">
              Distinguishes isolated slips (Suspected) from repeated patterns (Confirmed) and
              difficulty type.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="rounded-md border border-[#333] bg-[#181818] px-3 py-2 text-[11px] text-[#ccc] hover:border-[#555] hover:text-white"
          >
            View ownership receipts ({receipts.length})
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {blindSpots.map((p, i) => {
            const badge = STATE_BADGE[p.state] ?? STATE_BADGE.suspected;
            return (
              <div
                key={p.id}
                className="group grid grid-cols-[40px_1fr_auto] items-center gap-4 rounded-xl border border-[#2b2b2b] bg-[#171717] p-5 transition hover:border-[#3a3a3a]"
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                    p.state === "confirmed"
                      ? "bg-[#321a20] text-[#f06276]"
                      : p.state === "improving"
                        ? "bg-[#172e1f] text-[#5ed47d]"
                        : "bg-[#302515] text-[#eba937]"
                  }`}
                >
                  <Icon name={i === 0 ? "braces" : i === 1 ? "target" : "trend"} size={18} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[13px] font-semibold text-[#eee]">{p.title}</h3>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    <span className="rounded-full border border-[#383838] px-2 py-0.5 text-[9px] capitalize text-[#999]">
                      {p.category}
                    </span>
                    <span className="rounded-full border border-[#2f2f2f] px-2 py-0.5 text-[9px] text-[#777]">
                      {p.tag}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#888]">{p.desc}</p>
                  <button
                    type="button"
                    onClick={() => setInspecting(p)}
                    className="mt-2 text-[10px] text-[#a78bfa] underline decoration-[#4c3575] underline-offset-2 hover:text-white"
                  >
                    View exact code examples ({p.snapshots.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onPracticePuzzle(p.puzzleIds[0])}
                  className="flex items-center gap-2 rounded-md border border-[#3a3a3a] bg-[#202020] px-3.5 py-2 text-[11px] font-medium text-[#ddd] transition group-hover:border-[#8b5cf6] group-hover:text-white"
                >
                  Practice sequence <Icon name="arrow" size={12} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Saved Code Examples Modal */}
      {inspecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#333] bg-[#161616] p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#292929] pb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#a78bfa]">
                  SAVED CODE EXAMPLES · {inspecting.state.toUpperCase()} ({inspecting.category})
                </p>
                <h2 className="mt-1 text-base font-semibold text-white">{inspecting.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="rounded-md p-1 text-[#777] hover:bg-[#242424] hover:text-white"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto">
              {inspecting.snapshots.map((snap, idx) => (
                <div key={idx} className="rounded-xl border border-[#2a2a2a] bg-[#111] p-4">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#ddd]">{snap.assignmentTitle}</span>
                    <span className="font-mono text-[10px] text-[#666]">{snap.timestamp}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#e5a83c]">{snap.note}</p>
                  <pre className="mt-3 overflow-x-auto rounded-lg border border-[#252525] bg-[#0c0c0c] p-3 font-mono text-[12px] leading-5 text-[#ccc]">
                    {snap.snippet.split("\n").map((line, i) => (
                      <div
                        key={i}
                        className={
                          i + 1 === snap.highlightLine
                            ? "bg-[#291e40] px-1 text-[#e2d4ff]"
                            : "px-1"
                        }
                      >
                        <span className="mr-3 select-none text-[#555]">{i + 1}</span>
                        {line}
                      </div>
                    ))}
                  </pre>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const pid = inspecting.puzzleIds[0];
                  setInspecting(null);
                  onPracticePuzzle(pid);
                }}
                className="rounded-md bg-[#8b5cf6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7c3aed]"
              >
                Practice targeted puzzle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Learning History / Receipts Modal */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#333] bg-[#161616] p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#292929] pb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#52ca73]">
                  LEARNING HISTORY
                </p>
                <h2 className="mt-1 text-base font-semibold text-white">
                  Verified Ownership Receipts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="rounded-md p-1 text-[#777] hover:bg-[#242424] hover:text-white"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="mt-4 max-h-[60vh] space-y-3 overflow-y-auto">
              {receipts.length === 0 ? (
                <p className="rounded-xl border border-[#2a2a2a] bg-[#111] p-6 text-center text-xs text-[#777]">
                  No verified submissions yet. Complete the Ownership Gate in the Workspace to earn
                  your first Instructor Ownership Receipt.
                </p>
              ) : (
                receipts.map((r) => (
                  <div key={r.id} className="rounded-xl border border-[#2a2a2a] bg-[#111] p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-white">{r.assignmentTitle}</h3>
                      <span className="font-mono text-[10px] text-[#666]">{r.verifiedAt}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#999]">
                      Implementation: ✓ · Understanding: {r.dissectScore} · Transfer:{" "}
                      <span className="capitalize text-[#c4b5fd]">
                        {r.outcomes?.transferDemonstrated ?? "pending"}
                      </span>{" "}
                      · Max Guide L{r.maxGuideLevelUsed ?? 0}/3
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
