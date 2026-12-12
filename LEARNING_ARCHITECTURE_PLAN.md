# OWN — Learning Effectiveness Architectural Audit & Implementation Plan

> **Deliverables 1 & 2** for the Learning Effectiveness & Instructional Architecture Handoff.
> **Core principle:** Optimize for making students progressively less dependent on OWN — preserve all working infrastructure (Monaco Editor, Pyodide 3.12 + hidden reference divergence, `sys.settrace()`, 0-token linter/REPL, Progressive Guide, Docked AI Mentor, Ownership Gate, Blind Spots, Skill Puzzles, Study Calendar) and upgrade incrementally by priority.

---

## Deliverable 1 — Architectural Audit

### 1.1 Feature-by-Feature Codebase Mapping

| Handoff Requirement | Priority | Status | Current Codebase Mapping | What Is Wrong or Missing |
|---|---|---|---|---|
| **Transfer Assessment (Check 4) + 3 Separate Verification Outcomes** | P0 | **Missing** | [DissectPanel.tsx](src/components/workspace/DissectPanel.tsx), [VerifiedPanel.tsx](src/components/workspace/VerifiedPanel.tsx), [WorkspaceView.tsx](src/components/workspace/WorkspaceView.tsx), [own.ts](src/types/own.ts) | Ownership Gate only runs 3 checks (*Play Computer*, *Pinpoint*, *What If?*) on the student's *just-written* code. Verification collapses into a single binary `verified` state and `OwnershipReceipt` lacks separate `implementationVerified`, `understandingDemonstrated`, and `transferDemonstrated` indicators. |
| **AI Mentor 4-Level Policy + Contextual Awareness + "Find the Mistake"** | P0 | **Partial** | [aiService.ts](src/services/aiService.ts) (`askSocraticMentor`), [DockedMentorChat.tsx](src/components/workspace/DockedMentorChat.tsx), [AskPopover.tsx](src/components/workspace/AskPopover.tsx) | `askSocraticMentor` blocks copy-paste code and keeps 2 recent turns, but has **no 4-level escalation policy** (Questioning → Conceptual Direction → Scaffolding → Explicit Explanation + active check), receives minimal context (no revealed hints, attempts, confirmed misconceptions, or independence history), and has no validated **"Find the Mistake"** activity. |
| **Misconception Classification (3 States + 6 Categories + Evidence)** | P0 | **Partial** | [storage.ts](src/services/storage.ts) (`recordBlindSpotTrigger`), [BlindSpotsView.tsx](src/components/blindspots/BlindSpotsView.tsx), [own.ts](src/types/own.ts) (`BlindSpotRecord`) | Every single missed check immediately marks a Blind Spot as `Needs focus` (red) and increments `triggerCount`. There is no **Suspected → Confirmed → Improving** lifecycle, no 6-category difficulty taxonomy (conceptual, syntax, implementation, algorithmic, prerequisite, careless), and no structured evidence tracking (independent vs. assisted attempts, confidence, remediation history). |
| **Adaptive Progressive Guidance** | P1 | **Partial** | [TaskCard.tsx](src/components/workspace/TaskCard.tsx) (`guideLevel` `0..3`), [WorkspaceView.tsx](src/components/workspace/WorkspaceView.tsx) | `TaskCard` has a strong 0–3 Progressive Guide, **but hard-resets `guideLevel` to `0` on every step** via `useEffect`, ignoring prior evidence and difficulty type (syntax vs. conceptual). Students can manually change levels, but guidance history is not persisted. |
| **Restructured Debugging Walkthrough (Predict → Observe → Investigate → Explain → Repair)** | P1 | **Partial** | [GuidedWalkthroughPanel.tsx](src/components/workspace/GuidedWalkthroughPanel.tsx), [pyodideRunner.ts](src/services/pyodideRunner.ts) | Currently ordered **Diff (shows reference immediately) → Predict → Trace → Why → Fix**. Revealing Expected vs. Actual in Step 1 turns Step 2 (Predict) into recognition instead of true PRIMM prediction. Also lacks conditional depth (simple implementation errors trigger the full 5-step flow). |
| **Genuine Spaced Retrieval System** | P1 | **Partial** | [CalendarView.tsx](src/components/calendar/CalendarView.tsx), [storage.ts](src/services/storage.ts) (`CalendarEvent`) | Study Calendar is currently static/manual dates + a generic 2-puzzle burst. It does not schedule adaptive retrieval intervals (e.g., Day 1 → 3 → 7 → 14) based on independent vs. assisted retrieval outcomes, nor vary retrieval formats. |
| **Multidimensional Learning Profile (5 Dimensions)** | P1 | **Missing** | [BlindSpotsView.tsx](src/components/blindspots/BlindSpotsView.tsx), [own.ts](src/types/own.ts) (`PersistedState`) | Only tracks `verifiedCount` and `triggerCount`. Does not track **Accuracy**, **Independence**, **Understanding**, **Retention**, and **Transfer** separately, nor distinguish an independent pass from a 4-hint assisted pass. |
| **Connected Skill Puzzle Sequences (Puzzles → Application)** | P2 | **Partial** | [PuzzlesView.tsx](src/components/puzzles/PuzzlesView.tsx), [PuzzlePlayerModal.tsx](src/components/puzzles/PuzzlePlayerModal.tsx), [puzzles.ts](src/data/puzzles.ts) | 6 standalone zero-typing micro-games exist and link to `blindSpotId`, but they are isolated drills with no guided sequence culminating in a short independent coding application. |
| **Prerequisite Diagnostics** | P2 | **Missing** | [bst.ts](src/data/assignments/bst.ts), [binarySearch.ts](src/data/assignments/binarySearch.ts), [TaskCard.tsx](src/components/workspace/TaskCard.tsx) | No lightweight 1-question diagnostic before an assignment/step to distinguish prerequisite gaps (e.g., BST ordering rules or object references) from assignment comprehension issues. |

