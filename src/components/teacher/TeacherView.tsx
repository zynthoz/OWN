import { useState } from "react";
import type {
  Assignment,
  OwnershipReceipt,
  SerializedCustomAssignment,
} from "../../types/own";
import { generateAssignmentFromMaterial } from "../../services/aiService";
import { Icon } from "../icons";

interface TeacherViewProps {
  assignments: Assignment[];
  receipts: OwnershipReceipt[];
  apiKey?: string;
  onTokensUsed: (n: number) => void;
  onAddCustomAssignment: (created: SerializedCustomAssignment) => void;
  onDeleteCustomAssignment: (id: string) => void;
  onPreviewAsStudent: (assignmentId: string) => void;
}

const SAMPLE_MATERIALS = [
  {
    label: "Recursion: Factorial",
    course: "CS101: Intro to Python",
    title: "Lab 5: Recursive Factorial & Base Cases",
    material: `Topic: Recursion & Base Cases
Students should implement factorial(n) recursively in Python.
Key learning objectives:
1. Write a base case for n <= 1 returning 1 so recursion stops safely.
2. Write the recursive step n * factorial(n - 1) so each call shrinks the problem.
Common mistake: forgetting n == 0 or calling factorial(n) without decrementing.`,
  },
  {
    label: "Dictionaries: Word Frequency",
    course: "CS101: Intro to Python",
    title: "Lab 6: Case-Insensitive Word Counter",
    material: `Topic: Python Dictionaries & Frequency Counting
Write count_words(words) that takes a list of strings and returns a dictionary mapping each lowercased word to its frequency.
Example: count_words(["Cat", "dog", "cat"]) -> {"cat": 2, "dog": 1}
Key concepts: avoiding KeyError with dict.get(key, 0) + 1, normalizing keys with .lower().`,
  },
  {
    label: "Strings & Loops: Palindrome Check",
    course: "CS101: Intro to Python",
    title: "Lab 7: Two-Pointer Palindrome Checker",
    material: `Topic: Strings, Indexing, and Two-Pointer Loops
Write is_palindrome(text) that ignores spaces and case and returns True if text reads the same forwards and backwards.
Example: is_palindrome("Race car") -> True, is_palindrome("python") -> False.
Use two pointers left and right moving inward while left < right.`,
  },
];

const VISUALIZER_BADGE: Record<string, { label: string; desc: string }> = {
  tree: { label: "Tree Visualizer", desc: "Node & pointer diffs (BST, Heaps, Trees)" },
  array: { label: "Array Stepper", desc: "Low/mid/high interval strips (Search, Loops, Windows)" },
  "call-stack": { label: "Call-Stack Trace", desc: "Nested recursion frames & base cases" },
  "io-table": { label: "I/O State Table", desc: "Universal Input → Output row diffs (Dicts, Strings, OOP)" },
};

