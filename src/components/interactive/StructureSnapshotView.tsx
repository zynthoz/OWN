import type { StructureSnapshot, TreeSnapshotNode } from "../../types/own";

interface StructureSnapshotViewProps {
  snapshot: StructureSnapshot;
  compareWith?: StructureSnapshot;
  compact?: boolean;
  title?: string;
}

function getTreeSlot(
  root: TreeSnapshotNode | null,
  path: ("L" | "R")[],
): number | null {
  let curr = root;
  for (const dir of path) {
    if (!curr) return null;
    curr = dir === "L" ? curr[1] : curr[2];
  }
  return curr ? curr[0] : null;
}

export function StructureSnapshotView({
  snapshot,
  compareWith,
  compact = false,
  title,
}: StructureSnapshotViewProps) {
  if (snapshot.kind === "tree") {
    const expRoot = compareWith?.kind === "tree" ? compareWith.root : undefined;
    const renderSlot = (path: ("L" | "R")[]) => {
      const val = getTreeSlot(snapshot.root, path);
      const expVal = expRoot !== undefined ? getTreeSlot(expRoot, path) : undefined;
      const isMissing = val === null && expVal !== undefined && expVal !== null;
      const isMismatch =
        expVal !== undefined && val !== null && expVal !== val;

      if (val === null) {
        if (isMissing) {
          return (
            <span
              title={`Missing expected node ${expVal}`}
              className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-dashed border-[#8b5cf6]/70 bg-[#281519] px-1.5 font-mono text-[9px] text-[#f07888]"
            >
              ?
            </span>
          );
        }
        return (
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-dashed border-[#2c2c2c] px-1.5 font-mono text-[8px] text-[#444]">
            ∅
          </span>
        );
      }

      return (
        <span
          className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-1.5 font-mono text-[10px] font-semibold ${
            isMismatch
              ? "border-[#8b5cf6] bg-[#36181e] text-[#ff8fa0]"
              : "border-[#3c3c3c] bg-[#1e1e1e] text-[#e5e5e5]"
          }`}
        >
          {val}
        </span>
      );
    };

    const hasDepth2 =
      getTreeSlot(snapshot.root, ["L", "L"]) !== null ||
      getTreeSlot(snapshot.root, ["L", "R"]) !== null ||
      getTreeSlot(snapshot.root, ["R", "L"]) !== null ||
      getTreeSlot(snapshot.root, ["R", "R"]) !== null ||
      (expRoot !== undefined &&
        (getTreeSlot(expRoot, ["L", "L"]) !== null ||
          getTreeSlot(expRoot, ["L", "R"]) !== null ||
          getTreeSlot(expRoot, ["R", "L"]) !== null ||
          getTreeSlot(expRoot, ["R", "R"]) !== null));

    const hasDepth1 =
      hasDepth2 ||
      getTreeSlot(snapshot.root, ["L"]) !== null ||
      getTreeSlot(snapshot.root, ["R"]) !== null ||
      (expRoot !== undefined &&
        (getTreeSlot(expRoot, ["L"]) !== null || getTreeSlot(expRoot, ["R"]) !== null));

    return (
      <div
        className={`rounded-lg border border-[#2c2c2c] bg-[#131313] ${
          compact ? "p-2.5" : "p-3"
        }`}
      >
        {(title || snapshot.label) && (
          <div className="mb-2 flex items-center justify-between text-[9px]">
            {title && (
              <span className="font-semibold uppercase tracking-[.12em] text-[#888]">{title}</span>
            )}
            {snapshot.label && (
              <span className="truncate font-mono text-[#777]">{snapshot.label}</span>
            )}
          </div>
        )}

        <div className="flex flex-col items-center gap-1.5 py-1">
          {snapshot.root === null && expRoot === undefined ? (
            <span className="rounded border border-dashed border-[#333] px-2.5 py-1 font-mono text-[10px] text-[#666]">
              root = None (empty)
            </span>
          ) : (
            <>
              <div>{renderSlot([])}</div>
              {hasDepth1 && (
                <div className="flex w-full max-w-[160px] justify-between px-3">
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-[7px] text-[#555]">L</span>
                    {renderSlot(["L"])}
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-[7px] text-[#555]">R</span>
                    {renderSlot(["R"])}
                  </div>
                </div>
              )}
              {hasDepth2 && (
                <div className="grid w-full max-w-[200px] grid-cols-4 place-items-center gap-1">
                  {renderSlot(["L", "L"])}
                  {renderSlot(["L", "R"])}
                  {renderSlot(["R", "L"])}
                  {renderSlot(["R", "R"])}
                </div>
              )}
            </>
          )}
        </div>

        {snapshot.returned !== undefined && (
          <div className="mt-1.5 border-t border-[#242424] pt-1.5 text-center font-mono text-[9px] text-[#aaa]">
            returned:{" "}
            <span
              className={
                compareWith?.kind === "tree" &&
                compareWith.returned !== undefined &&
                compareWith.returned !== snapshot.returned
                  ? "text-[#f07888]"
                  : "text-[#5ed47d]"
              }
            >
              {snapshot.returned}
            </span>
          </div>
        )}
      </div>
    );
  }

  if (snapshot.kind === "call-stack") {
    const expFrames = compareWith?.kind === "call-stack" ? compareWith.frames : undefined;
    return (
      <div
        className={`rounded-lg border border-[#2c2c2c] bg-[#131313] ${
          compact ? "p-2.5" : "p-3"
        }`}
      >
        <div className="mb-2 flex items-center justify-between text-[9px]">
          <span className="font-semibold uppercase tracking-[.12em] text-[#a78bfa]">
            {title ?? "CALL STACK TRACE"}
          </span>
          {snapshot.returned !== undefined && (
            <span className="font-mono text-[#aaa]">
              returned: <strong className="text-white">{snapshot.returned}</strong>
            </span>
          )}
        </div>
        <div className="space-y-1.5">
          {snapshot.frames.map((f, idx) => {
            const exp = expFrames?.[idx];
            const differs = exp && (exp.call !== f.call || exp.returns !== f.returns);
            return (
              <div
                key={idx}
                style={{ marginLeft: `${Math.min(f.depth, 4) * 12}px` }}
                className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 font-mono text-[10px] ${
                  differs
                    ? "border-[#5b3f8f] bg-[#241b36] text-[#e9d5ff]"
                    : "border-[#2a2a2a] bg-[#191919] text-[#ddd]"
                }`}
              >
                <span>{f.call}</span>
                {f.returns !== undefined && (
                  <span className="text-[#5ed47d]">→ {f.returns}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (snapshot.kind === "io-table") {
    const expRows = compareWith?.kind === "io-table" ? compareWith.rows : undefined;
    return (
      <div
        className={`rounded-lg border border-[#2c2c2c] bg-[#131313] ${
          compact ? "p-2.5" : "p-3"
        }`}
      >
        {(title || snapshot.label) && (
          <div className="mb-2 flex items-center justify-between text-[9px]">
            <span className="font-semibold uppercase tracking-[.12em] text-[#a78bfa]">
              {title ?? "INPUT → OUTPUT"}
            </span>
            {snapshot.label && <span className="font-mono text-[#777]">{snapshot.label}</span>}
          </div>
        )}
        <div className="space-y-1.5 font-mono text-[10px]">
          {snapshot.rows.map((r, idx) => {
            const exp = expRows?.[idx];
            const differs = exp !== undefined && exp.output !== r.output;
            return (
              <div
                key={idx}
                className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 ${
                  differs
                    ? "border-[#5b3f8f] bg-[#241b36] text-[#e9d5ff]"
                    : "border-[#272727] bg-[#181818] text-[#ddd]"
                }`}
              >
                <span className="truncate text-[#aaa]">{r.input}</span>
                <span className="shrink-0 text-[#666]">→</span>
                <span className={differs ? "font-semibold text-[#ff9aa8]" : "text-[#5ed47d]"}>
                  {r.output}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Array iteration sequence renderer (Binary Search)
  const expIters = compareWith?.kind === "array" ? compareWith.iterations : undefined;
  return (
    <div
      className={`rounded-lg border border-[#2c2c2c] bg-[#131313] ${
        compact ? "p-2.5" : "p-3"
      }`}
    >
      <div className="mb-2 flex items-center justify-between text-[9px]">
        <span className="font-semibold uppercase tracking-[.12em] text-[#888]">
          {title ?? `target = ${snapshot.target}`}
        </span>
        {snapshot.stuck ? (
          <span className="rounded bg-[#381a1f] px-1.5 py-0.5 font-mono text-[8px] text-[#f07888]">
            stuck here (loop)
          </span>
        ) : (
          snapshot.returned !== undefined && (
            <span className="font-mono text-[#aaa]">
              returned: <strong className="text-white">{String(snapshot.returned)}</strong>
            </span>
          )
        )}
      </div>

      {snapshot.iterations.length === 0 ? (
        <p className="py-2 text-center font-mono text-[10px] text-[#666]">
          Loop didn't run (returned {String(snapshot.returned ?? "None")})
        </p>
      ) : (
        <div className="space-y-1.5">
          {snapshot.iterations.slice(0, compact ? 3 : 5).map((it, idx) => {
            const expIt = expIters?.[idx];
            const differs =
              expIt !== undefined &&
              (expIt.low !== it.low || expIt.mid !== it.mid || expIt.high !== it.high);
            return (
              <div
                key={it.iter}
                className={`rounded-md border px-2 py-1.5 ${
                  it.stuck
                    ? "border-[#6b2630] bg-[#2a1518]"
                    : differs
                      ? "border-[#63481d] bg-[#241d12]"
                      : "border-[#252525] bg-[#181818]"
                }`}
              >
                <div className="mb-1 flex items-center justify-between font-mono text-[8px] text-[#888]">
                  <span>
                    Iter {it.iter}: [{it.low}..{it.high}] mid={it.mid}
                  </span>
                  {it.stuck && <span className="text-[#f07888]">repeating!</span>}
                  {!it.stuck && differs && <span className="text-[#e5a83c]">differs</span>}
                </div>
                <div className="flex flex-wrap gap-1">
                  {snapshot.array.map((v, i) => {
                    const inSlice = i >= it.low && i <= it.high;
                    const isMid = i === it.mid && inSlice;
                    return (
                      <span
                        key={i}
                        className={`inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 font-mono text-[9px] ${
                          isMid
                            ? "border-[#8b5cf6] bg-[#261c3a] text-white"
                            : inSlice
                              ? "border-[#383838] bg-[#202020] text-[#ccc]"
                              : "border-[#202020] text-[#444] opacity-40"
                        }`}
                      >
                        {v}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
