import type {
  Assignment,
  DivergenceReport,
  ExecutionResult,
  LogicFeedbackItem,
  RoadmapStep,
  StructureSnapshot,
  TestRunResult,
  TraceFrame,
} from "../types/own";

interface PyodideInterface {
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: {
    set: (name: string, value: unknown) => void;
    get: (name: string) => unknown;
  };
}

declare global {
  interface Window {
    loadPyodide?: (opts?: { indexURL?: string }) => Promise<PyodideInterface>;
  }
}

const PYODIDE_VERSION = "v0.27.5";
const PYODIDE_INDEX_URL = `https://cdn.jsdelivr.net/pyodide/${PYODIDE_VERSION}/full/`;
const PYODIDE_SCRIPT_URL = `${PYODIDE_INDEX_URL}pyodide.js`;

let pyodidePromise: Promise<PyodideInterface> | null = null;
let pyodideReady = false;
let harnessInstalled = false;

export function isPyodideReady(): boolean {
  return pyodideReady;
}

function loadPyodideScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Pyodide requires a browser environment"));
  }
  if (window.loadPyodide) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PYODIDE_SCRIPT_URL}"]`,
    );
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Failed to load Pyodide script")));
      return;
    }
    const script = document.createElement("script");
    script.src = PYODIDE_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Pyodide script"));
    document.head.appendChild(script);
  });
}

export async function ensurePyodide(): Promise<PyodideInterface> {
  if (!pyodidePromise) {
    pyodidePromise = loadPyodideScript()
      .then(() => {
        if (!window.loadPyodide) {
          throw new Error("Pyodide loader unavailable on window");
        }
        return window.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
      })
      .then((py) => {
        pyodideReady = true;
        return py;
      })
      .catch((err) => {
        pyodidePromise = null;
        throw err;
      });
  }
  return pyodidePromise;
}

/**
 * Translates cryptic Python exceptions into clear, novice-friendly plain language (Becker, 2016).
 */
export function translatePythonError(raw: string): string {
  if (/infinite loop/i.test(raw)) {
    return "Your loop never stopped (hit the 900-step safety limit). A loop variable isn't moving toward the exit condition.";
  }
  if (/NoneType.*has no attribute '(\w+)'/i.test(raw)) {
    const attr = raw.match(/has no attribute '(\w+)'/i)?.[1] ?? "attribute";
    return `A variable is None here, so \`.${attr}\` doesn't exist. Check \`is None\` before reading \`.${attr}\`.`;
  }
  if (/IndexError/i.test(raw)) {
    return "Your index went past the start or end of the list. Remember valid indices stop at `len(nums) - 1`.";
  }
  if (/list indices must be integers.*not float/i.test(raw)) {
    return "Python `/` produces a float (e.g. `3.0`). Use integer floor division `//` for list indices.";
  }
  if (/NameError: name '(\w+)' is not defined/i.test(raw)) {
    const name = raw.match(/name '(\w+)'/i)?.[1] ?? "variable";
    return `\`${name}\` hasn't been defined yet on this path—check spelling or make sure it's initialized before use.`;
  }
  if (/IndentationError/i.test(raw)) {
    return "Indentation mismatch—make sure lines inside `if`, `else`, or `while` are aligned with 4 spaces.";
  }
  if (/SyntaxError/i.test(raw)) {
    return raw.replace(/^SyntaxError:\s*/i, "Syntax issue: ") + " (check colons `:`, parentheses, and indentation).";
  }
  return raw;
}