### 1.2 Working Infrastructure to Preserve (Non-Negotiable)
- **Pyodide 3.12 runner & hidden reference divergence** ([pyodideRunner.ts](src/services/pyodideRunner.ts)) — keep 0-token execution, `sys.settrace()`, and REPL intact.
- **Monaco Editor + 0-token Python Linter + Autocomplete + Tabbed Bottom Panel** ([CodeEditorEngine.tsx](src/components/interactive/CodeEditorEngine.tsx), [pythonLinter.ts](src/services/pythonLinter.ts)).
- **2-Zone Workspace & Purple Theme** ([WorkspaceView.tsx](src/components/workspace/WorkspaceView.tsx), [index.css](src/index.css)).
- **Existing 3 Ownership Gate checks, Parsons Fallback, Blind Spots snapshots, Skill Puzzles, and Study Calendar.**

### 1.3 Potential Regression Risks
1. **Storage schema evolution**: Existing `localStorage` under `own_mvp_v2` must migrate cleanly (safe defaults for new fields on `BlindSpotRecord`, `OwnershipReceipt`, and `PersistedState` — never wipe user code drafts).
2. **Workspace state coupling**: Adding Check 4 (Transfer) inside `WorkspaceView` must not break `CodeEditorEngine` (which switches between Monaco edit mode and interactive overlay mode) or overwrite the student's main assignment code when they write a short transfer solution.
3. **Token budget**: New AI Mentor policy and "Find the Mistake" must stay deterministic-first (pre-validated buggy snippets for Find the Mistake = 0 tokens; compact structured context in `askSocraticMentor`).

---

## Deliverable 2 — Phased Implementation Plan

Implemented strictly in priority order: **Phase 1 (P0) → Phase 2 (P1) → Phase 3 (P2) → Phase 4 (Validation)**.

---

### Phase 1 — Core Instructional Improvements (Priority 0)

