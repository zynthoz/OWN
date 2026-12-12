# OWN — Coding MVP Implementation Plan

A step-by-step blueprint for turning the current static UI prototype ([src/App.tsx](src/App.tsx)) into a working, interactive **coding-only MVP** built around two core engineering guardrails:

1. **Zero AI-generated UI** — All interactive learning experiences use **3 fixed, reusable React templates** driven by strict, compact JSON payloads or deterministic runtime traces.
2. **Minimal token usage (~1–3 tiny LLM calls per assignment)** — Code execution, unit tests, execution traces, visual dry-runs, grading of clicks/choices, and skill puzzles all run **100% deterministically (0 tokens)**.

---

## Architecture Overview

### Proposed Directory Structure

```text
src/
├── main.tsx
├── index.css
├── App.tsx                         # Top-level layout (Rail + active view + global store)
├── types/
│   └── own.ts                      # Assignments, Steps, Trace, Dissect, BlindSpots, Puzzles, Calendar
├── data/
│   ├── assignments/
│   │   ├── bst.ts                  # Assignment 1: Binary Search Tree (clear space, steps, dry-runs, tests)
│   │   └── binarySearch.ts         # Assignment 2: Binary Search & Loop Bounds
│   └── puzzles.ts                  # 6 parametrized zero-typing micro-game definitions (0 tokens)
├── services/
│   ├── pyodideRunner.ts            # Lazy-loaded Pyodide (Python 3.12 WASM) + unit test runner + sys.settrace()
│   ├── aiService.ts                # Compact JSON LLM client (Gemini Flash / OpenAI-compat) + deterministic fallback
│   └── storage.ts                  # localStorage persistence for code, Blind Spots, snapshots, puzzles, calendar
├── components/
│   ├── icons.tsx                   # Shared Icon component extracted from App.tsx
│   ├── interactive/                # THE 3 FIXED REUSABLE INTERACTIVE TEMPLATES (Zero AI-generated UI)
│   │   ├── NodePointerVisualizer.tsx   # Template 1: Trees & Linked Lists click-to-trace
│   │   ├── ArrayLoopStepper.tsx        # Template 2: Array/Loop index & inclusive/exclusive bound stepper
│   │   └── CodeEditorEngine.tsx        # Template 3: Editable Python editor + Pinpoint / Play Computer / What-If overlays
│   ├── workspace/
│   │   ├── WorkspaceView.tsx       # Orchestrates Build → Dissect → Remediate → Verified
│   │   ├── Header.tsx              # Assignment switcher, StageStepper, Run code, primary CTA, notifications
│   │   ├── Roadmap.tsx             # Interactive step roadmap (skip-the-prompt if you already know it)
│   │   ├── BuildMentor.tsx         # Concept brief, click-to-trace dry-run, 0-token quick chips, stateless Socratic chat
│   │   ├── DissectPanel.tsx        # Multi-modal Dissect (Play Computer, Pinpoint, What-If Mutation)
│   │   ├── RemediatePanel.tsx      # Adaptive Remediation Gate (bug trace vs. hands-on twist + 3 progressive hints)
│   │   └── VerifiedPanel.tsx       # Ownership Verified + Exportable Ownership Receipt card
│   ├── blindspots/
│   │   └── BlindSpotsView.tsx      # Live recurring patterns + saved code snapshot modal + jump-to-puzzle
│   ├── puzzles/
│   │   ├── PuzzlesView.tsx         # Filterable puzzle grid + launch drawer/modal
│   │   └── PuzzlePlayerModal.tsx   # Zero-typing 60–120s micro-game runner using the 3 templates
│   └── calendar/
│       └── CalendarView.tsx        # Interactive month navigation, reminders, 5-min targeted review launcher
```

### Token Budget Guardrails

| Feature | Engine | Target Token Cost |
|---|---|---|
| Visual Dry-Runs (Build) | Pre-authored / parametrized JSON + fixed React templates | **0 tokens** |
| Run Code + Unit Tests + Known Logic Rules | Pyodide WASM + deterministic checks | **0 tokens** |
| Quick-Help Chips ("Show comparison rule") | Local step notes | **0 tokens** |
| Dissect: *Play Computer* | Pyodide `sys.settrace()` real variable trace | **0 tokens** |
| Dissect: *Pinpoint* + *"What If?"* + *3 Remediation Hints* | **1 single batched compact JSON LLM call** on `Dissect & verify` (graded locally) | **~300–500 tokens** |
| Socratic Chat (only on custom student question) | Stateless micro-call (current function + failing test, max 2 turns, ≤120 output tokens) | **~200–300 tokens/q** |
| Skill Puzzles (Zero-Typing Micro-Games) | Parametrized JSON puzzle bank + fixed React templates | **0 tokens** |