const PYTHON_HARNESS_V2 = `
import sys, io, json, traceback

def _own_safe_repr(val):
    try:
        if val is None or isinstance(val, (int, float, bool)):
            return repr(val)
        if isinstance(val, str):
            return repr(val[:24] + ("..." if len(val) > 24 else ""))
        if isinstance(val, (list, tuple)):
            items = [_own_safe_repr(x) for x in val[:6]]
            suffix = ", ..." if len(val) > 6 else ""
            return "[" + ", ".join(items) + suffix + "]"
        if hasattr(val, "value"):
            return f"Node({val.value})"
        return type(val).__name__
    except Exception:
        return "?"

def _own_ser_tree(node, depth=0):
    if node is None or depth > 6:
        return None
    if not hasattr(node, "value"):
        return None
    return [
        node.value,
        _own_ser_tree(getattr(node, "left", None), depth + 1),
        _own_ser_tree(getattr(node, "right", None), depth + 1),
    ]

def _own_probe_bs(fn, arr, target):
    iters = []
    seen = set()
    stuck = False
    steps = [0]
    last_key = [None]

    def tracer(frame, event, arg):
        if event == "line" and frame.f_code.co_filename == "<student>":
            steps[0] += 1
            if steps[0] > 400:
                raise RuntimeError("Execution stopped: possible infinite loop (>400 steps)")
            loc = frame.f_locals
            if "low" in loc and "high" in loc and "mid" in loc:
                low, mid, high = loc.get("low"), loc.get("mid"), loc.get("high")
                if isinstance(low, int) and isinstance(mid, int) and isinstance(high, int):
                    key = (low, mid, high)
                    if key != last_key[0]:
                        last_key[0] = key
                        is_repeat = key in seen
                        seen.add(key)
                        iters.append({
                            "iter": len(iters) + 1,
                            "low": low,
                            "mid": mid,
                            "high": high,
                            "stuck": is_repeat,
                        })
                        if len(iters) > 12:
                            raise RuntimeError("Execution stopped: possible infinite loop (repeating interval)")
        return tracer

    returned = None
    old_trace = sys.gettrace()
    try:
        sys.settrace(tracer)
        returned = fn(arr, target)
    except RuntimeError as e:
        if "infinite loop" in str(e).lower():
            stuck = True
            if iters:
                iters[-1]["stuck"] = True
        else:
            raise
    finally:
        sys.settrace(old_trace)

    if iters and returned is not None and not stuck:
        iters[-1]["returned"] = returned

    return {
        "kind": "array",
        "array": list(arr),
        "target": target,
        "iterations": iters[:8],
        "returned": returned if isinstance(returned, int) else None,
        "stuck": stuck,
    }

def _own_extract_student_line(tb):
    line = None
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == "<student>":
            line = tb.tb_lineno
        tb = tb.tb_next
    return line

def _own_run_probe(code_str, probe_str, filename="<student>"):
    ns = {"_own_ser_tree": _own_ser_tree, "_own_probe_bs": _own_probe_bs, "_own_snapshot": None}
    frames = []
    steps = [0]
    err_msg = None
    err_line = None
    is_infinite = False

    def capture(frame, event, arg):
        if event == "line" and frame.f_code.co_filename == filename:
            steps[0] += 1
            if steps[0] > 450:
                raise RuntimeError("Execution stopped: possible infinite loop (>450 steps)")
            if frame.f_code.co_name != "<module>" and len(frames) < 60:
                loc = {}
                for k, v in frame.f_locals.items():
                    if k == "self" or k.startswith("_"):
                        continue
                    loc[k] = _own_safe_repr(v)
                frames.append({
                    "step": len(frames) + 1,
                    "line": frame.f_lineno,
                    "func": frame.f_code.co_name,
                    "locals": loc,
                })
        return capture

    try:
        compiled = compile(code_str, filename, "exec")
        exec(compiled, ns)
        if filename == "<student>":
            sys.settrace(capture)
        exec(probe_str, ns)
    except Exception as e:
        err_msg = f"{type(e).__name__}: {e}"
        if "infinite loop" in err_msg.lower():
            is_infinite = True
        err_line = _own_extract_student_line(e.__traceback__)
    finally:
        sys.settrace(None)

    return {
        "snapshot": ns.get("_own_snapshot"),
        "frames": frames,
        "error": err_msg,
        "errorLine": err_line,
        "isInfinite": is_infinite,
    }

def _own_run_v2(student_code, ref_code, tests_json, trace_entry, active_step_probe):
    tests = json.loads(tests_json)
    result = {
        "ok": True,
        "syntaxError": None,
        "tests": [],
        "stdout": "",
        "trace": [],
        "probeStudent": None,
        "probeRef": None,
    }
    try:
        compiled = compile(student_code, "<student>", "exec")
    except SyntaxError as e:
        result["ok"] = False
        result["syntaxError"] = {"message": f"SyntaxError: {e.msg}", "line": e.lineno}
        return json.dumps(result)

    stdout_buf = io.StringIO()
    old_stdout = sys.stdout

    for t in tests:
        ns = {}
        steps = [0]
        def guard_trace(frame, event, arg):
            if event == "line" and frame.f_code.co_filename == "<student>":
                steps[0] += 1
                if steps[0] > 900:
                    raise RuntimeError("Execution stopped: possible infinite loop (>900 steps)")
            return guard_trace

        passed = False
        err_msg = None
        err_line = None
        try:
            sys.stdout = stdout_buf
            sys.settrace(guard_trace)
            exec(compiled, ns)
            exec(t["pythonTest"], ns)
            passed = True
        except AssertionError as e:
            err_msg = str(e) or "Assertion failed"
            err_line = _own_extract_student_line(e.__traceback__)
        except Exception as e:
            err_msg = f"{type(e).__name__}: {e}"
            err_line = _own_extract_student_line(e.__traceback__)
        finally:
            sys.settrace(None)
            sys.stdout = old_stdout

        result["tests"].append({
            "id": t["id"],
            "stepIndex": t["stepIndex"],
            "label": t["label"],
            "passed": passed,
            "error": err_msg,
            "errorLine": err_line,
            "blindSpotId": t.get("blindSpotId"),
        })

    # Capture trace for Ownership Gate's Play Computer
    if trace_entry:
        ns = {}
        frames = []
        steps = [0]
        def capture_trace(frame, event, arg):
            if event == "line" and frame.f_code.co_filename == "<student>":
                steps[0] += 1
                if steps[0] > 400:
                    raise RuntimeError("Trace step limit reached")
                if frame.f_code.co_name != "<module>" and len(frames) < 60:
                    loc = {}
                    for k, v in frame.f_locals.items():
                        if k == "self" or k.startswith("_"):
                            continue
                        loc[k] = _own_safe_repr(v)
                    frames.append({
                        "step": len(frames) + 1,
                        "line": frame.f_lineno,
                        "func": frame.f_code.co_name,
                        "locals": loc,
                    })
            return capture_trace
        try:
            sys.stdout = io.StringIO()
            exec(compiled, ns)
            sys.settrace(capture_trace)
            exec(trace_entry, ns)
        except Exception:
            pass
        finally:
            sys.settrace(None)
            sys.stdout = old_stdout
        result["trace"] = frames

    # Run 0-token divergence probe on student vs hidden reference solution for current step
    if active_step_probe:
        sys.stdout = io.StringIO()
        try:
            result["probeStudent"] = _own_run_probe(student_code, active_step_probe, "<student>")
            result["probeRef"] = _own_run_probe(ref_code, active_step_probe, "<reference>")
        finally:
            sys.stdout = old_stdout

    result["stdout"] = stdout_buf.getvalue()[:800]
    result["ok"] = all(t["passed"] for t in result["tests"])
    return json.dumps(result)
`;