export function TeacherView({
  assignments,
  receipts,
  apiKey,
  onTokensUsed,
  onAddCustomAssignment,
  onDeleteCustomAssignment,
  onPreviewAsStudent,
}: TeacherViewProps) {
  const [course, setCourse] = useState("CS101: Intro to Python");
  const [title, setTitle] = useState("");
  const [material, setMaterial] = useState("");
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedName(file.name);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setMaterial(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!material.trim() || generating) return;
    setGenerating(true);
    setStatusMsg(null);
    try {
      const res = await generateAssignmentFromMaterial({
        course,
        title: title.trim() || "Custom Python Practice",
        material,
        userApiKey: apiKey,
      });
      if (res.tokensUsed > 0) onTokensUsed(res.tokensUsed);
      onAddCustomAssignment(res.assignment);
      setStatusMsg(
        `Created "${res.assignment.title}" using ${VISUALIZER_BADGE[res.assignment.visualizerKind]?.label ?? res.assignment.visualizerKind} (${res.source === "llm" ? `Gemini · ${res.tokensUsed} tok, cached for students` : "0-tok local template"}).`,
      );
      setTitle("");
      setMaterial("");
      setUploadedName(null);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-w-0 flex-1 overflow-y-auto bg-[#101010]">
      <div className="border-b border-[#292929] px-8 py-6">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-[#a78bfa]">
          Teacher Studio
        </p>
        <h1 className="text-2xl font-semibold tracking-[-.03em] text-white">
          Turn any Python material into interactive OWN practice
        </h1>
        <p className="mt-1.5 text-xs text-[#888]">
          Upload lecture notes, a lab handout, or sample Python code. OWN picks the best fixed
          interactive visualizer for the topic, generates runnable Pyodide tests + Transfer
          Challenge once, and caches it so students spend 0 tokens on UI.
        </p>
      </div>

      <div className="mx-auto grid max-w-6xl grid-cols-[1.25fr_1fr] gap-6 p-8">
        {/* Left: Upload / Paste Material Form */}
        <form
          onSubmit={(e) => void handleGenerate(e)}
          className="space-y-4 rounded-2xl border border-[#2b2b2b] bg-[#161616] p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">1. Upload or paste Python material</h2>
            <label className="cursor-pointer rounded-md border border-[#4c3575] bg-[#201930] px-3 py-1.5 text-[11px] font-medium text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white">
              Upload .py / .md / .txt
              <input
                type="file"
                accept=".py,.md,.txt,.rst"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          {uploadedName && (
            <p className="font-mono text-[11px] text-[#5ed47d]">Loaded file: {uploadedName}</p>
          )}

          {/* Quick 1-click sample presets */}
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.12em] text-[#777]">
              OR TRY A SAMPLE TOPIC
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_MATERIALS.map((s) => (
                <button
                  type="button"
                  key={s.label}
                  onClick={() => {
                    setCourse(s.course);
                    setTitle(s.title);
                    setMaterial(s.material);
                    setUploadedName(null);
                  }}
                  className="rounded-full border border-[#333] bg-[#1d1d1d] px-3 py-1 text-[11px] text-[#ccc] hover:border-[#8b5cf6] hover:text-white"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] text-[#888]">Course</label>
              <input
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="CS101: Intro to Python"
                className="w-full rounded-lg border border-[#303030] bg-[#111] px-3 py-2 text-xs text-white outline-none focus:border-[#8b5cf6]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[#888]">Assignment title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Lab 5: Recursive Factorial"
                className="w-full rounded-lg border border-[#303030] bg-[#111] px-3 py-2 text-xs text-white outline-none focus:border-[#8b5cf6]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[#888]">
              Lecture notes, problem spec, or Python code
            </label>
            <textarea
              rows={8}
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              placeholder="Paste your Python notes, lab prompt, or example code here..."
              className="w-full rounded-xl border border-[#303030] bg-[#111] p-3 font-mono text-xs leading-5 text-[#e4e4e7] outline-none focus:border-[#8b5cf6]"
            />
          </div>

          <button
            type="submit"
            disabled={generating || !material.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#8b5cf6] py-2.5 text-xs font-semibold text-white hover:bg-[#7c3aed] disabled:opacity-45"
          >
            <Icon name="spark" size={14} />
            {generating
              ? "Generating adaptive interactive practice..."
              : "Generate interactive student practice"}
          </button>

          {statusMsg && (
            <div className="rounded-xl border border-[#25432d] bg-[#142018] p-3 text-[12px] leading-5 text-[#8fd9a3]">
              {statusMsg}
            </div>
          )}
        </form>

        {/* Right: Adaptive Visualizer Guide + Assignment Library + Receipts */}
        <div className="space-y-5">
          {/* How OWN adapts interactivity */}
          <div className="rounded-2xl border border-[#2b2b2b] bg-[#161616] p-5">
            <h2 className="text-xs font-semibold uppercase tracking-[.12em] text-[#a78bfa]">
              How OWN adapts interactivity by topic
            </h2>
            <div className="mt-3 space-y-2">
              {Object.entries(VISUALIZER_BADGE).map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#262626] bg-[#121212] px-3 py-2"
                >
                  <span className="font-mono text-[11px] font-semibold text-[#e2d4ff]">
                    {v.label}
                  </span>
                  <span className="text-right text-[11px] text-[#888]">{v.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Published Practice Library */}
          <div className="rounded-2xl border border-[#2b2b2b] bg-[#161616] p-5">
            <h2 className="text-sm font-semibold text-white">
              Published practices ({assignments.length})
            </h2>
            <div className="mt-3 space-y-2.5">
              {assignments.map((a) => {
                const vKind =
                  a.visualizerKind ?? (a.id === "bst" ? "tree" : "array");
                return (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#292929] bg-[#121212] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-xs font-semibold text-white">{a.title}</h3>
                        <span className="shrink-0 rounded-full border border-[#4c3575] bg-[#201930] px-2 py-0.5 font-mono text-[9px] text-[#c4b5fd]">
                          {VISUALIZER_BADGE[vKind]?.label ?? vKind}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] text-[#777]">
                        {a.steps.length} steps · {a.tests.length} Pyodide tests · Check 4 Transfer
                        included
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPreviewAsStudent(a.id)}
                        className="rounded-md bg-[#8b5cf6] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#7c3aed]"
                      >
                        Try as student →
                      </button>
                      {a.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomAssignment(a.id)}
                          title="Delete custom practice"
                          className="rounded-md border border-[#333] p-1.5 text-[#777] hover:border-[#e8002d] hover:text-white"
                        >
                          <Icon name="close" size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Submitted Student Ownership Receipts */}
          <div className="rounded-2xl border border-[#2b2b2b] bg-[#161616] p-5">
            <h2 className="text-sm font-semibold text-white">
              Student Ownership Receipts ({receipts.length})
            </h2>
            {receipts.length === 0 ? (
              <p className="mt-2 text-[11px] text-[#777]">
                No verified student submissions yet. When a student submits an assignment, their
                3-outcome verification receipt appears here.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {receipts.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[#282828] bg-[#121212] p-3 text-[11px]"
                  >
                    <div className="flex justify-between">
                      <span className="font-semibold text-white">{r.assignmentTitle}</span>
                      <span className="font-mono text-[9px] text-[#777]">{r.verifiedAt}</span>
                    </div>
                    <p className="mt-1 text-[#999]">
                      Impl: ✓ · Understanding: {r.dissectScore} · Transfer:{" "}
                      <span className="capitalize text-[#c4b5fd]">
                        {r.outcomes?.transferDemonstrated ?? "pending"}
                      </span>{" "}
                      · Max Guide L{r.maxGuideLevelUsed ?? 0}/3
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
