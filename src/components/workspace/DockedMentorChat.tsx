import { useState } from "react";
import type { Assignment, MentorAssistanceLevel } from "../../types/own";
import { askSocraticMentor } from "../../services/aiService";
import { Icon } from "../icons";
import { InlineCodeText } from "../InlineCodeText";

interface DockedMentorChatProps {
  assignment: Assignment;
  stepTitle: string;
  stepBrief: string;
  code: string;
  failingTest?: string;
  focusLine?: number;
  confirmedBlindSpots?: string[];
  revealedGuideLevel?: number;
  attemptsOnStep?: number;
  apiKey?: string;
  onTokensUsed: (n: number) => void;
  /** Controlled full-panel mode so chat gets the full height instead of squeezing the Task Card */
  expanded: boolean;
  onExpandedChange: (open: boolean) => void;
}

const LEVEL_LABELS: Record<MentorAssistanceLevel, string> = {
  1: "L1 · Questioning",
  2: "L2 · Direction",
  3: "L3 · Scaffolding",
  4: "L4 · Explain + Check",
};

/** Lightweight inline formatter for `code` and **bold** spans so chat never shows raw markdown */
function renderInlineMarkdown(text: string) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="rounded bg-[#120e1c] px-1.5 py-0.5 font-mono text-[11px] text-[#e9d5ff]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function DockedMentorChat({
  assignment,
  stepTitle,
  stepBrief,
  code,
  failingTest,
  focusLine,
  confirmedBlindSpots,
  revealedGuideLevel,
  attemptsOnStep,
  apiKey,
  onTokensUsed,
  expanded,
  onExpandedChange,
}: DockedMentorChatProps) {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<
    {
      role: "user" | "assistant";
      text: string;
      level?: MentorAssistanceLevel;
      source?: "llm" | "deterministic";
    }[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [policyLevel, setPolicyLevel] = useState<MentorAssistanceLevel>(1);
  const [showFindMistake, setShowFindMistake] = useState(false);
  const [mistakePick, setMistakePick] = useState<string | null>(null);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || loading) return;
    setQuestion("");
    onExpandedChange(true);
    setShowFindMistake(false);
    const next = [...turns, { role: "user" as const, text: q }];
    setTurns(next);
    setLoading(true);
    try {
      const res = await askSocraticMentor({
        assignment,
        stepTitle,
        stepBrief,
        code,
        failingTest: failingTest
          ? `${failingTest}${focusLine ? ` (around line ${focusLine})` : ""}`
          : undefined,
        recentTurns: next,
        question: q,
        userApiKey: apiKey,
        assistanceLevel: policyLevel,
        confirmedBlindSpots,
        revealedGuideLevel,
        attemptsOnStep,
      });
      if (res.tokensUsed > 0) onTokensUsed(res.tokensUsed);
      setTurns((prev) => [
        ...prev,
        { role: "assistant", text: res.reply, level: res.level, source: res.source },
      ]);
      setPolicyLevel((lvl) => (lvl < 4 ? ((lvl + 1) as MentorAssistanceLevel) : 4));
    } finally {
      setLoading(false);
    }
  };

  const fm = assignment.findMistake;

  return (
    <div
      className={`flex flex-col border-t border-[#2c2540] bg-[#13111c] ${
        expanded ? "min-h-0 flex-1" : "shrink-0"
      }`}
    >
      {/* Full-height AI Mentor thread / Find the Mistake view when expanded */}
      {expanded && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#251f36] px-4 py-3">
            <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[.1em] text-[#a78bfa]">
              <Icon name="spark" size={13} /> AI Mentor
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowFindMistake((v) => !v);
                  setMistakePick(null);
                }}
                className={`rounded border px-2.5 py-1 text-[10px] transition ${
                  showFindMistake
                    ? "border-[#8b5cf6] bg-[#2a1f45] text-white"
                    : "border-[#3a2d5c] bg-[#1c162b] text-[#c4b5fd] hover:text-white"
                }`}
              >
                Find the Mistake
              </button>
              <button
                type="button"
                onClick={() => onExpandedChange(false)}
                className="rounded border border-[#2f2f2f] bg-[#1b1b1b] px-2.5 py-1 text-[10px] text-[#ccc] hover:text-white"
              >
                ← Back to task
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {showFindMistake ? (
              <div className="space-y-3">
                <p className="text-[13px] font-medium leading-5 text-[#e2d4ff]">{fm.prompt}</p>
                <pre className="overflow-x-auto rounded-xl border border-[#32264d] bg-[#0e0b16] p-3 font-mono text-[12px] leading-5 text-[#ddd]">
                  {fm.buggyCode}
                </pre>
                <div className="space-y-2">
                  {fm.choices.map((c) => {
                    const picked = mistakePick === c.id;
                    const isCorrect = c.id === fm.correctChoiceId;
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => setMistakePick(c.id)}
                        className={`w-full rounded-xl border p-3 text-left text-[12px] leading-5 transition ${
                          picked
                            ? isCorrect
                              ? "border-[#2e7843] bg-[#142419] text-[#8fd9a3]"
                              : "border-[#5b3f8f] bg-[#241b36] text-[#e2d4ff]"
                            : "border-[#2f2842] bg-[#181424] text-[#ccc] hover:border-[#5b3f8f]"
                        }`}
                      >
                        {c.text}
                      </button>
                    );
                  })}
                </div>
                {mistakePick && (
                  <p className="rounded-xl border border-[#2f2647] bg-[#181424] p-3 text-[12px] leading-5 text-[#d4c7f0]">
                    {mistakePick === fm.correctChoiceId ? "Spot on — " : "Look closer — "}
                    {fm.explanation}
                  </p>
                )}
              </div>
            ) : turns.length === 0 ? (
              <div className="space-y-3">
                <p className="text-[13px] leading-5 text-[#aaa]">
                  Ask anything about your code, how to test it in the terminal, or a concept you
                  want to double-check.
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    "How do I test my code in the terminal?",
                    "Why isn't my logic working?",
                    "Check what my code is missing",
                  ].map((q) => (
                    <button
                      type="button"
                      key={q}
                      onClick={() => void send(q)}
                      className="rounded-full border border-[#3a2d5c] bg-[#1c162b] px-3 py-1.5 text-[11px] text-[#d8b4fe] hover:border-[#8b5cf6] hover:text-white"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {turns.map((t, i) => (
                  <div
                    key={i}
                    className={`whitespace-pre-wrap rounded-xl p-3.5 text-[13px] leading-6 ${
                      t.role === "user"
                        ? "ml-8 border border-[#323232] bg-[#1e1e1e] text-[#eee]"
                        : "mr-4 border border-[#3d2e63] bg-[#1e1730] text-[#e4daf7]"
                    }`}
                  >
                    {t.role === "assistant" && (
                      <span className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase text-[#a78bfa]">
                        <span>OWN Mentor</span>
                        <span className="text-[#7c7296]">
                          {t.source === "llm" ? "Gemini AI" : "Offline helper"}
                        </span>
                      </span>
                    )}
                    <InlineCodeText text={t.text} />
                  </div>
                ))}
                {loading && (
                  <p className="font-mono text-[11px] text-[#a78bfa]">OWN is thinking...</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Always-visible slim 1-line AI input bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(question);
        }}
        className="shrink-0 p-3"
      >
        <div className="flex items-center gap-1.5 rounded-xl border border-[#3c2f5c] bg-[#1a1626] p-1.5 focus-within:border-[#8b5cf6]">
          <button
            type="button"
            onClick={() => onExpandedChange(!expanded)}
            title={expanded ? "Back to Task" : "Open full AI Mentor view"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#a78bfa] hover:bg-[#271f3d]"
          >
            <Icon name="spark" size={15} />
          </button>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask AI mentor about your code..."
            className="min-w-0 flex-1 bg-transparent px-1 text-[13px] text-white outline-none placeholder:text-[#7c7296]"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#8b5cf6] text-white hover:bg-[#7c3aed] disabled:opacity-40"
          >
            <Icon name="send" size={13} />
          </button>
        </div>
      </form>
    </div>
  );
}