function pickMatchedMisconception(
  step: RoadmapStep,
  code: string,
  rawError?: string,
): string {
  for (const m of step.misconceptions) {
    if (m.errorPattern && rawError && m.errorPattern.test(rawError)) {
      return m.id;
    }
  }
  for (const m of step.misconceptions) {
    if (m.codePattern) {
      const matched = m.codePattern.test(code);
      if (m.matchWhenAbsent ? !matched : matched) {
        return m.id;
      }
    }
  }
  return step.misconceptions[0]?.id ?? "";
}

function findRegionLine(code: string, pattern: RegExp): number {
  const lines = code.split("\n");
  const idx = lines.findIndex((l) => pattern.test(l));
  return idx >= 0 ? idx + 1 : 1;
}

export async function runAssignmentPython(
  code: string,
  assignment: Assignment,
  options?: {
    activeStepIndex?: number;
    extraTest?: { id: string; label: string; pythonTest: string; blindSpotId?: string };
  },
): Promise<ExecutionResult> {
  const py = await ensurePyodide();
  if (!harnessInstalled) {
    await py.runPythonAsync(PYTHON_HARNESS_V2);
    harnessInstalled = true;
  }

  const activeStepIndex = options?.activeStepIndex ?? 0;
  const activeStep = assignment.steps[activeStepIndex] ?? assignment.steps[0];
  const extraTest = options?.extraTest;

  const testPayload = [
    ...assignment.tests.map((t) => ({
      id: t.id,
      stepIndex: t.stepIndex,
      label: t.label,
      pythonTest: t.pythonTest,
      blindSpotId: t.blindSpotId,
    })),
    ...(extraTest
      ? [
          {
            id: extraTest.id,
            stepIndex: assignment.steps.length - 1,
            label: extraTest.label,
            pythonTest: extraTest.pythonTest,
            blindSpotId: extraTest.blindSpotId,
          },
        ]
      : []),
  ];

  py.globals.set("_own_code_arg", code);
  py.globals.set("_own_ref_arg", assignment.referenceSolution);
  py.globals.set("_own_tests_arg", JSON.stringify(testPayload));
  py.globals.set("_own_trace_arg", assignment.traceEntrypoint);
  py.globals.set("_own_probe_arg", activeStep?.snapshotProbe ?? "");

  const rawJson = (await py.runPythonAsync(
    `_own_run_v2(_own_code_arg, _own_ref_arg, _own_tests_arg, _own_trace_arg, _own_probe_arg)`,
  )) as string;

  const parsed = JSON.parse(rawJson) as {
    ok: boolean;
    syntaxError?: { message: string; line?: number } | null;
    tests: TestRunResult[];
    stdout: string;
    trace: TraceFrame[];
    probeStudent?: {
      snapshot: StructureSnapshot | null;
      frames: TraceFrame[];
      error: string | null;
      errorLine: number | null;
      isInfinite: boolean;
    } | null;
    probeRef?: {
      snapshot: StructureSnapshot | null;
    } | null;
  };

  if (parsed.syntaxError) {
    const plainMessage = translatePythonError(parsed.syntaxError.message);
    return {
      ok: false,
      syntaxError: {
        message: parsed.syntaxError.message,
        plainMessage,
        line: parsed.syntaxError.line,
      },
      tests: assignment.tests.map((t) => ({
        id: t.id,
        stepIndex: t.stepIndex,
        label: t.label,
        passed: false,
        error: parsed.syntaxError?.message,
        plainError: plainMessage,
        errorLine: parsed.syntaxError?.line,
        blindSpotId: t.blindSpotId,
      })),
      stdout: "",
      trace: [],
      feedback: [
        {
          kind: "warn",
          title: "SYNTAX CHECK",
          message: plainMessage,
          line: parsed.syntaxError.line,
        },
      ],
      divergence: null,
    };
  }

  // Enrich each failed test with plainError
  const tests: TestRunResult[] = parsed.tests.map((t) => ({
    ...t,
    plainError: t.error ? translatePythonError(t.error) : undefined,
  }));

  // Build 0-token DivergenceReport if any test in the CURRENT step failed
  const firstStepFail = tests.find((t) => t.stepIndex === activeStepIndex && !t.passed);
  let divergence: DivergenceReport | null = null;

  if (firstStepFail && activeStep) {
    const probeStudent = parsed.probeStudent;
    const probeRef = parsed.probeRef;
    const rawErr = probeStudent?.error ?? firstStepFail.error ?? "";
    const isInfinite = Boolean(
      probeStudent?.isInfinite ||
        (probeStudent?.snapshot?.kind === "array" && probeStudent.snapshot.stuck) ||
        /infinite loop/i.test(rawErr),
    );
    const isCrash = Boolean(
      !isInfinite &&
        (probeStudent?.error ||
          (firstStepFail.error &&
            /(AttributeError|IndexError|TypeError|NameError|ZeroDivisionError|RecursionError)/.test(
              firstStepFail.error,
            ))),
    );

    const frames = probeStudent?.frames ?? [];
    const fallbackLine = findRegionLine(code, activeStep.codeRegionPattern);
    const divergenceFrameIndex =
      frames.length > 0 ? frames.length - 1 : 0;
    const divergenceLine =
      probeStudent?.errorLine ??
      firstStepFail.errorLine ??
      frames[divergenceFrameIndex]?.line ??
      fallbackLine;

    const fallbackActual: StructureSnapshot =
      activeStep.example.snapshot.kind === "tree"
        ? { kind: "tree", root: null, label: "Empty / unchanged tree" }
        : activeStep.example.snapshot.kind === "array"
          ? {
              kind: "array",
              array: activeStep.example.snapshot.array,
              target: activeStep.example.snapshot.target,
              iterations: [],
              returned: -1,
              stuck: isInfinite,
            }
          : activeStep.example.snapshot.kind === "call-stack"
            ? {
                kind: "call-stack",
                label: "Actual execution",
                frames: [{ call: activeStep.probeInputLabel, depth: 0, returns: rawErr || "None" }],
                returned: rawErr || "None",
              }
            : {
                kind: "io-table",
                label: "Actual output",
                rows: [{ input: activeStep.probeInputLabel, output: rawErr || "None" }],
              };

    divergence = {
      kind: isInfinite ? "infinite-loop" : isCrash ? "crash" : "wrong-state",
      stepIndex: activeStepIndex,
      testId: firstStepFail.id,
      testLabel: firstStepFail.label,
      operationLabel: activeStep.probeInputLabel,
      expectedSnapshot: probeRef?.snapshot ?? activeStep.example.snapshot,
      actualSnapshot: probeStudent?.snapshot ?? fallbackActual,
      distractorSnapshot: activeStep.distractorSnapshot,
      plainError: rawErr ? translatePythonError(rawErr) : undefined,
      rawError: rawErr || undefined,
      divergenceLine,
      divergenceFrameIndex,
      frames,
      matchedMisconceptionId: pickMatchedMisconception(activeStep, code, rawErr),
    };
  }

  const feedback: LogicFeedbackItem[] = [];
  if (firstStepFail) {
    feedback.push({
      kind: "warn",
      title: "CHECK FAILED",
      message: firstStepFail.plainError ?? firstStepFail.label,
      line: divergence?.divergenceLine,
    });
  } else {
    feedback.push({
      kind: "pass",
      title: "STEP PASSED",
      message: activeStep.whyItWorks,
    });
  }

  return {
    ok: parsed.ok,
    tests,
    stdout: parsed.stdout,
    trace: parsed.trace,
    feedback,
    divergence,
  };
}