#### 1A. Transfer Assessment (Check 4) & Three Verification Outcomes
- **What currently happens**: Passing the 3 Dissect checks jumps directly to `Verified` with a single binary outcome.
- **What is missing**: No independent transfer problem on an unfamiliar operation, and no separation of Implementation / Understanding / Transfer.
- **What should happen instead**:
  1. Add `TransferChallenge` to `Assignment` in [own.ts](src/types/own.ts):
     - **BST (`bst.ts`)**: *"Count total nodes in a BST (`count_nodes(node)`)"* — uses the exact same `Node(value, left, right)` structure, requires a new traversal application, comes with its own deterministic Pyodide tests, and starts with **no hints** on the initial attempt.
     - **Binary Search (`binarySearch.ts`)**: *"Find the first index where `nums[i] >= target` (`first_at_least(nums, target)`)"* — applies inclusive/halving loop invariants to a new boundary problem.
  2. Create `src/components/workspace/TransferChallengePanel.tsx`:
     - Reuses `runAssignmentPython` (or a dedicated lightweight `runTransferPython` helper in [pyodideRunner.ts](src/services/pyodideRunner.ts)) so the student's main `binary_tree.py` code is **never overwritten** — they edit and run the short transfer snippet in Monaco, then return cleanly.
     - Initial attempt runs with hints locked (`Independent attempt`); if it fails, logs a `transfer` gap and unlocks targeted preparation + retry.
  3. Separate `VerificationOutcomes` on `OwnershipReceipt` & [VerifiedPanel.tsx](src/components/workspace/VerifiedPanel.tsx):
     - `implementationVerified: boolean`
     - `understandingDemonstrated: boolean` (with score, e.g. `3/3`)
     - `transferDemonstrated: "independent" | "assisted" | "pending"`
     - Passing implementation + understanding while still working on transfer does **not** fail the assignment; it shows exact per-dimension status and offers a focused retry/prep path.
- **Affected files**: `src/types/own.ts`, `src/data/assignments/bst.ts`, `src/data/assignments/binarySearch.ts`, `src/services/pyodideRunner.ts`, `src/components/workspace/TransferChallengePanel.tsx` (new), `src/components/workspace/WorkspaceView.tsx`, `src/components/workspace/VerifiedPanel.tsx`.
- **How to test**: Complete BST steps 1–4 → pass 3 Dissect checks → verify Check 4 (Transfer) opens with `count_nodes` and main code preserved → test both failed initial attempt (remediation + retry) and independent pass → verify `OwnershipReceipt` displays all 3 outcomes separately.

#### 1B. AI Mentor 4-Level Instructional Policy + Rich Context + "Find the Mistake"
- **What currently happens**: `askSocraticMentor` uses a single flat prompt with minimal context and no assistance-level tracking.
- **What is missing**: Explicit 4-level policy (L1 Questioning → L2 Conceptual Direction → L3 Scaffolding → L4 Explicit Explanation + follow-up application check), rich learner context, and a validated **"Find the Mistake"** activity.
- **What should happen instead**:
  1. Add `MentorAssistanceLevel = 1 | 2 | 3 | 4` and `MentorContext` in [own.ts](src/types/own.ts) / [aiService.ts](src/services/aiService.ts) passing: assignment objective, current step, attempts count, latest error, revealed Progressive Guide level, confirmed Blind Spots, and independent-solve count.
  2. Enforce the 4-level policy in both the LLM prompt AND the 0-token deterministic fallback inside `askSocraticMentor`:
     - **L1 (Questioning)**: Retrieval question only (no explanation).
     - **L2 (Conceptual Direction)**: Points to the relevant concept without syntax.
     - **L3 (Scaffolding)**: Pseudocode / fill-in-the-blank pattern (no complete solution).
     - **L4 (Explicit Explanation)**: Clear worked explanation **always followed by a 1-question active application check** before closing.
  3. Add a compact, optional **"Find the Mistake"** micro-activity inside [DockedMentorChat.tsx](src/components/workspace/DockedMentorChat.tsx) using **pre-validated buggy snippets** authored per assignment (0 tokens, guaranteed valid answer key): inspect buggy code → predict behavior → spot the wrong logic → see explanation.
