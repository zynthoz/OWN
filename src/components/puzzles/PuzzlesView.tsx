import { useState } from "react";
import type { BlindSpotRecord, PuzzleDefinition } from "../../types/own";
import { Icon } from "../icons";
import { PuzzlePlayerModal } from "./PuzzlePlayerModal";

interface PuzzlesViewProps {
  puzzles: PuzzleDefinition[];
  blindSpots: BlindSpotRecord[];
  completedPuzzleIds: string[];
  activeQueue: string[];
  onStartPuzzle: (id: string) => void;
  onClosePlayer: () => void;
  onCompletePuzzle: (puzzle: PuzzleDefinition) => void;
  onApplyInWorkspace?: (blindSpotId: string) => void;
}

export function PuzzlesView({
  puzzles,
  blindSpots,
  completedPuzzleIds,
  activeQueue,
  onStartPuzzle,
  onClosePlayer,
  onCompletePuzzle,
  onApplyInWorkspace,
}: PuzzlesViewProps) {
  const [filter, setFilter] = useState<"recommended" | "all" | "quick">("recommended");

  const needyBlindSpotIds = new Set(
    blindSpots.filter((b) => b.trend !== "Improving").map((b) => b.id),
  );

  const filtered = puzzles.filter((p) => {
    if (filter === "quick") return p.durationMin <= 2;
    if (filter === "recommended") {
      return needyBlindSpotIds.size === 0 || needyBlindSpotIds.has(p.blindSpotId);
    }
    return true;
  });

  const activePuzzleId = activeQueue[0] ?? null;
  const activePuzzle = activePuzzleId ? puzzles.find((p) => p.id === activePuzzleId) ?? null : null;

  return (
    <div className="min-w-0 flex-1 overflow-y-auto bg-[#101010]">
      <div className="border-b border-[#292929] px-8 py-6">
        <p className="mb-2 text-[9px] font-semibold uppercase tracking-[.18em] text-[#a78bfa]">
          Passive drills
        </p>
        <h1 className="text-2xl font-semibold tracking-[-.03em] text-white">Skill puzzles</h1>
        <p className="mt-1.5 text-xs text-[#777]">
          Optional, zero-typing 60–120s micro-games targeted to concepts you’re still locking in.
        </p>
      </div>

      <div className="mx-auto max-w-6xl p-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex gap-2">
            {(
              [
                ["recommended", "Recommended"],
                ["all", "All concepts"],
                ["quick", "2 min & under"],
              ] as const
            ).map(([id, label]) => (
              <button
                type="button"
                key={id}
                onClick={() => setFilter(id)}
                className={`rounded-full border px-3 py-1.5 text-[9px] transition ${
                  filter === id
                    ? "border-[#5b3f8f] bg-[#211a30] text-[#c4b5fd]"
                    : "border-[#333] text-[#777] hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-[9px] text-[#5f5f5f]">
            No streaks. No penalties. Practice when it helps.
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {filtered.map((p, i) => {
            const done = completedPuzzleIds.includes(p.id);
            return (
              <button
                type="button"
                onClick={() => onStartPuzzle(p.id)}
                key={p.id}
                className={`flex min-h-44 flex-col rounded-xl border p-5 text-left transition ${
                  done
                    ? "border-[#25432d] bg-[#141d17] hover:border-[#396b47]"
                    : "border-[#2b2b2b] bg-[#171717] hover:-translate-y-0.5 hover:border-[#555]"
                }`}
              >
                <div className="flex w-full items-start justify-between">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      done
                        ? "bg-[#193322] text-[#5ed47d]"
                        : i < 2
                          ? "bg-[#302015] text-[#e5a63a]"
                          : "bg-[#20252d] text-[#7ea9df]"
                    }`}
                  >
                    <Icon name={done ? "check" : i % 2 ? "target" : "puzzle"} size={17} />
                  </span>
                  <span className="font-mono text-[8px] text-[#656565]">
                    {done ? "PRACTICED" : "OPTIONAL"} · {p.durationMin} MIN
                  </span>
                </div>
                <h3 className="mt-5 text-[12px] font-semibold text-white">{p.title}</h3>
                <p className="mt-2 flex-1 text-[10px] leading-4 text-[#777]">{p.desc}</p>
                <div className="mt-4 flex w-full items-center justify-between border-t border-[#292929] pt-3">
                  <span className="text-[8px] text-[#d7a94b]">Targets your {p.conceptTag} gap</span>
                  <Icon name="arrow" size={13} className="text-[#777]" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {activePuzzle && (
        <PuzzlePlayerModal
          key={activePuzzle.id}
          puzzle={activePuzzle}
          queueLabel={
            activeQueue.length > 1 ? `5-MIN REVIEW (${activeQueue.length} LEFT)` : undefined
          }
          onClose={onClosePlayer}
          onComplete={onCompletePuzzle}
          onApplyInWorkspace={onApplyInWorkspace}
        />
      )}
    </div>
  );
}
