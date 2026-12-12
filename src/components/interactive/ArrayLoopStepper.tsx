import { useState } from "react";
import { Icon } from "../icons";

interface BinarySearchStepperProps {
  mode: "binary-search";
  array: number[];
  target: number;
  compact?: boolean;
  onComplete?: () => void;
  onNextValue?: () => void;
}

interface BoundConfigProps {
  mode: "bound-check";
  array: number[];
  target: number;
  correctOperator: "<" | "<=";
  correctInitHigh: "len(arr)" | "len(arr) - 1";
  onComplete?: () => void;
}

export type ArrayLoopStepperProps = BinarySearchStepperProps | BoundConfigProps;

export function ArrayLoopStepper(props: ArrayLoopStepperProps) {
  if (props.mode === "bound-check") {
    return <BoundConfigStepper {...props} />;
  }
  return <BinarySearchHalving {...props} />;
}

function BinarySearchHalving({
  array,
  target,
  compact = false,
  onComplete,
  onNextValue,
}: BinarySearchStepperProps) {
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(array.length - 1);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [done, setDone] = useState(false);

  const mid = Math.floor((low + high) / 2);
  const midVal = array[mid];

  const reset = () => {
    setLow(0);
    setHigh(array.length - 1);
    setFeedback(null);
    setDone(false);
  };

  const pick = (choice: "left" | "found" | "right") => {
    if (done) return;
    if (choice === "found") {
      if (midVal === target) {
        setDone(true);
        setFeedback({ kind: "ok", text: `Found ${target} at index ${mid}!` });
        onComplete?.();
      } else {
        setFeedback({
          kind: "err",
          text: `nums[${mid}] is ${midVal}, not ${target}. Shrink the active half.`,
        });
      }
      return;
    }

    if (choice === "right") {
      if (midVal < target) {
        const nextLow = mid + 1;
        setLow(nextLow);
        setFeedback({
          kind: "ok",
          text: `${midVal} < ${target} → set low = mid + 1 (${nextLow}).`,
        });
      } else {
        setFeedback({
          kind: "err",
          text: `${target} is not greater than ${midVal}. Look left or match mid.`,
        });
      }
      return;
    }

    if (choice === "left") {
      if (midVal > target) {
        const nextHigh = mid - 1;
        setHigh(nextHigh);
        setFeedback({
          kind: "ok",
          text: `${midVal} > ${target} → set high = mid - 1 (${nextHigh}).`,
        });
      } else {
        setFeedback({
          kind: "err",
          text: `${target} is not smaller than ${midVal}. Look right or match mid.`,
        });
      }
    }
  };

  return (
    <div className={`rounded-lg border border-[#2f2f2f] bg-[#161616] ${compact ? "p-3" : "p-4"}`}>
      <div className="flex items-center justify-between text-[9px] text-[#777]">
        <span className="font-semibold uppercase tracking-[.12em]">STEP BINARY SEARCH</span>
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#201930] px-2 py-0.5 font-mono text-[10px] text-[#c4b5fd]">
            target = {target}
          </span>
          {onNextValue && (
            <button
              onClick={() => {
                reset();
                onNextValue();
              }}
              title="Try another target"
              className="text-[#777] hover:text-white"
            >
              <Icon name="refresh" size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Array cells */}
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {array.map((val, idx) => {
          const inRange = idx >= low && idx <= high;
          const isMid = idx === mid && inRange;
          return (
            <div key={idx} className="flex flex-col items-center gap-1">
              <span className="font-mono text-[8px] text-[#666]">{idx}</span>
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-md border font-mono text-[11px] font-semibold transition ${
                  isMid
                    ? "border-[#8b5cf6] bg-[#251c38] text-white"
                    : inRange
                      ? "border-[#3c3c3c] bg-[#1e1e1e] text-[#ddd]"
                      : "border-[#232323] bg-[#121212] text-[#444] opacity-45"
                }`}
              >
                {val}
              </div>
              <span className="h-3 font-mono text-[8px] text-[#e5a83c]">
                {idx === low && idx === high
                  ? "L=H"
                  : idx === low
                    ? "L"
                    : idx === high
                      ? "H"
                      : isMid
                        ? "M"
                        : ""}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-1 text-center font-mono text-[9px] text-[#777]">
        low={low} · mid={mid} (nums[mid]={midVal}) · high={high}
      </div>

      {!done ? (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => pick("left")}
            className="rounded-md border border-[#3a3a3a] bg-[#202020] px-2.5 py-1.5 font-mono text-[10px] text-[#ddd] hover:border-[#8b5cf6]"
          >
            high = mid - 1
          </button>
          <button
            onClick={() => pick("found")}
            className="rounded-md border border-[#2d5b3b] bg-[#16291c] px-2.5 py-1.5 font-mono text-[10px] text-[#66d182] hover:bg-[#1e3726]"
          >
            Match ({midVal})
          </button>
          <button
            onClick={() => pick("right")}
            className="rounded-md border border-[#3a3a3a] bg-[#202020] px-2.5 py-1.5 font-mono text-[10px] text-[#ddd] hover:border-[#8b5cf6]"
          >
            low = mid + 1
          </button>
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] font-medium text-[#5ed47d]">
            <Icon name="check" size={12} /> Interval mastered
          </span>
          <button
            onClick={reset}
            className="font-mono text-[9px] text-[#888] underline underline-offset-2 hover:text-white"
          >
            Replay
          </button>
        </div>
      )}

      {feedback && (
        <p
          className={`mt-2.5 rounded-md border px-2.5 py-2 text-[10px] leading-4 ${
            feedback.kind === "ok"
              ? "border-[#25432d] bg-[#152019] text-[#8fd9a3]"
              : "border-[#5e2a33] bg-[#27171a] text-[#f08c9a]"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}

function BoundConfigStepper({
  array,
  target,
  correctOperator,
  correctInitHigh,
  onComplete,
}: BoundConfigProps) {
  const [initHigh, setInitHigh] = useState<"len(arr)" | "len(arr) - 1">("len(arr)");
  const [op, setOp] = useState<"<" | "<=">("<");
  const [checked, setChecked] = useState(false);

  const isCorrect = initHigh === correctInitHigh && op === correctOperator;

  const check = () => {
    setChecked(true);
    if (isCorrect) {
      onComplete?.();
    }
  };

  return (
    <div className="rounded-lg border border-[#2f2f2f] bg-[#161616] p-4">
      <div className="mb-3 flex flex-wrap justify-center gap-1.5">
        {array.map((v, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <span className="font-mono text-[8px] text-[#666]">idx {i}</span>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-md border font-mono text-xs font-semibold ${
                v === target
                  ? "border-[#8b5cf6] bg-[#241b36] text-white"
                  : "border-[#333] bg-[#1d1d1d] text-[#ccc]"
              }`}
            >
              {v}
            </span>
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-md border border-[#292929] bg-[#111] p-3 font-mono text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[#888]">high =</span>
          {(["len(arr) - 1", "len(arr)"] as const).map((opt) => (
            <button
              key={opt}
              onClick={() => {
                setInitHigh(opt);
                setChecked(false);
              }}
              className={`rounded border px-2.5 py-1 text-[10px] transition ${
                initHigh === opt
                  ? "border-[#8b5cf6] bg-[#251c38] text-white"
                  : "border-[#333] bg-[#191919] text-[#888] hover:text-white"
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[#d784ff]">while</span>
          <span className="text-[#ddd]">low</span>
          {(["<=", "<"] as const).map((opt) => (
            <button
              key={opt}
              onClick={() => {
                setOp(opt);
                setChecked(false);
              }}
              className={`rounded border px-2.5 py-1 text-[10px] transition ${
                op === opt
                  ? "border-[#8b5cf6] bg-[#251c38] text-white"
                  : "border-[#333] bg-[#191919] text-[#888] hover:text-white"
              }`}
            >
              {opt}
            </button>
          ))}
          <span className="text-[#ddd]">high:</span>
        </div>
      </div>

      <button
        onClick={check}
        className="mt-3 w-full rounded-md bg-[#8b5cf6] py-2 text-[10px] font-semibold text-white hover:bg-[#7c3aed]"
      >
        Test this loop bound
      </button>

      {checked && (
        <p
          className={`mt-2.5 rounded-md border px-3 py-2 text-[10px] leading-4 ${
            isCorrect
              ? "border-[#25432d] bg-[#152019] text-[#8fd9a3]"
              : "border-[#5e2a33] bg-[#27171a] text-[#f08c9a]"
          }`}
        >
          {isCorrect
            ? `Spot on! With high = len(arr) - 1 (${array.length - 1}) and while low <= high, index ${array.length - 1} (${target}) is always checked safely.`
            : initHigh === "len(arr)" && op === "<="
              ? "Danger: high starts at len(arr), so low <= high can index out of bounds (IndexError)!"
              : "With high = len(arr) - 1 and low < high, the loop exits when low == high and skips the last element!"}
        </p>
      )}
    </div>
  );
}