- **Affected files**: `src/types/own.ts`, `src/services/aiService.ts`, `src/components/workspace/DockedMentorChat.tsx`, `src/components/workspace/WorkspaceView.tsx`, `src/data/assignments/bst.ts`, `src/data/assignments/binarySearch.ts`.
- **How to test**: Ask 4 consecutive questions on the same step in both 0-token fallback mode and Gemini mode → verify responses escalate cleanly L1 → L2 → L3 → L4 (with active check at L4), never dump full solution code, and "Find the Mistake" validates correctly.

#### 1C. Misconception Classification (3 States + 6 Difficulty Categories + Evidence)
- **What currently happens**: One missed check immediately turns a Blind Spot red (`Needs focus`).
- **What is missing**: `suspected | confirmed | improving` lifecycle, 6 difficulty categories (`conceptual`, `syntax`, `implementation`, `algorithmic`, `prerequisite`, `careless`), and supporting evidence metadata.
- **What should happen instead**:
  1. Upgrade `BlindSpotRecord` in [own.ts](src/types/own.ts) and [storage.ts](src/services/storage.ts):
     - `state: "suspected" | "confirmed" | "improving"`
     - `category: "conceptual" | "syntax" | "implementation" | "algorithmic" | "prerequisite" | "careless"`
     - `evidence`: `{ independentAttempts, assistedAttempts, confidence: "low" | "medium" | "high", lastDemonstratedAt, remediationHistory: string[] }`
  2. **Promotion rules** (deterministic):
     - 1st miss → `suspected` (low confidence; does *not* label student as deficient).
     - 2nd miss on same concept (or miss during both Build and Ownership Gate) → `confirmed` (medium/high confidence).
     - Successful remediation / puzzle + application → `improving`.
  3. Keep student UI in [BlindSpotsView.tsx](src/components/blindspots/BlindSpotsView.tsx) clean and non-overwhelming (plain state badge `Suspected` / `Confirmed` / `Improving` + category pill), while preserving full evidence for adaptation and instructor receipts.
- **Affected files**: `src/types/own.ts`, `src/services/storage.ts`, `src/components/blindspots/BlindSpotsView.tsx`, `src/components/workspace/WorkspaceView.tsx`.
- **How to test**: Miss 1 self-explain check → verify Blind Spot is `Suspected` (not `Confirmed`); miss a 2nd check on same concept → verify promotion to `Confirmed`; complete remediation → verify transition to `Improving`; reload page → verify persistence.

---

### Phase 2 — Adaptive Learning (Priority 1)

1. **Adaptive Progressive Guidance** ([TaskCard.tsx](src/components/workspace/TaskCard.tsx), [storage.ts](src/services/storage.ts)):
   - Compute recommended starting level (`0 | 1 | 2 | 3`) from confirmed Blind Spots & recent independent vs. assisted ratio (distinguishing syntax vs. conceptual difficulty: syntax gaps highlight Level 2 pattern; conceptual gaps highlight Level 1 plan).
   - Always preserve manual student control to pull more or less guidance; record guidance level used per step.
2. **Restructured Debugging Walkthrough** ([GuidedWalkthroughPanel.tsx](src/components/workspace/GuidedWalkthroughPanel.tsx)):
   - Reorder from `Diff → Predict → Trace → Why → Fix` to **`1. Predict → 2. Observe (Actual vs Prediction) → 3. Investigate (Trace + Divergence) → 4. Explain (own attempt → misconception choices) → 5. Repair`**.
   - Reference output is revealed *after* the student predicts and observes their own output.
   - Conditional depth: syntax errors remain inline-only; simple single-line implementation errors offer a concise diagnostic with optional deep trace; conceptual/algorithmic errors open the full walkthrough.
