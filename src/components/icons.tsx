import type React from "react";

export type IconName =
  | "braces"
  | "target"
  | "puzzle"
  | "calendar"
  | "bell"
  | "play"
  | "check"
  | "chevron"
  | "send"
  | "spark"
  | "terminal"
  | "clock"
  | "arrow"
  | "book"
  | "trend"
  | "close"
  | "copy"
  | "key"
  | "refresh";

const iconPaths: Record<IconName, React.ReactNode> = {
  braces: (
    <path d="M8 3.5H6.8A1.8 1.8 0 0 0 5 5.3v3.2c0 1-.8 1.8-1.8 1.8H2.5h.7c1 0 1.8.8 1.8 1.8v3.2a1.8 1.8 0 0 0 1.8 1.8H8M12 3.5h1.2A1.8 1.8 0 0 1 15 5.3v3.2c0 1 .8 1.8 1.8 1.8h.7-.7c-1 0-1.8.8-1.8 1.8v3.2a1.8 1.8 0 0 1-1.8 1.8H12" />
  ),
  target: (
    <>
      <circle cx="10" cy="10" r="7" />
      <circle cx="10" cy="10" r="3" />
      <path d="m12.2 7.8 4.3-4.3M14 3.5h2.5V6" />
    </>
  ),
  puzzle: (
    <path d="M12.5 3H17v4.5a2.2 2.2 0 1 0 0 4.4V17h-4.5a2.2 2.2 0 1 0-4.4 0H3v-5.1a2.2 2.2 0 1 0 0-4.4V3h5.1a2.2 2.2 0 1 0 4.4 0Z" />
  ),
  calendar: (
    <>
      <rect x="2.5" y="4.5" width="15" height="13" rx="2" />
      <path d="M6 2v5M14 2v5M2.5 8.5h15M6 12h.01M10 12h.01M14 12h.01" />
    </>
  ),
  bell: (
    <>
      <path d="M15.5 8.5a5.5 5.5 0 0 0-11 0c0 6-2.2 6-2.2 6h15.4s-2.2 0-2.2-6Z" />
      <path d="M8 17a2.1 2.1 0 0 0 4 0" />
    </>
  ),
  play: <path d="m7 4 9 6-9 6Z" />,
  check: <path d="m4 10 4 4 8-9" />,
  chevron: <path d="m7 8 3 3 3-3" />,
  send: (
    <>
      <path d="m3 3 14 7-14 7 3-7Z" />
      <path d="M6 10h11" />
    </>
  ),
  spark: (
    <path d="M10 2c.5 4.5 3.5 7.5 8 8-4.5.5-7.5 3.5-8 8-.5-4.5-3.5-7.5-8-8 4.5-.5 7.5-3.5 8-8Z" />
  ),
  terminal: <path d="m4 6 4 4-4 4M10 14h6" />,
  clock: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 5.5V10l3 2" />
    </>
  ),
  arrow: <path d="M3 10h14M12 5l5 5-5 5" />,
  book: (
    <>
      <path d="M3 3.5h8a2 2 0 0 1 2 2V17a2 2 0 0 0-2-2H3Z" />
      <path d="M17 3.5h-4a2 2 0 0 0-2 2V17a2 2 0 0 1 2-2h4Z" />
    </>
  ),
  trend: (
    <>
      <path d="M3 15 8 10l3 3 6-8" />
      <path d="M13 5h4v4" />
    </>
  ),
  close: <path d="m5 5 10 10M15 5 5 15" />,
  copy: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7" />
    </>
  ),
  key: (
    <>
      <circle cx="7" cy="10" r="3.5" />
      <path d="M10.5 10H17M14.5 10v2.5M17 10v2" />
    </>
  ),
  refresh: (
    <>
      <path d="M16 10a6 6 0 1 1-1.7-4.2" />
      <path d="M16 4v3.5h-3.5" />
    </>
  ),
};

export function Icon({
  name,
  size = 18,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name]}
    </svg>
  );
}
