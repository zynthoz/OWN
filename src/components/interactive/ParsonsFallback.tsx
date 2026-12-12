import { useMemo, useState } from "react";
import type { StepParsonsConfig } from "../../types/own";
import { Icon } from "../icons";

interface ParsonsFallbackProps {
  config: StepParsonsConfig;
  onSolved?: () => void;
}

export function ParsonsFallback({ config, onSolved }: ParsonsFallbackProps) {
  // Deterministic shuffled bank so order isn't trivial
  const bank = useMemo(() => {
    const copy = [...config.lines];
    copy.sort((a, b) => a.text.localeCompare(b.text));
    return copy;
  }, [config.lines]);

  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "ok" | "err">("idle");

  const toggleLine = (id: string) => {
    setStatus("idle");
    setPickedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const checkOrder = () => {
    const exact =
      pickedIds.length === config.correctOrder.length &&
      pickedIds.every((id, idx) => id === config.correctOrder[idx]);
    if (exact) {
      setStatus("ok");
      onSolved?.();
    } else {
      setStatus("err");
    }
  };

  const lineById = Object.fromEntries(config.lines.map((l) => [l.id, l]));

  return (
    <div className="rounded-xl border border-[#4a3a1e] bg-[#1d1810] p-3.5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[9px] font-semibold uppercase tracking-[.12em] text-[#e5a83c]">
          PARSONS SCAFFOLD · REORDER LINES (0 TOKENS)
        </span>
        {pickedIds.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setPickedIds([]);
              setStatus("idle");
            }}
            className="text-[9px] text-[#888] hover:text-white"
          >
            Clear
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[10px] leading-4 text-[#ccc]">{config.prompt}</p>
      <p className="mt-0.5 text-[9px] text-[#888]">
        Tap lines in order (watch out for 1 distractor line). Then type the logic in your editor.
      </p>

      {/* Assembled order */}
      <div className="mt-3 min-h-[56px] rounded-lg border border-dashed border-[#3d3321] bg-[#12100c] p-2">
        {pickedIds.length === 0 ? (
          <p className="py-3 text-center text-[9px] text-[#666]">
            Tap lines below to build the sequence...
          </p>
        ) : (
          <div className="space-y-1">
            {pickedIds.map((id, i) => {
              const line = lineById[id];
              return (
                <button
                  type="button"
                  key={id}
                  onClick={() => toggleLine(id)}
                  className="flex w-full items-center gap-2 rounded border border-[#3a3122] bg-[#1f1a12] px-2 py-1 text-left font-mono text-[10px] text-[#f0e6d2] hover:border-[#8b5cf6]"
                >
                  <span className="text-[8px] text-[#777]">{i + 1}.</span>
                  <span style={{ paddingLeft: `${line.indent * 12}px` }}>{line.text}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Available bank */}
      <div className="mt-2.5 space-y-1">
        {bank
          .filter((l) => !pickedIds.includes(l.id))
          .map((l) => (
            <button
              type="button"
              key={l.id}
              onClick={() => toggleLine(l.id)}
              className="block w-full rounded border border-[#2f2f2f] bg-[#181818] px-2.5 py-1.5 text-left font-mono text-[10px] text-[#bbb] transition hover:border-[#e5a83c] hover:text-white"
            >
              {l.text}
            </button>
          ))}
      </div>

      <button
        type="button"
        disabled={pickedIds.length === 0}
        onClick={checkOrder}
        className="mt-3 w-full rounded-md bg-[#e5a83c] py-1.5 text-[10px] font-semibold text-[#1a1306] hover:bg-[#f1bd58] disabled:opacity-40"
      >
        Check line order
      </button>

      {status === "ok" && (
        <p className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-[#5ed47d]">
          <Icon name="check" size={12} /> Exact right order! Now translate this into your editor and
          click Run.
        </p>
      )}
      {status === "err" && (
        <p className="mt-2 text-[10px] text-[#f08c9a]">
          Not quite — check if you included a distractor line or swapped two steps.
        </p>
      )}
    </div>
  );
}