---

## Step-by-Step Implementation Phases

### Phase 1: Foundation, Types, Persistence & Modular Refactor
**Goal:** Break the 1,086-line monolith in [src/App.tsx](src/App.tsx) into clean modules, define strict TypeScript contracts, and set up `localStorage` persistence without breaking the existing visual design.

1. **Create `src/types/own.ts`** defining:
   - `Assignment`, `RoadmapStep`, `DryRunConfig` (discriminated union for `node-pointer` vs. `array-loop`), `UnitTestCase`, `DeterministicRule`.
   - `ExecutionResult` (test pass/fail, stdout, error line, `TraceFrame[]` from `sys.settrace()`).
   - `DissectSession` (`PlayComputerChallenge`, `PinpointChallenge`, `MutationChallenge`, `RemediationPlan` with 3 progressive hints and optional hands-on twist).
   - `BlindSpotRecord` (pattern id, tag, trigger count, trend, saved student code snapshots with assignment/line metadata, linked puzzle ids).
   - `PuzzleDefinition` & `CalendarEvent`.
2. **Extract `src/components/icons.tsx`** from `App.tsx`.
3. **Create `src/services/storage.ts`**:
   - Versioned `localStorage` store (`own_mvp_v1`) with seed data for initial demo state + reset option.
   - Persists per-assignment code drafts, step completion, verified receipts, Blind Spots (with code snapshots), completed puzzles, and calendar events.

**Milestone Check:** App compiles (`pnpm build`) and renders identically to the current prototype with modularized views.

---

### Phase 2: Real Python 3.12 Execution & 0-Token Tracer (`Pyodide`)
**Goal:** Replace fake `Run code` timers with real in-browser Python 3.12 execution, real unit test evaluation, and deterministic line-by-line execution traces.

1. **Create `src/services/pyodideRunner.ts`**:
   - Lazy-load Pyodide from CDN (with a clean loading indicator in the editor status bar, e.g., `PYTHON 3.12 · READY`).
   - Run student code + hidden/visible test cases inside an isolated Python namespace with a safety step/timeout guard (prevent infinite `while` loops from freezing the tab).
   - Implement a Python `sys.settrace()` wrapper that captures up to ~60 execution frames for a target test input:
     ```ts
     type TraceFrame = {
       step: number;
       line: number;
       func: string;
       locals: Record<string, string>; // compact serialized values
     };
     ```
   - Return structured `ExecutionResult`: per-test pass/fail status, error message + line number, deterministic logic feedback matches, and `TraceFrame[]`.
2. **Author the 2 curated assignments** (`src/data/assignments/bst.ts` and `src/data/assignments/binarySearch.ts`):
   - Both start in a **clear space** (minimal docstring/signature stub or blank editor with optional starter scaffold) so students can solve directly without prompting if they already know how.
   - Each step includes: learning objective, unit tests, deterministic failure pattern detectors (e.g., missing `self.root` assignment, lost `current` parent pointer, `<` vs `<=` off-by-one), quick-help chips (0 tokens), and a parametrized `DryRunConfig`.

**Milestone Check:** Editing Python code and clicking `Run code` executes real Python 3.12 tests, catches infinite loops/syntax errors, and returns real `TraceFrame[]` snapshots.

---

### Phase 3: The 3 Fixed Interactive Frontend Templates
**Goal:** Build the 3 reusable React interactive components that power Build, Dissect, Remediate, and Skill Puzzles with zero AI-generated UI.

1. **Template 1 — `src/components/interactive/NodePointerVisualizer.tsx`**:
   - Renders an interactive binary tree / linked-list node diagram in SVG/HTML matching OWN's dark/crimson theme.
   - Supports **Click-to-Trace** mode: given a randomized target value (e.g., `value = 4`), the student clicks the next branch (`left` / `right` / `attach here`) at each node; immediate visual feedback explains why a branch is right or wrong.
   - Supports **Replay / Step** mode for Remediation and Skill Puzzles (*Pointer trace*, *Null path*).