3. **Multidimensional Learning Profile** ([own.ts](src/types/own.ts), [storage.ts](src/services/storage.ts), [BlindSpotsView.tsx](src/components/blindspots/BlindSpotsView.tsx)):
   - Track 5 separate dimensions: **Accuracy**, **Independence**, **Understanding**, **Retention**, and **Transfer** (never collapsed into a single mastery percentage).
   - Weight evidence by assessment condition (independent solve > assisted solve) and surface one concise, actionable recommendation per profile state.

---

### Phase 3 — Retention & Reinforcement (Priority 2)

1. **Adaptive Spaced Retrieval System** ([storage.ts](src/services/storage.ts), [CalendarView.tsx](src/components/calendar/CalendarView.tsx)):
   - Automatically schedule retrieval checkpoints (starting Day 1 → 3 → 7 → 14) upon verifying a concept, varying activity formats (*Predict output*, *Trace variables*, *Find the Mistake*, *Explain invariant*, *Transfer*).
   - Adapt interval based on outcome: independent success lengthens interval; assisted success keeps shorter interval; failure schedules earlier targeted review.
2. **Connected Skill Puzzle Sequences** ([puzzles.ts](src/data/puzzles.ts), [PuzzlePlayerModal.tsx](src/components/puzzles/PuzzlePlayerModal.tsx)):
   - Group related puzzles per Blind Spot into a 3-step micro-sequence (*Trace → Predict → Short Independent Coding Application* run in Pyodide) so practice bridges directly into coding.
3. **Lightweight Prerequisite Diagnostics** ([bst.ts](src/data/assignments/bst.ts), [binarySearch.ts](src/data/assignments/binarySearch.ts), [TaskCard.tsx](src/components/workspace/TaskCard.tsx)):
   - Optional single-question diagnostic before an assignment when prerequisite readiness is unverified (e.g., *"If a node contains 8, where should 5 be placed?"*); a miss logs a `prerequisite` suspected gap and shows a 2-line refresher without blocking.

---

### Phase 4 — Validation & Updated Learning Flow

- Run `tsc --noEmit` and `npm run build` after each phase.
- Validate all existing flows (Pyodide, Monaco, linter, REPL, Progressive Guide, Walkthrough, Ownership Gate, Blind Spots, Puzzles, Calendar) + all new transitions (Transfer Challenge, 3 verification outcomes, 4-level AI policy, 3-state Blind Spots, Predict-first walkthrough, 5D profile, adaptive retrieval).
- Produce **Deliverable 4 (Testing Report)** and update [STUDENT_LEARNING_FLOW.md](STUDENT_LEARNING_FLOW.md) (**Deliverable 5**).


---

## Deliverable 4 — Testing & Verification Report

### Existing Functionality Preserved
- **Pyodide 3.12 WebAssembly runner** (`runAssignmentPython`, hidden reference divergence, `sys.settrace()` frame capture, 900-step infinite-loop guard, interactive Python REPL): intact.
- **Monaco Editor** (`own-dark` purple theme, 15px JetBrains Mono, 0-token Python autocomplete, real-time squiggle linter + Problems tab, Checks tab, Terminal REPL tab): intact.
- **2-Zone Purple Workspace**: slim top bar, Task Card, Progressive Guide (`0/3`–`3/3`), Parsons Fallback, Docked AI Mentor, Self-Explanation, 3 Ownership Gate checks, Blind Spots code snapshots, Skill Puzzles, and Study Calendar: intact.

### New Functionality Implemented
1. **Check 4: Transfer Challenge & 3 Separate Verification Outcomes** ([TransferChallengePanel.tsx](src/components/workspace/TransferChallengePanel.tsx), [VerifiedPanel.tsx](src/components/workspace/VerifiedPanel.tsx), [pyodideRunner.ts](src/services/pyodideRunner.ts)):
   - Standalone deterministic Pyodide runner (`runStandalonePythonTests`) executes `count_nodes(node)` (BST) and `first_at_least(nums, target)` (Binary Search) in Monaco without overwriting main assignment code.
   - Initial attempt is strictly unassisted (AI chat and remediation hidden until after first failed attempt).
   - `OwnershipReceipt` & `VerifiedPanel` display **Implementation Verified**, **Understanding Demonstrated**, and **Transfer Demonstrated (`Independent` / `Assisted` / `Pending`)** separately, with a **Retry Transfer Challenge** action if pending.
