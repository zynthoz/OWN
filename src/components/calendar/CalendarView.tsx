import { useState } from "react";
import type { CalendarEvent, SpacedReviewItem } from "../../types/own";
import { Icon } from "../icons";

interface CalendarViewProps {
  events: CalendarEvent[];
  spacedReviews: SpacedReviewItem[];
  onAddEvent: (ev: CalendarEvent) => void;
  onStartFiveMinReview: (blindSpotIds?: string[]) => void;
  onCompleteSpacedReview: (
    item: SpacedReviewItem,
    outcome: "independent" | "assisted" | "failed",
  ) => void;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function CalendarView({
  events,
  spacedReviews,
  onAddEvent,
  onStartFiveMinReview,
  onCompleteSpacedReview,
}: CalendarViewProps) {
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(11); // December 2026
  const [addingDay, setAddingDay] = useState<number | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newKind, setNewKind] = useState<CalendarEvent["kind"]>("review");

  const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 Sun..6 Sat
  const mondayOffset = (firstDayOfMonth + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const cells = Array.from({ length: 35 }, (_, i) => {
    const d = i - mondayOffset + 1;
    if (d < 1) return { day: prevMonthDays + d, inMonth: false };
    if (d > daysInMonth) return { day: d - daysInMonth, inMonth: false };
    return { day: d, inMonth: true };
  });

  const shiftMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
    setAddingDay(null);
  };