2. **Template 2 — `src/components/interactive/ArrayLoopStepper.tsx`**:
   - Renders an indexed array strip with live `low`, `mid`, `high` / `i` pointers and highlighted active slice.
   - Supports **Click-to-Step** mode (pick which half to keep or click the next index) and **Bound Slider** mode (toggle `<` vs `<=`, `len(arr)` vs `len(arr) - 1`) with live visual out-of-bounds/off-by-one detection.
3. **Template 3 — `src/components/interactive/CodeEditorEngine.tsx`**:
   - Real editable Python code editor (tab indentation, line numbers, syntax highlighting overlay or lightweight CodeMirror/textarea-sync approach — zero heavy bloat).
   - Supports 4 stage-aware overlay modes:
     - **Build**: editable code + clickable error/feedback line highlights.
     - **Dissect — Pinpoint**: dims non-relevant regions; clicking any line selects it as the student's answer.
     - **Dissect — Play Computer**: highlights the paused execution line + shows inline variable state pills (`current = 5`, `value = 4`) from `sys.settrace()`.
     - **Dissect — "What If?" Mutation**: renders an inline 1-line red/green diff preview (`- if value < current.value:` / `+ if value <= current.value:`) without overwriting the student's actual file.
     - **Remediate**: highlights the deficient lines with inline diagnostic tag + allows live editing to re-verify.

**Milestone Check:** All 3 templates render cleanly with mock configs, respond to user clicks/edits, and match the `#0f0f0f` / `#e8002d` aesthetic.

---

### Phase 4: Thin `aiService` + Automatic Deterministic Fallback
**Goal:** Wire surgical, token-minimized LLM calls with strict JSON schemas and a 100% functional offline/no-key deterministic fallback.

1. **Create `src/services/aiService.ts`**:
   - Configurable endpoint/key (e.g., `VITE_GEMINI_API_KEY` or optional BYOK modal in the sidebar user badge; never required to use the app).
   - **Call 1 — `generateDissectAndRemediation(code, objectives, trace)`**:
     - Single batched compact JSON call (~300–500 tokens total) returning:
       - 1 `Pinpoint` challenge (prompt + valid target line numbers + concept tag)
       - 1 `"What If?" Mutation` challenge (target line + mutated line + 3 choices + correct index + 1-line explanation + concept tag)
       - 3 progressive `Remediation` hints (`Nudge`, `Direction`, `Logic breakdown`) + 1 hands-on twist spec (for when code already passes tests)
     - **Deterministic Fallback**: if no API key is configured or the call fails/returns invalid JSON, a local Python pattern/AST inspector generates valid Pinpoint, Mutation, and 3 progressive hints directly from the student's actual line numbers (0 tokens).
   - **Call 2 — `askSocraticMentor(stepContext, currentFunction, failingTest, lastTwoTurns, question)`**:
     - Stateless micro-call capped at ~120 output tokens, system-prompted to **never output copy-pasteable solution code** and always respond with a guiding question or conceptual nudge.
     - **Deterministic Fallback**: matches common step questions to local Socratic guidance.
   - Track and display a subtle dev/footer **Token Meter** (optional toggle) so you can verify token usage stays tiny during testing.

**Milestone Check:** Both API-backed and fallback modes return valid typed `DissectSession` objects and never crash on malformed responses.

---

### Phase 5: Full `Workspace` Loop (`Build → Dissect → Remediate → Verified`)
**Goal:** Wire the complete end-to-end assignment workflow in `src/components/workspace/`.

1. **`Header.tsx` & `Roadmap.tsx`**:
   - Assignment switcher dropdown (`Assignment 3: Binary Search Tree` ↔ `Assignment 4: Binary Search & Loop Bounds`).
   - Clear-space start: steps unlock automatically as unit tests pass (so students who already know how can code straight through without prompting).
2. **`BuildMentor.tsx`**:
   - Step concept brief + **Interactive Visual Dry-Run** (`NodePointerVisualizer` or `ArrayLoopStepper`) triggered on demand when the student asks for help on a step.
   - 0-token quick-help chips (e.g., *"Show comparison rule"*, *"Why track parent?"*).
   - Live deterministic **Logic Feedback** cards (`Why your logic works` / `Rethink this path`) linked to exact editor lines.
   - Stateless Socratic chat input.
3. **`DissectPanel.tsx`**:
   - Multi-modal 3-question sequence on the student's own code:
     1. *Play Computer* (0-token `sys.settrace()` state prediction)
     2. *Pinpoint* (click the exact line in `CodeEditorEngine`)
     3. *"What If?" Mutation* (inspect inline diff + choose what breaks)
   - Live **Retention Meter** (`Retained` vs. `Needs locking in`), graded locally (0 tokens).
   - If all checks pass → jump straight to `Verified`.
   - If any check fails → log/increment the corresponding **Blind Spot** (with exact snapshot of their code) and transition to `Remediate`.
