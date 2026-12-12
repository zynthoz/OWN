# OWN — Updated Student Learning & Verification Flow (v3)

A step-by-step walkthrough of the end-to-end student experience in OWN on **CS101: Data Structures — Assignment 3: Binary Search Tree (`binary_tree.py`)**, reflecting the 9-stage instructional architecture:
**Diagnose → Attempt → Adaptive Scaffold → Predict-First Investigate → Repair → Explain → Verify → Transfer → Spaced Retain**.

---

## End-to-End Flow

```mermaid
flowchart TD
    Start["Open Assignment 3: Binary Search Tree"] --> Prereq["1. Diagnose: Optional 1-question Readiness Check (non-blocking)"]
    Prereq --> Task["2. Attempt: Task Card (Step N of 4) · Adaptive Guide Start (L0–L2)"]
    Task -->|"Need help?"| Scaf["3. Scaffold: Progressive Guide (L1 Plan → L2 Pattern → L3 Parsons) · 4-Level AI Mentor · Find the Mistake"]
    Scaf --> Code["Write Python in Monaco (autocomplete + 0-token linter + Python REPL)"]
    Task -->|"Try independently"| Code
    Code --> Run["Click Run (Pyodide 3.12 · 0 tokens)"]

    Run -->|"Syntax Error"| Syn["Inline plain-language error pinned at line (no walkthrough)"]
    Syn --> Code

    Run -->|"Step Fails / Crashes"| WT["4. Investigate: 1. Predict → 2. Observe Actual vs Target → 3. Synced Trace → 4. Explain → 5. Repair"]
    WT --> Code

    Run -->|"Step Passes"| Exp["6. Explain: 'Why this works' + 1-tap Self-Explanation line click"]
    Exp -->|"More steps?"| Task
    Exp -->|"All 4 steps pass"| Gate["7. Verify (Ownership Gate): Play Computer → Pinpoint → What If?"]

    Gate -->|"Any Check Missed"| Rem["Log Suspected/Confirmed Blind Spot → Adaptive Remediation Twist"]
    Rem -->|"Re-verify Fix"| Transfer
    Gate -->|"All 3 Retained"| Transfer["8. Transfer (Check 4): Unassisted count_nodes(node) in Monaco"]

    Transfer -->|"Passes Unassisted"| Receipt["3-Outcome Verification Summary: Impl ✓ · Understanding ✓ · Transfer (Independent)"]
    Transfer -->|"Fails First Try"| TrPrep["Unlock Transfer Prep → Retry (Assisted) or Continue (Transfer Pending)"]
    TrPrep --> Receipt

    Receipt --> Retain["9. Retain: Adaptive Spaced Retrieval (Day 1→3→7→14) + 5D Profile + Puzzle→Code Sequences"]
```

---

## Stage-by-Stage Student Experience

1. **Diagnose (Prerequisite Readiness Check)**:
   - On first opening BST, a compact 1-question check asks where `5` goes relative to `8`. A correct answer dismisses it; a miss shows a 2-line refresher and records a `suspected` (`prerequisite`) Blind Spot without blocking progress.
2. **Attempt & Adaptive Progressive Guidance**:
   - Students start in a clean Monaco editor with real Python autocomplete, live squiggle linting (`PROBLEMS` tab), and a working interactive Python 3.12 `TERMINAL` REPL.
   - Starting guidance adapts to confirmed Blind Spots and independence history (e.g., `Level 0` for independent students, `Level 1` for confirmed conceptual gaps, `Level 2` for confirmed syntax gaps), while the student retains full manual control (`0/3` → `1/3` Plain-English Plan → `2/3` Fill-in-the-Blank Python Pattern → `3/3` Parsons line-ordering).
3. **4-Level AI Mentor Policy & "Find the Mistake"**:
   - The docked AI Mentor bar follows a strict 4-level policy: **L1 Questioning → L2 Conceptual Direction → L3 Scaffolding → L4 Explicit Explanation + Active Check**, aware of attempts, confirmed blind spots, and revealed guide levels.
   - Students can also open **"Find the Mistake"** (0-token pre-validated buggy code critique) to practice spotting flawed AI-generated code.
4. **Predict-First Guided Debugging Walkthrough**:
   - When a step fails (and `Guide: On`), students **1. Predict** what their code produced *before* seeing the reference output → **2. Observe** their actual tree/array output (then compare to expected) → **3. Investigate** their synced `sys.settrace()` line trace and variables → **4. Explain** in their own words (or reveal common misconceptions) → **5. Repair** with escalation hints/Parsons if stuck.
   - Syntax errors remain lightweight inline messages only.
5. **Explain & Verify (Ownership Gate Checks 1–3)**:
   - Passing each step triggers a 1-tap self-explanation check. Passing all 4 steps unlocks the Ownership Gate (*Play Computer* → *Pinpoint* → *"What If?" Mutation*).
   - Missed checks log a **Suspected** (1st miss) or **Confirmed** (2nd+ miss) Blind Spot categorized by difficulty type (`conceptual`, `syntax`, `implementation`, `algorithmic`, `prerequisite`, `careless`) and launch targeted remediation.
6. **Transfer (Check 4) & 3 Separate Verification Outcomes**:
   - After Checks 1–3 (and any remediation), students face an unfamiliar **Transfer Challenge** (`count_nodes(node)` for BST; `first_at_least(nums, target)` for Binary Search) in Monaco with their main assignment code safely preserved.
   - Initial attempt is strictly unassisted (no hints or AI chat). Failing unlocks targeted transfer prep + retry, or lets them continue with Transfer marked `Pending` without losing their verified Implementation & Understanding.
   - The **Instructor Ownership Receipt** reports all 3 outcomes separately (**Implementation Verified**, **Understanding Demonstrated**, **Transfer Demonstrated**) plus max guide level used.
7. **Retain (5-Dimension Learning Profile + Adaptive Spaced Retrieval)**:
   - **Blind Spots & Profile** displays 5 independent dimensions (**Accuracy**, **Independence**, **Understanding**, **Retention**, **Transfer**) with a targeted next recommendation.
   - **Study Calendar** schedules adaptive spaced retrieval (`Day 1 → 3 → 7 → 14`) with rotating formats (`trace`, `predict`, `find-mistake`, `explain`, `transfer`); independent recall lengthens intervals, while rusty/failed recall pulls review closer.
   - **Skill Puzzles** connect passive zero-typing drills directly into coding via an **"Apply in code →"** bridge.
