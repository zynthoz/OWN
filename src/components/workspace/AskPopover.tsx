import { useState } from "react";
import type { Assignment } from "../../types/own";
import { askSocraticMentor } from "../../services/aiService";
import { Icon } from "../icons";

interface AskPopoverProps {
  assignment: Assignment;
  stepTitle: string;
  stepBrief: string;
  code: string;
  failingTest?: string;
  focusLine?: number;
  apiKey?: string;
  onTokensUsed: (n: number) => void;
  onClose: () => void;
}

export function AskPopover({
  assignment,
  stepTitle,
  stepBrief,
  code,
  failingTest,
  focusLine,
  apiKey,
  onTokensUsed,
  onClose,
}: AskPopoverProps) {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [loading, setLoading] = useState(false);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || loading) return;
    setQuestion("");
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
      });
      if (res.tokensUsed > 0) onTokensUsed(res.tokensUsed);
      setTurns((prev) => [...prev, { role: "assistant", text: res.reply }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 left-20 z-50 w-[340px] overflow-hidden rounded-2xl border border-[#3a3a3a] bg-[#161616] shadow-2xl">
      <div className="flex items-center justify-between border-b border-[#292929] bg-[#1c1c1c] px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon name="spark" size={14} className="text-[#a78bfa]" />
          <span className="text-[11px] font-semibold text-white">Ask about this</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-[#777] hover:text-white"
        >
          <Icon name="close" size={14} />
        </button>
      </div>

      {/* Prefilled context chip */}
      <div className="border-b border-[#262626] bg-[#121212] px-4 py-2 text-[9px] text-[#888]">
        Context: <span className="text-[#ccc]">{stepTitle}</span>
        {focusLine ? <span className="font-mono text-[#e5a83c]"> · line {focusLine}</span> : null}
        {failingTest ? (
          <p className="mt-0.5 truncate font-mono text-[8px] text-[#f08c9a]">
            Failing: {failingTest}
          </p>
        ) : null}
      </div>

      <div className="max-h-56 space-y-2 overflow-y-auto p-3">
        {turns.length === 0 ? (
          <div className="space-y-1.5">
            <p className="text-[10px] text-[#777]">
              Ask a quick question — OWN guides your reasoning without giving copy-paste code.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                "Why is this line failing?",
                "What should happen on the empty case?",
                "How do I avoid an infinite loop?",
              ].map((q) => (
                <button
                  type="button"
                  key={q}
                  onClick={() => void send(q)}
                  className="rounded-full border border-[#303030] bg-[#1c1c1c] px-2.5 py-1 text-[9px] text-[#bbb] hover:border-[#8b5cf6] hover:text-white"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((t, i) => (
            <div
              key={i}
              className={`rounded-lg p-2.5 text-[10px] leading-4 ${
                t.role === "user"
                  ? "ml-6 border border-[#303030] bg-[#1f1f1f] text-[#eee]"
                  : "mr-4 border border-[#3c2e5c] bg-[#1d172b] text-[#dec4ca]"
              }`}
            >
              {t.text}
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(question);
        }}
        className="border-t border-[#292929] p-2.5"
      >
        <div className="flex items-center rounded-lg border border-[#333] bg-[#111] p-1">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question..."
            className="min-w-0 flex-1 bg-transparent px-2 text-[10px] text-white outline-none placeholder:text-[#555]"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="flex h-7 w-7 items-center justify-center rounded-md bg-[#8b5cf6] text-white disabled:opacity-40"
          >
            <Icon name="send" size={12} />
          </button>
        </div>
      </form>
    </div>
  );
}