4. **`RemediatePanel.tsx` (Adaptive Remediation Gate)**:
   - **Branch A (Code has a bug / failing test)**: Walks through the failing `sys.settrace()` step + progressive hints (`1 → 2 → 3`) → student edits code in `CodeEditorEngine` → clicks `Re-verify fix` → Pyodide re-runs tests to confirm fix.
   - **Branch B (Tests already pass, but Dissect concept failed)**: Presents a quick **hands-on twist** (e.g., fix a 1-line mutated version of their own function or handle a new edge case test) + progressive hints → Pyodide verifies their edit + 1 fresh check → unlocks `Verified`.
5. **`VerifiedPanel.tsx` + Exportable Ownership Receipt**:
   - Displays verified concepts, dissection results, and remediated gaps.
   - Includes a clean **Ownership Receipt** modal/copyable JSON-or-Markdown summary showing what an instructor receives, plus a working `Submit assignment` action that persists completion and updates Blind Spots / Calendar.

**Milestone Check:** A student can complete either assignment from clear space → Build (with or without visual dry-run) → Dissect (all 3 interactive modes) → Remediate (actual code fix verified by Pyodide) → Verified + Ownership Receipt.

---

### Phase 6: Wired `Blind Spots`, Playable `Skill Puzzles`, & `Study Calendar`
**Goal:** Close the post-assessment loop so every view reacts to real student activity.

1. **`BlindSpotsView.tsx`**:
   - Driven live by `storage.ts` (updates immediately when Dissect flags a gap or Remediation/Puzzles improve a concept).
   - **"View exact code examples"** opens a clean modal showing the student's own saved code snippet with the problematic line highlighted.
   - **"Practice 2-min puzzle"** navigates directly to `Skill Puzzles` and opens the matching micro-game.
   - **"View learning history"** shows completed assignments and their Ownership Receipts.
2. **`PuzzlesView.tsx` + `PuzzlePlayerModal.tsx` (`src/data/puzzles.ts`)**:
   - Working filter pills (`Recommended` based on active Blind Spots, `All concepts`, `Under 3 min`).
   - 6 playable **zero-typing** micro-games (60–120s each, 0 tokens) built strictly on the 3 fixed templates:
     1. *Pointer trace* (`NodePointerVisualizer` — click-to-trace through 3 nodes)
     2. *Null path* (`CodeEditorEngine` Pinpoint — click the first unsafe line)
     3. *Index boundary* (`ArrayLoopStepper` — adjust start/end/comparison operator)
     4. *Fix the base case* (`CodeEditorEngine` — pick the missing stop condition & watch trace stop)
     5. *Predict the output* (`ArrayLoopStepper` / trace — predict final value with instant visual replay)
     6. *Choose the invariant* (`CodeEditorEngine` — match the invariant to the highlighted loop)
   - Completing a puzzle gently updates the related Blind Spot's trend (`Needs focus → Improving`) with no streaks or penalties.
3. **`CalendarView.tsx`**:
   - Working prev/next month navigation and clickable dates to add/edit study reminders or upcoming assessments.
   - Header notification bell popover showing upcoming assessments/reviews.
   - **"Start 5-min review"** launches a targeted 2-puzzle burst pulled from the student's active Blind Spots.

**Milestone Check:** Failing a Dissect check in `Workspace` adds/updates a Blind Spot with the student's code snippet → clicking `Practice 2-min puzzle` launches the playable micro-game → completing it updates the Blind Spot trend → `Start 5-min review` from `Calendar` launches a targeted burst.

---

### Phase 7: Polish, Verification & End-to-End QA
1. **Typecheck & Build**: Run `npx tsc --noEmit` and `pnpm build` with zero errors.
2. **End-to-End Browser Verification**:
   - Test both assignments through `Build → Dissect → Remediate → Verified` in the live preview.
   - Verify Pyodide cold-start UX, infinite-loop protection, and `sys.settrace()` accuracy.
   - Verify token-budget behavior in both fallback mode (0 API calls) and LLM mode (1 batched Dissect call + optional stateless Socratic micro-call).
   - Verify `localStorage` persistence across page reloads.


---
---

# v2 Redesign — Guided Walkthrough Workspace (research-backed)