  const monthEvents = events.filter((e) => e.year === year && e.month === month);
  const nextAssessment =
    events.find((e) => e.kind === "assessment") ?? events[0];

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingDay || !newTitle.trim()) return;
    onAddEvent({
      id: `ev-${Date.now()}`,
      year,
      month,
      day: addingDay,
      title: newTitle.trim(),
      kind: newKind,
      time: newKind === "assessment" ? "10:00 AM" : "6:00 PM",
    });
    setNewTitle("");
    setAddingDay(null);
  };

  return (
    <div className="min-w-0 flex-1 overflow-y-auto bg-[#101010]">
      <div className="border-b border-[#292929] px-8 py-6">
        <p className="mb-2 text-[9px] font-semibold uppercase tracking-[.18em] text-[#a78bfa]">
          Study rhythm
        </p>
        <h1 className="text-2xl font-semibold tracking-[-.03em] text-white">
          {MONTH_NAMES[month]} {year}
        </h1>
        <p className="mt-1.5 text-xs text-[#777]">
          Light preparation around your supervised verification assessments. Click any date to add a
          study reminder.
        </p>
      </div>

      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_300px] gap-5 p-8">
        <div className="rounded-xl border border-[#2b2b2b] bg-[#171717] p-5">
          <div className="mb-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded px-2 py-1 text-sm text-[#777] hover:bg-[#222] hover:text-white"
            >
              ‹
            </button>
            <h2 className="text-xs font-semibold text-white">
              {MONTH_NAMES[month]} {year}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded px-2 py-1 text-sm text-[#777] hover:bg-[#222] hover:text-white"
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-7">
            {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((x) => (
              <div key={x} className="pb-3 text-center font-mono text-[8px] text-[#5f5f5f]">
                {x}
              </div>
            ))}
            {cells.map((cell, idx) => {
              const dayEvents = cell.inMonth
                ? monthEvents.filter((e) => e.day === cell.day)
                : [];
              const isToday = year === 2026 && month === 11 && cell.day === 12 && cell.inMonth;
              return (
                <button
                  type="button"
                  key={idx}
                  disabled={!cell.inMonth}
                  onClick={() => cell.inMonth && setAddingDay(cell.day)}
                  className={`relative flex h-[86px] flex-col items-start border-l border-t border-[#272727] p-2 text-left transition ${
                    !cell.inMonth
                      ? "opacity-20"
                      : addingDay === cell.day
                        ? "bg-[#1e182d]"
                        : "hover:bg-[#1c1c1c]"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[9px] ${
                      isToday ? "bg-[#8b5cf6] text-white" : "text-[#777]"
                    }`}
                  >
                    {cell.day}
                  </span>
                  <div className="mt-1.5 w-full space-y-1 overflow-hidden">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <span
                        key={ev.id}
                        className={`block truncate rounded px-1.5 py-0.5 text-[7px] ${
                          ev.kind === "assessment"
                            ? "bg-[#321920] text-[#c4b5fd]"
                            : ev.kind === "review"
                              ? "bg-[#292114] text-[#dba547]"
                              : "bg-[#19241d] text-[#69be7d]"
                        }`}
                      >
                        {ev.title}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {addingDay !== null && (
            <form
              onSubmit={handleSaveEvent}
              className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-[#333] bg-[#121212] p-3"
            >
              <span className="font-mono text-[10px] text-[#aaa]">
                {MONTH_NAMES[month].slice(0, 3)} {addingDay}:
              </span>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Add study reminder or quiz..."
                className="min-w-[180px] flex-1 rounded border border-[#333] bg-[#1a1a1a] px-2.5 py-1 text-[10px] text-white outline-none focus:border-[#8b5cf6]"
              />
              <select
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as CalendarEvent["kind"])}
                className="rounded border border-[#333] bg-[#1a1a1a] px-2 py-1 text-[10px] text-[#ddd]"
              >
                <option value="review">Review</option>
                <option value="assessment">Assessment</option>
                <option value="deadline">Deadline</option>
              </select>
              <button
                type="submit"
                className="rounded bg-[#8b5cf6] px-3 py-1 text-[10px] font-semibold text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setAddingDay(null)}
                className="text-[10px] text-[#777] hover:text-white"
              >
                Cancel
              </button>
            </form>
          )}
        </div>

        <aside>
          {/* Adaptive Spaced Retrieval Queue */}
          <h2 className="mb-3 text-xs font-semibold text-white">Adaptive Spaced Retrieval</h2>
          <div className="mb-5 space-y-2.5">
            {spacedReviews.map((sr) => (
              <div
                key={sr.id}
                className="rounded-xl border border-[#3a2d5c] bg-[#191426] p-3.5"
              >
                <div className="flex items-center justify-between text-[9px]">
                  <span className="rounded bg-[#2b2047] px-2 py-0.5 font-mono uppercase text-[#d8b4fe]">
                    Day +{sr.intervalDays} · {sr.format}
                  </span>
                  <span className="font-mono text-[#888]">Due {sr.dueDateIso}</span>
                </div>
                <h3 className="mt-2 text-[12px] font-semibold text-white">{sr.conceptTitle}</h3>
                <p className="mt-1 text-[10px] text-[#999]">
                  Independent recall lengthens interval (1→3→7→14d); missed recall schedules earlier
                  review.
                </p>
                <div className="mt-2.5 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onCompleteSpacedReview(sr, "independent");
                      if (sr.puzzleId) onStartFiveMinReview([sr.blindSpotId]);
                    }}
                    className="flex-1 rounded-md bg-[#8b5cf6] py-1.5 text-[10px] font-semibold text-white hover:bg-[#7c3aed]"
                  >
                    Retrieve now
                  </button>
                  <button
                    type="button"
                    onClick={() => onCompleteSpacedReview(sr, "failed")}
                    title="Mark as rusty to pull review closer"
                    className="rounded-md border border-[#3a3a3a] bg-[#202020] px-2.5 py-1.5 text-[10px] text-[#aaa] hover:text-white"
                  >
                    Rusty
                  </button>
                </div>
              </div>
            ))}
          </div>

          <h2 className="mb-3 text-xs font-semibold text-white">Upcoming</h2>
          {nextAssessment && (
            <div className="rounded-xl border border-[#523a80] bg-[#1c1629] p-4">
              <div className="flex items-center justify-between">
                <span className="rounded bg-[#8b5cf6] px-2 py-1 text-[8px] font-semibold text-white">
                  UPCOMING
                </span>
                <Icon name="bell" size={14} className="text-[#c4b5fd]" />
              </div>
              <h3 className="mt-4 text-[12px] font-semibold text-white">{nextAssessment.title}</h3>
              <p className="mt-1 text-[9px] text-[#888]">
                {MONTH_NAMES[nextAssessment.month]} {nextAssessment.day}
                {nextAssessment.time ? ` · ${nextAssessment.time}` : ""}
              </p>
              <div className="my-4 border-t border-[#352852]" />
              <p className="text-[9px] leading-4 text-[#a78f94]">
                Recommended focus:{" "}
                {nextAssessment.recommendedFocus ?? "Your active Blind Spots from recent assignments."}
              </p>
              <button
                type="button"
                onClick={() => onStartFiveMinReview(nextAssessment.blindSpotIds)}
                className="mt-4 w-full rounded-md bg-[#8b5cf6] py-2 text-[9px] font-semibold text-white hover:bg-[#7c3aed]"
              >
                Start 5-min review (2 puzzles)
              </button>
            </div>
          )}

          <div className="mt-3 space-y-2.5">
            {events
              .filter((e) => e.id !== nextAssessment?.id)
              .slice(0, 4)
              .map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-[#2b2b2b] bg-[#171717] p-4"
                >
                  <p className="text-[9px] uppercase text-[#666]">
                    {MONTH_NAMES[ev.month].slice(0, 3)} {ev.day}
                    {ev.time ? ` · ${ev.time}` : ""}
                  </p>
                  <h3 className="mt-1.5 text-[11px] font-medium text-[#ddd]">{ev.title}</h3>
                  <p className="mt-1 text-[9px] capitalize text-[#666]">{ev.kind}</p>
                </div>
              ))}
          </div>

          <div className="mt-5 flex gap-4 text-[8px] text-[#666]">
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full bg-[#8b5cf6]" />
              Assessment
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full bg-[#d59b32]" />
              Review
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full bg-[#69be7d]" />
              Deadline
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