/**
 * Executes a single interactive Python REPL command in Pyodide with the student's current file
 * already loaded in scope — powers the VS Code-style Terminal tab (0 tokens).
 */
export async function runPythonReplCommand(
  studentCode: string,
  command: string,
): Promise<{ output: string; isError: boolean }> {
  const py = await ensurePyodide();
  if (!harnessInstalled) {
    await py.runPythonAsync(PYTHON_HARNESS_V2);
    harnessInstalled = true;
  }

  py.globals.set("_own_repl_file", studentCode);
  py.globals.set("_own_repl_cmd", command);

  const rawJson = (await py.runPythonAsync(`
import io, sys, json
_buf = io.StringIO()
_old = sys.stdout
_ns = {}
_out = ""
_is_err = False
try:
    sys.stdout = _buf
    exec(compile(_own_repl_file, "<student>", "exec"), _ns)
    try:
        _val = eval(compile(_own_repl_cmd, "<repl>", "eval"), _ns)
        _printed = _buf.getvalue()
        if _val is not None:
            _out = (_printed + repr(_val)).strip()
        else:
            _out = _printed.strip()
    except SyntaxError:
        exec(compile(_own_repl_cmd, "<repl>", "exec"), _ns)
        _out = _buf.getvalue().strip()
except Exception as _e:
    _is_err = True
    _out = f"{type(_e).__name__}: {_e}"
finally:
    sys.stdout = _old
json.dumps({"output": _out, "isError": _is_err})
`)) as string;

  const parsed = JSON.parse(rawJson) as { output: string; isError: boolean };
  return {
    output: parsed.isError ? translatePythonError(parsed.output) : parsed.output,
    isError: parsed.isError,
  };
}