> Phases 1–7 above shipped a working first version. User testing showed the workspace was **cluttered and gave no clear objective**, and it felt like "ChatGPT in a sidebar". v2 rebuilds the **Workspace UX** around step-based tutoring and a guided debugging walkthrough of the student's own code. Blind Spots, Puzzles, Calendar, Pyodide, and aiService stay as they are unless noted.
>
> Research basis: VanLehn 2011 (step-based ITS ≈ human tutoring), Margulieux et al. (subgoal labels), Sentance & Waite (PRIMM), Sorva / Naps (visualization engagement), hypothesis-driven debugging studies, Becker (enhanced error messages), Ericson (Parsons problems), Liffiton et al. 2023 (CodeHelp guardrails), and Sweller (split-attention / CLT).

## Locked Design Decisions

| # | Decision |
|---|---|
| Learner | CS1/CS2 novices by default. A **Guide: On / Light** toggle gives experienced coders a fast path. Everyone still passes the ownership gate. |
| Layout | **2 zones.** Left = context panel that switches mode (Task Card → Walkthrough → Ownership checks → Verified). Right = editor with inline annotations. The console becomes per-test chips inside the editor. The permanent chat panel is removed. |
| Objective | A persistent **Task Card** per step: Goal (1 sentence) · concrete example drawn visually (input → expected output) · **"Done when"** checklist tied to that step's tests · "Full brief" link. |
| Starter code | Signatures + docstring with example + `# your code here`. **No pre-written buggy logic.** The `Node` class is given. |
| Steps | 1 step = 1 subgoal + its own tests + its own code region. **BST:** empty tree sets root → attach one level → attach at any depth + ignore duplicates → `contains()`. **Binary search:** inclusive bounds → shrink past mid → edge cases. |
| Run results | All tests run, but only the **current step's** tests count as pass/fail. Future steps show grey "not started yet". |
| Expected state | A **hidden reference solution** runs in Pyodide next to the student's code (0 tokens). The data structure is snapshotted after every operation, and the first differing operation = **divergence**. The student's trace for that call gives the exact line. |
| On failure | **Guided Walkthrough:** ① Expected vs Actual visual diff → ② **Predict** (pick which of 3 rendered results *your* code produces) → ③ **Step through your trace** with a manual scrubber (◀ / ▶ / "Jump to where it went wrong"), synced with the editor line highlight + live visual + variable pills → ④ **Hypothesis** (authored multiple-choice misconceptions, 0 tokens; optional "Something else" free text = 1 tiny LLM call) → ⑤ the editor unlocks with the line highlighted and the student fixes it → re-run shows the updated diff. |
| Crashes | Runtime errors (AttributeError, IndexError, infinite loop) get a plain-language message pinned inline at the crash line, then the same walkthrough (divergence = crash frame). Syntax errors get only the inline message. |
| Escalation | Per-step attempt counter: attempts 1–2 = walkthrough + hypothesis. Attempt 3 = targeted conceptual hint at the line. Attempt 4+ = **Parsons fallback** (reorder the correct lines for that block, with 1–2 distractors). Never a copy-paste answer. |
| On pass | The step chip turns green, the card shows a 1-line "Why this works" tied to their line, and a **1-tap self-explanation** (click the line that does X) runs before the next step unlocks. |
| Binary search visual | An array strip with low/mid/high per iteration. Expected vs Actual = the two interval sequences side by side, with the first differing iteration highlighted. Infinite loops get a "stuck here" badge. |
| Stages | The Build/Dissect/Remediate/Verified stepper is removed. Progress reads **"Step 2 of 4 · Attach one level"**. When all tests pass, there's one gate: **"All tests pass — now prove you own it (3 quick checks)"**. |
| AI chat | A small **"Ask about this"** popover on the walkthrough and on each inline error, prefilled with the step, failing test, and line. Guardrailed, never gives code. |

## Target Flow

```mermaid
flowchart LR
    A["Task Card"] --> B["Write code"]
    B --> C["Run"]
    C -->|"step passes"| D["Why-this-works + 1-tap self-explain"]
    D --> A2["Next step Task Card"]
    C -->|"step fails / crashes"| W1["Expected vs Actual"]
    W1 --> W2["Predict your result"]
    W2 --> W3["Step through your trace to divergence"]
    W3 --> W4["Pick hypothesis"]
    W4 --> W5["Fix it yourself"]
    W5 --> C
    A2 -->|"all steps pass"| G["Ownership gate: 3 quick checks"]
    G --> V["Verified + Receipt"]
```