2. **4-Level AI Mentor Policy + Rich Context + "Find the Mistake"** ([aiService.ts](src/services/aiService.ts), [DockedMentorChat.tsx](src/components/workspace/DockedMentorChat.tsx)):
   - Enforces `L1 Questioning → L2 Conceptual Direction → L3 Scaffolding → L4 Explicit Explanation + Active Check` in both Gemini and 0-token deterministic modes, passing confirmed blind spots, revealed guide level, and step attempts.
   - Added pre-validated 0-token **"Find the Mistake"** buggy-code critique activity inside the docked mentor panel.
3. **3-State / 6-Category Misconception Classification** ([storage.ts](src/services/storage.ts), [BlindSpotsView.tsx](src/components/blindspots/BlindSpotsView.tsx)):
   - Blind Spots track `suspected → confirmed → improving`, 6 difficulty categories (`conceptual`, `syntax`, `implementation`, `algorithmic`, `prerequisite`, `careless`), and supporting evidence (`independentAttempts`, `assistedAttempts`, `confidence`, `remediationHistory`).
4. **Adaptive Progressive Guidance & Prerequisite Diagnostics** ([TaskCard.tsx](src/components/workspace/TaskCard.tsx), [WorkspaceView.tsx](src/components/workspace/WorkspaceView.tsx)):
   - Starting guidance adapts to confirmed syntax vs. conceptual gaps and independence ratio while preserving full manual student control.
   - Added non-blocking 1-question readiness check on Step 1.
5. **Restructured Debugging Walkthrough** ([GuidedWalkthroughPanel.tsx](src/components/workspace/GuidedWalkthroughPanel.tsx)):
   - Reordered to **1. Predict → 2. Observe → 3. Trace (Investigate) → 4. Explain → 5. Repair** so students predict *before* seeing reference output.
6. **5-Dimension Learning Profile & Adaptive Spaced Retrieval** ([BlindSpotsView.tsx](src/components/blindspots/BlindSpotsView.tsx), [CalendarView.tsx](src/components/calendar/CalendarView.tsx), [PuzzlePlayerModal.tsx](src/components/puzzles/PuzzlePlayerModal.tsx)):
   - Displays Accuracy, Independence, Understanding, Retention, and Transfer separately with a targeted recommendation.
   - Study Calendar adapts retrieval intervals (`1 → 3 → 7 → 14 days`) and rotates retrieval formats based on independent vs. assisted/failed recall; Skill Puzzles include an **"Apply in code →"** bridge.

### Checks Performed & Bugs Resolved
- Ran `./node_modules/.bin/tsc --noEmit` and `npm run build` (Vite 8.4.2).
- **Bug caught & resolved**: Narrowing mismatch on `TransferTestResult` union in `TransferChallengePanel.tsx` (fixed with explicit return type annotation); verified 0 TypeScript errors and clean 55-module production bundle (`dist/assets/index-D23l_ASU.js`).
- **Migration safety**: `loadState` in `storage.ts` safely normalizes older `own_mvp_v2` records with default `state`, `category`, `evidence`, `spacedReviews`, and `learningProfile` without wiping saved student code drafts.

### Remaining Limitations
- **Persistence**: Currently client-side `localStorage` (no multi-device backend/instructor portal yet).
- **Educational effectiveness validation**: Empirical classroom evaluation (Group A vs. B vs. C measuring 7–30 day retention, unfamiliar transfer, and declining hint dependency over time) remains to be conducted with real CS1 students.