/**
 * Runs deterministic Pyodide unit tests for a standalone Transfer Challenge or Puzzle Application (0 tokens).
 */
export async function runStandalonePythonTests(
  code: string,
  tests: { id: string; label: string; pythonTest: string }[],
): Promise<{
  ok: boolean;
  syntaxError?: string;
  results: { id: string; label: string; passed: boolean; error?: string }[];
}> {
  const py = await ensurePyodide();
  if (!harnessInstalled) {
    await py.runPythonAsync(PYTHON_HARNESS_V2);
    harnessInstalled = true;
  }
  py.globals.set("_own_tr_code", code);
  py.globals.set("_own_tr_tests", JSON.stringify(tests));

  const raw = (await py.runPythonAsync(`
import sys, json
_tests = json.loads(_own_tr_tests)
_out = {"ok": True, "syntaxError": None, "results": []}
try:
    _comp = compile(_own_tr_code, "<transfer>", "exec")
except SyntaxError as _e:
    _out["ok"] = False
    _out["syntaxError"] = f"SyntaxError (line {_e.lineno}): {_e.msg}"
    _comp = None

if _comp is not None:
    for _t in _tests:
        _ns = {}
        _steps = [0]
        def _guard(frame, event, arg):
            if event == "line" and frame.f_code.co_filename == "<transfer>":
                _steps[0] += 1
                if _steps[0] > 900:
                    raise RuntimeError("Execution stopped: possible infinite loop (>900 steps)")
            return _guard
        _passed = False
        _err = None
        try:
            sys.settrace(_guard)
            exec(_comp, _ns)
            exec(_t["pythonTest"], _ns)
            _passed = True
        except AssertionError as _e:
            _err = str(_e) or "Assertion failed"
        except Exception as _e:
            _err = f"{type(_e).__name__}: {_e}"
        finally:
            sys.settrace(None)
        _out["results"].append({
            "id": _t["id"],
            "label": _t["label"],
            "passed": _passed,
            "error": _err,
        })
    _out["ok"] = all(r["passed"] for r in _out["results"])
json.dumps(_out)
`)) as string;

  const parsed = JSON.parse(raw) as {
    ok: boolean;
    syntaxError?: string | null;
    results: { id: string; label: string; passed: boolean; error?: string }[];
  };

  return {
    ok: parsed.ok,
    syntaxError: parsed.syntaxError ? translatePythonError(parsed.syntaxError) : undefined,
    results: parsed.results.map((r) => ({
      ...r,
      error: r.error ? translatePythonError(r.error) : undefined,
    })),
  };
}