## v2 Phases

### Phase 8: Assignment Data Model v2
1. Extend `Assignment` / `RoadmapStep` types with: `goal`, `example` (visual input → expected output), `doneWhen[]` (each mapped to a test id), `codeRegion` hint, `whyItWorks`, `selfExplain` (prompt + valid-line regex), `misconceptions[]` (id, label, matching rule / divergence signature, explanation), `conceptHint`, `parsons` (correct lines + distractors), and `referenceSolution` (hidden).
2. Rewrite [bst.ts](src/data/assignments/bst.ts) and [binarySearch.ts](src/data/assignments/binarySearch.ts) with the new step breakdown, clean starter code (no buggy logic), and per-step tests.
3. Add a per-step `snapshotProbe` (Python) that serializes the data structure after each operation: a tree as nested `[value, left, right]`, binary search as an `[low, mid, high]` list per iteration.

### Phase 9: Divergence Engine (Pyodide, 0 tokens)
1. Extend [pyodideRunner.ts](src/services/pyodideRunner.ts): for the earliest failing test in the current step, run **student + reference** under the probe and collect per-operation snapshots plus the student's line trace (with per-frame locals) for that call.
2. Compute `Divergence { operationIndex, expectedSnapshot, actualSnapshot, divergenceFrameIndex, line, kind: "wrong-state" | "crash" | "infinite-loop" | "syntax" }`.
3. Plain-language exception translator (AttributeError on None, IndexError, step-limit hit, NameError, etc.) → inline message.
4. Match the divergence against the step's `misconceptions[]` to choose the correct hypothesis option and two distractors.

### Phase 10: Layout & Task Card
1. Replace `Header` stepper + `Roadmap` + right `Mentor` with a slim top bar (assignment selector · "Step N of M · title" progress dots · Run) and a **left context panel** (~380px).
2. **Task Card:** goal, visual example (reuse `NodePointerVisualizer` / `ArrayLoopStepper` in static display mode), "Done when" checklist that live-updates from test results, Guide On/Light toggle, and a "Full brief" modal.
3. Editor: per-test result chips (current step = pass/fail, future steps = grey), inline error lens annotations at the line, and a region highlight for the current step.

### Phase 11: Guided Walkthrough Panel
1. Panel with 5 sub-steps and a mini progress indicator: Expected vs Actual → Predict → Step through → Hypothesis → Fix.
2. **Expected vs Actual:** two side-by-side renders (tree diff with mismatched nodes in red, missing nodes as dashed ghosts; for arrays, iteration rows with the first differing row highlighted).
3. **Predict:** 3 rendered candidates (actual / expected / distractor). Grading is local.
4. **Trace scrubber:** ◀ / ▶ / Jump-to-divergence. Each frame drives the editor line highlight + variable pills + a live partial structure render.
5. **Hypothesis:** multiple-choice misconceptions + an optional "Something else" free-text field (1 guardrailed LLM call, deterministic fallback).
6. **Fix:** the editor focuses the divergence line with an inline tag and Run is emphasized. On re-run, the panel shows the updated diff, or a success state.
7. Escalation ladder: attempt counter per step → concept hint (attempt 3) → **Parsons fallback** component (drag or tap-to-order lines, 0 tokens) at attempt 4+.

### Phase 12: Pass Moments, Ownership Gate & Ask Popover
1. Step pass: green chip, "Why this works", then a 1-tap self-explain line click before the next step unlocks. A miss is logged softly to Blind Spots.
2. When all steps pass: the left panel shows the **Ownership gate** card. The existing Dissect checks (Play Computer / Pinpoint / What-If) are reused but restyled to fit the 2-zone layout, and the "Remediate" path reuses the walkthrough components.
3. "Ask about this" popover replaces `BuildMentor` chat, prefilled with context and calling `askSocraticMentor`.
4. Remove the stage stepper, the token badge from the main bar (move it into the settings modal), and the old `Roadmap` / `BuildMentor` / `DissectPanel` / `RemediatePanel` files once they're replaced.

### Phase 13: Verify
1. `tsc --noEmit` + `vite build`.
2. Manual browser QA of these scenarios: blank starter → step 1 pass; wrong-state bug (reassigning `current` without attaching) → walkthrough pinpoints the loop line; crash (`None.left`) → plain-language inline message + walkthrough; binary search infinite loop → "stuck here" badge; 4 failed attempts → Parsons fallback; all pass → ownership gate → Verified receipt; Guide Light mode.
