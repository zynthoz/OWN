import { useState } from "react";
import type { TreeNodeSpec } from "../../types/own";
import { Icon } from "../icons";

interface NodePointerVisualizerProps {
  nodes: Record<string, TreeNodeSpec>;
  rootId: string;
  targetValue: number;
  mode: "insert" | "search";
  compact?: boolean;
  onComplete?: () => void;
  onNextValue?: () => void;
}

export function NodePointerVisualizer({
  nodes,
  rootId,
  targetValue,
  mode,
  compact = false,
  onComplete,
  onNextValue,
}: NodePointerVisualizerProps) {
  const [currentId, setCurrentId] = useState<string>(rootId);
  const [trail, setTrail] = useState<string[]>([rootId]);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [completed, setCompleted] = useState(false);

  const current = nodes[currentId];

  const reset = () => {
    setCurrentId(rootId);
    setTrail([rootId]);
    setFeedback(null);
    setCompleted(false);
  };

  const handleDecision = (dir: "left" | "right" | "match") => {
    if (!current || completed) return;

    if (mode === "search" && dir === "match") {
      if (current.value === targetValue) {
        setCompleted(true);
        setFeedback({ kind: "ok", text: `Found ${targetValue} at this node!` });
        onComplete?.();
      } else {
        setFeedback({
          kind: "err",
          text: `${targetValue} != ${current.value}. Compare and pick left or right.`,
        });
      }
      return;
    }

    const shouldGoLeft = targetValue < current.value;
    const shouldGoRight = targetValue > current.value;

    if (mode === "search" && current.value === targetValue) {
      setFeedback({
        kind: "err",
        text: `Current node already equals ${targetValue}—click "Match here"!`,
      });
      return;
    }

    if ((dir === "left" && !shouldGoLeft) || (dir === "right" && !shouldGoRight)) {
      setFeedback({
        kind: "err",
        text:
          targetValue < current.value
            ? `${targetValue} < ${current.value}, so BST rules go LEFT.`
            : `${targetValue} > ${current.value}, so BST rules go RIGHT.`,
      });
      return;
    }

    const nextId = dir === "left" ? current.left : current.right;

    if (!nextId) {
      if (mode === "insert") {
        setCompleted(true);
        setFeedback({
          kind: "ok",
          text: `Empty ${dir} slot at node ${current.value}! Attach Node(${targetValue}) to current.${dir} before moving on.`,
        });
        onComplete?.();
      } else {
        setCompleted(true);
        setFeedback({
          kind: "ok",
          text: `current.${dir} is None — target ${targetValue} is not in the tree (return False).`,
        });
        onComplete?.();
      }
      return;
    }

    const nextNode = nodes[nextId];
    setCurrentId(nextId);
    setTrail((prev) => [...prev, nextId]);
    setFeedback({
      kind: "ok",
      text: `Moved ${dir} from ${current.value} → ${nextNode.value}. What next?`,
    });
  };

  // Compute simple 3-level visual tree layout
  const root = nodes[rootId];
  const leftChild = root?.left ? nodes[root.left] : undefined;
  const rightChild = root?.right ? nodes[root.right] : undefined;
  const llChild = leftChild?.left ? nodes[leftChild.left] : undefined;
  const lrChild = leftChild?.right ? nodes[leftChild.right] : undefined;
  const rlChild = rightChild?.left ? nodes[rightChild.left] : undefined;
  const rrChild = rightChild?.right ? nodes[rightChild.right] : undefined;

  const renderNodePill = (node?: TreeNodeSpec, placeholder?: string) => {
    if (!node) {
      return (
        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full border border-dashed border-[#343434] px-2 font-mono text-[9px] text-[#555]">
          {placeholder ?? "∅"}
        </span>
      );
    }
    const isCurrent = node.id === currentId;
    const isVisited = trail.includes(node.id);
    return (
      <span
        className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-2 font-mono text-[10px] font-semibold transition ${
          isCurrent
            ? "border-[#8b5cf6] bg-[#261c3a] text-white shadow-[0_0_0_2px_rgba(139,92,246,0.28)]"
            : isVisited
              ? "border-[#2e7843] bg-[#16291c] text-[#66d182]"
              : "border-[#444] bg-[#1b1b1b] text-[#aaa]"
        }`}
      >
        {node.value}
      </span>
    );
  };

  return (
    <div className={`rounded-lg border border-[#2f2f2f] bg-[#161616] ${compact ? "p-3" : "p-4"}`}>
      <div className="flex items-center justify-between text-[9px] text-[#777]">
        <span className="font-semibold uppercase tracking-[.12em]">
          {mode === "insert" ? "TRACE INSERTION" : "TRACE SEARCH"}
        </span>
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#201930] px-2 py-0.5 font-mono text-[10px] text-[#c4b5fd]">
            value = {targetValue}
          </span>
          {onNextValue && (
            <button
              onClick={() => {
                reset();
                onNextValue();
              }}
              title="Try another value"
              className="text-[#777] hover:text-white"
            >
              <Icon name="refresh" size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Tree diagram */}
      <div className="mt-3 flex flex-col items-center gap-2 py-1">
        <div>{renderNodePill(root)}</div>
        <div className="flex w-full max-w-[220px] items-center justify-between px-4">
          <div className="flex flex-col items-center gap-1">
            <span className="text-[8px] text-[#555]">L</span>
            {renderNodePill(leftChild)}
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-[8px] text-[#555]">R</span>
            {renderNodePill(rightChild)}
          </div>
        </div>
        {(llChild || lrChild || rlChild || rrChild || completed) && (
          <div className="grid w-full max-w-[250px] grid-cols-4 place-items-center gap-1 pt-0.5">
            {renderNodePill(
              llChild,
              completed && currentId === leftChild?.id && targetValue < (leftChild?.value ?? 0)
                ? `+${targetValue}`
                : "∅",
            )}
            {renderNodePill(
              lrChild,
              completed && currentId === leftChild?.id && targetValue > (leftChild?.value ?? 0)
                ? `+${targetValue}`
                : "∅",
            )}
            {renderNodePill(
              rlChild,
              completed && currentId === rightChild?.id && targetValue < (rightChild?.value ?? 0)
                ? `+${targetValue}`
                : "∅",
            )}
            {renderNodePill(
              rrChild,
              completed && currentId === rightChild?.id && targetValue > (rightChild?.value ?? 0)
                ? `+${targetValue}`
                : "∅",
            )}
          </div>
        )}
      </div>

      {/* Interactive controls */}
      {!completed ? (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={() => handleDecision("left")}
            className="rounded-md border border-[#3a3a3a] bg-[#202020] px-3 py-1.5 font-mono text-[10px] text-[#e0e0e0] transition hover:border-[#8b5cf6] hover:text-white"
          >
            ← Go left {!current?.left && mode === "insert" ? "(attach)" : ""}
          </button>
          {mode === "search" && (
            <button
              onClick={() => handleDecision("match")}
              className="rounded-md border border-[#2d5b3b] bg-[#16291c] px-3 py-1.5 font-mono text-[10px] text-[#66d182] transition hover:bg-[#1d3825]"
            >
              Match ({current?.value})
            </button>
          )}
          <button
            onClick={() => handleDecision("right")}
            className="rounded-md border border-[#3a3a3a] bg-[#202020] px-3 py-1.5 font-mono text-[10px] text-[#e0e0e0] transition hover:border-[#8b5cf6] hover:text-white"
          >
            Go right {!current?.right && mode === "insert" ? "(attach)" : ""} →
          </button>
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] font-medium text-[#5ed47d]">
            <Icon name="check" size={12} /> Trace complete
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
