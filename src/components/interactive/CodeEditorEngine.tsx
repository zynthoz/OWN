import { useEffect, useMemo, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import type { editor as MonacoEditorNS, IDisposable, Position } from "monaco-editor";
import type { ExecutionResult, Stage, TraceFrame } from "../../types/own";
import { extractPythonSymbols, lintPythonCode, type LintDiagnostic } from "../../services/pythonLinter";
import { runPythonReplCommand } from "../../services/pyodideRunner";
import { Icon } from "../icons";

export interface InlineErrorLens {
  line: number;
  message: string;
  onAsk?: () => void;
}

export interface EditorOverlayProps {
  mode: "edit" | "pinpoint" | "play-computer" | "mutation" | "walkthrough" | "remediate";
  focusLines?: number[];
  selectedLine?: number | null;
  onSelectLine?: (line: number) => void;
  traceFrame?: TraceFrame | null;
  mutation?: {
    targetLine: number;
    originalLine: string;
    mutatedLine: string;
  } | null;
  diagnosticTag?: { line: number; label: string } | null;
  inlineError?: InlineErrorLens | null;
}

interface CodeEditorEngineProps {
  filename: string;
  code: string;
  onChange?: (next: string) => void;
  stage: Stage;
  activeStepIndex?: number;
  overlay: EditorOverlayProps;
  execution?: ExecutionResult | null;
  pyodideStatus: "idle" | "loading" | "ready" | "error";
  readOnly?: boolean;
  hideConsole?: boolean;
}

type BottomTab = "checks" | "terminal" | "problems";

interface ReplEntry {
  id: number;
  cmd: string;
  output: string;
  isError: boolean;
}

const PYTHON_KEYWORDS = [
  "def",
  "class",
  "if",
  "elif",
  "else",
  "while",
  "for",
  "in",
  "return",
  "None",
  "True",
  "False",
  "and",
  "or",
  "not",
  "is",
  "pass",
  "break",
  "continue",
  "self",
];

const PYTHON_BUILTINS = [
  "len",
  "range",
  "print",
  "min",
  "max",
  "abs",
  "int",
  "str",
  "list",
  "dict",
  "set",
  "enumerate",
];

// Shared ref so the single Monaco completion provider always reads the active editor's code
let latestCodeForAutocomplete = "";
let completionRegistered = false;

const highlightPythonTokens = (line: string) => {
  const parts = line.split(
    /(#.*$|\b(?:class|def|if|elif|else|is|not|and|or|None|True|False|return|while|for|in|self|pass)\b|'.*?'|".*?"|\b\d+\b)/g,
  );
  return parts.map((part, i) => {
    if (!part) return null;
    const c = part.startsWith("#")
      ? "text-[#5f6b63] italic"
      : /^(class|def|if|elif|else|is|not|and|or|return|while|for|in|pass)$/.test(part)
        ? "text-[#d784ff]"
        : /^(None|True|False|self)$/.test(part)
          ? "text-[#72b7ff]"
          : /^['"].*['"]$/.test(part)
            ? "text-[#a8d279]"
            : /^\d+$/.test(part)
              ? "text-[#f2b366]"
              : "text-[#d6d6d6]";
    return (
      <span className={c} key={i}>
        {part}
      </span>
    );
  });
};

export function CodeEditorEngine({
  filename,
  code,
  onChange,
  stage,
  activeStepIndex = 0,
  overlay,
  execution,
  pyodideStatus,
  readOnly = false,
  hideConsole = false,
}: CodeEditorEngineProps) {
  const [cursorInfo, setCursorInfo] = useState({ line: 1, col: 1 });
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<BottomTab>("checks");

  // Interactive Python REPL terminal state
  const [replInput, setReplInput] = useState("");
  const [replHistory, setReplHistory] = useState<ReplEntry[]>([]);
  const [replRunning, setReplRunning] = useState(false);
  const [cmdCursor, setCmdCursor] = useState(-1);

  const editorRef = useRef<MonacoEditorNS.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof import("monaco-editor") | null>(null);
  const decorationsRef = useRef<MonacoEditorNS.IEditorDecorationsCollection | null>(null);
  const cursorListenerRef = useRef<IDisposable | null>(null);

  latestCodeForAutocomplete = code;

  // Real-time 0-token Python linter diagnostics
  const lintDiagnostics = useMemo<LintDiagnostic[]>(() => {
    const base = lintPythonCode(code);
    if (execution?.syntaxError?.line) {
      const exists = base.some((d) => d.line === execution.syntaxError?.line);
      if (!exists) {
        base.unshift({
          line: execution.syntaxError.line,
          startCol: 1,
          endCol: 80,
          severity: "error",
          message: execution.syntaxError.plainMessage,
          code: "PY-SYNTAX",
        });
      }
    }
    return base;
  }, [code, execution?.syntaxError]);

  const lines = code.split("\n");
  const isInteractiveOverlay =
    overlay.mode === "pinpoint" ||
    overlay.mode === "play-computer" ||
    overlay.mode === "mutation" ||
    overlay.mode === "walkthrough" ||
    readOnly;

  const focused = overlay.focusLines ?? [];
  const inlineErrorLine = overlay.inlineError?.line ?? execution?.syntaxError?.line;
  const inlineErrorMsg =
    overlay.inlineError?.message ?? execution?.syntaxError?.plainMessage;

  // Sync linter markers into Monaco (real VS Code red/yellow squiggles!)
  useEffect(() => {
    const monaco = monacoRef.current;
    const ed = editorRef.current;
    const model = ed?.getModel();
    if (!monaco || !model) return;

    const markers: MonacoEditorNS.IMarkerData[] = lintDiagnostics.map((d) => ({
      startLineNumber: d.line,
      startColumn: d.startCol,
      endLineNumber: d.line,
      endColumn: Math.max(d.endCol, d.startCol + 1),
      message: d.message,
      severity:
        d.severity === "error"
          ? monaco.MarkerSeverity.Error
          : monaco.MarkerSeverity.Warning,
      source: "OWN Python Linter",
      code: d.code,
    }));

    monaco.editor.setModelMarkers(model, "own-python-linter", markers);
  }, [lintDiagnostics]);

  // Sync line highlight decorations (Step N edit here / error line / selectedLine)
  useEffect(() => {
    const ed = editorRef.current;
    const monaco = monacoRef.current;
    if (!ed || !monaco) return;

    const newDecos: MonacoEditorNS.IModelDeltaDecoration[] = [];

    if (inlineErrorLine) {
      newDecos.push({
        range: new monaco.Range(inlineErrorLine, 1, inlineErrorLine, 1),
        options: {
          isWholeLine: true,
          className: "own-monaco-error-line",
          glyphMarginClassName: "own-monaco-error-glyph",
        },
      });
    } else if (overlay.diagnosticTag) {
      newDecos.push({
        range: new monaco.Range(
          overlay.diagnosticTag.line,
          1,
          overlay.diagnosticTag.line,
          1,
        ),
        options: {
          isWholeLine: true,
          className: "own-monaco-focus-line",
          after: {
            content: `  ← ${overlay.diagnosticTag.label}`,
            inlineClassName: "own-monaco-inline-tag",
          },
        },
      });
    }

    if (overlay.selectedLine && !isInteractiveOverlay) {
      ed.revealLineInCenter(overlay.selectedLine);
      ed.setPosition({ lineNumber: overlay.selectedLine, column: 1 });
    } else if (inlineErrorLine && !isInteractiveOverlay) {
      ed.revealLineInCenter(inlineErrorLine);
    } else if (overlay.diagnosticTag?.line && !isInteractiveOverlay) {
      ed.revealLineInCenter(overlay.diagnosticTag.line);
    }

    if (!decorationsRef.current) {
      decorationsRef.current = ed.createDecorationsCollection(newDecos);
    } else {
      decorationsRef.current.set(newDecos);
    }
  }, [inlineErrorLine, overlay.diagnosticTag, overlay.selectedLine, isInteractiveOverlay]);

  useEffect(() => {
    return () => {
      cursorListenerRef.current?.dispose();
    };
  }, []);

  const handleEditorMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Define OWN dark purple theme
    monaco.editor.defineTheme("own-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "keyword", foreground: "d784ff" },
        { token: "comment", foreground: "64746a", fontStyle: "italic" },
        { token: "string", foreground: "a8d279" },
        { token: "number", foreground: "f2b366" },
        { token: "identifier", foreground: "e4e4e7" },
      ],
      colors: {
        "editor.background": "#101010",
        "editor.foreground": "#e4e4e7",
        "editor.lineHighlightBackground": "#1a1724",
        "editor.selectionBackground": "#8b5cf645",
        "editorCursor.foreground": "#a78bfa",
        "editorLineNumber.foreground": "#52525b",
        "editorLineNumber.activeForeground": "#c4b5fd",
        "editorGutter.background": "#101010",
        "editorSuggestWidget.background": "#171422",
        "editorSuggestWidget.border": "#3a2d5c",
        "editorSuggestWidget.selectedBackground": "#2b2047",
      },
    });
    monaco.editor.setTheme("own-dark");

    // Register 0-token Python autocomplete once
    if (!completionRegistered) {
      completionRegistered = true;
      monaco.languages.registerCompletionItemProvider("python", {
        triggerCharacters: ["."],
        provideCompletionItems: (model: MonacoEditorNS.ITextModel, position: Position) => {
          const word = model.getWordUntilPosition(position);
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn,
          };
          const linePrefix = model
            .getLineContent(position.lineNumber)
            .slice(0, position.column - 1);
          const symbols = extractPythonSymbols(latestCodeForAutocomplete);

          // After dot (e.g. `self.` or `current.`) suggest attributes & methods
          if (linePrefix.endsWith(".") || /\.\w*$/.test(linePrefix)) {
            return {
              suggestions: [
                ...symbols.attributes.map((attr) => ({
                  label: attr,
                  kind: monaco.languages.CompletionItemKind.Field,
                  insertText: attr,
                  detail: "attribute",
                  range,
                })),
                ...symbols.functions
                  .filter((fn) => !fn.startsWith("__"))
                  .map((fn) => ({
                    label: fn,
                    kind: monaco.languages.CompletionItemKind.Method,
                    insertText: `${fn}($0)`,
                    insertTextRules:
                      monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                    detail: "method",
                    range,
                  })),
              ],
            };
          }

          return {
            suggestions: [
              ...symbols.classes.map((c) => ({
                label: c,
                kind: monaco.languages.CompletionItemKind.Class,
                insertText: c,
                detail: "class",
                range,
              })),
              ...symbols.functions.map((fn) => ({
                label: fn,
                kind: monaco.languages.CompletionItemKind.Function,
                insertText: fn,
                detail: "function",
                range,
              })),
              ...symbols.variables.map((v) => ({
                label: v,
                kind: monaco.languages.CompletionItemKind.Variable,
                insertText: v,
                detail: "variable",
                range,
              })),
              ...PYTHON_KEYWORDS.map((kw) => ({
                label: kw,
                kind: monaco.languages.CompletionItemKind.Keyword,
                insertText: kw,
                range,
              })),
              ...PYTHON_BUILTINS.map((bi) => ({
                label: bi,
                kind: monaco.languages.CompletionItemKind.Function,
                insertText: `${bi}($0)`,
                insertTextRules:
                  monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                detail: "builtin",
                range,
              })),
            ],
          };
        },
      });
    }

    cursorListenerRef.current?.dispose();
    cursorListenerRef.current = editor.onDidChangeCursorPosition((e) => {
      setCursorInfo({ line: e.position.lineNumber, col: e.position.column });
    });
  };

  const handleRunRepl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = replInput.trim();
    if (!cmd || replRunning) return;
    setReplInput("");
    setCmdCursor(-1);
    setReplRunning(true);
    try {
      const res = await runPythonReplCommand(code, cmd);
      setReplHistory((prev) => [
        ...prev,
        { id: Date.now(), cmd, output: res.output || "(no output)", isError: res.isError },
      ]);
    } catch {
      setReplHistory((prev) => [
        ...prev,
        {
          id: Date.now(),
          cmd,
          output: "Python runtime failed to load. Check network connection for Pyodide.",
          isError: true,
        },
      ]);
    } finally {
      setReplRunning(false);
    }
  };

  const jumpToLine = (line: number, col = 1) => {
    const ed = editorRef.current;
    if (ed) {
      ed.revealLineInCenter(line);
      ed.setPosition({ lineNumber: line, column: col });
      ed.focus();
    }
  };

  const passedCurrentCount =
    execution?.tests.filter((t) => t.stepIndex <= activeStepIndex && t.passed).length ?? 0;
  const totalCurrentCount =
    execution?.tests.filter((t) => t.stepIndex <= activeStepIndex).length ?? 0;

  return (
    <section className="flex min-w-0 flex-1 flex-col bg-[#101010]">
      {/* Tab bar */}
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#292929] bg-[#161616] pl-4">
        <div className="flex h-full items-center gap-2 border-b-2 border-[#8b5cf6] px-2 font-mono text-[13px] text-[#eee]">
          <span className="h-2 w-2 rounded-full bg-[#3572a5]" />
          {filename}
        </div>
        <div className="mr-4 flex items-center gap-3 font-mono text-[11px] text-[#777]">
          {lintDiagnostics.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPanelOpen(true);
                setActiveTab("problems");
              }}
              className="rounded border border-[#5b3f8f] bg-[#221a33] px-2 py-0.5 text-[10px] text-[#d8b4fe] hover:border-[#8b5cf6]"
            >
              {lintDiagnostics.length} problem{lintDiagnostics.length === 1 ? "" : "s"}
            </button>
          )}
          <span
            className={
              pyodideStatus === "ready"
                ? "text-[#5ed47d]"
                : pyodideStatus === "loading"
                  ? "text-[#e5a83c]"
                  : pyodideStatus === "error"
                    ? "text-[#f06276]"
                    : "text-[#777]"
            }
          >
            PYTHON 3.12 ·{" "}
            {pyodideStatus === "ready"
              ? "READY"
              : pyodideStatus === "loading"
                ? "LOADING..."
                : pyodideStatus === "error"
                  ? "OFFLINE"
                  : "STANDBY"}
          </span>
          <span>
            Ln {cursorInfo.line}, Col {cursorInfo.col}
          </span>
        </div>
      </div>

      {/* Contextual mode banner (only when in an interactive overlay) */}
      {(overlay.mode === "pinpoint" ||
        overlay.mode === "play-computer" ||
        overlay.mode === "mutation" ||
        overlay.mode === "walkthrough") && (
        <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#4c3575] bg-[#1e1730] px-4 text-[11px] text-[#d8b4fe]">
          <span className="flex items-center gap-2">
            <Icon name="target" size={13} />
            {overlay.mode === "pinpoint"
              ? "CLICK A LINE · Select the exact line in your code below"
              : overlay.mode === "walkthrough"
                ? "TRACE REPLAY · Highlighted line shows your live execution step"
                : overlay.mode === "play-computer"
                  ? "PLAY COMPUTER · Execution paused at the highlighted line"
                  : "WHAT IF? · Inspect the 1-line diff below"}
          </span>
          <span className="text-[#9b8ac4]">
            {overlay.mode === "pinpoint" ? "Click any line" : "Synced with left panel"}
          </span>
        </div>
      )}

      {/* Inline error lens banner pinned at top of editor (warm coral/amber so errors never blend with purple CTAs) */}
      {!isInteractiveOverlay && inlineErrorMsg && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#6e2a39] bg-[#261419] px-4 py-2.5 text-[13px] text-[#fecdd3]">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => inlineErrorLine && jumpToLine(inlineErrorLine)}
              className="rounded bg-[#e11d48] px-2 py-0.5 font-mono text-[11px] font-semibold text-white hover:bg-[#f43f5e]"
            >
              {inlineErrorLine ? `Line ${inlineErrorLine}` : "Issue"}
            </button>
            <span className="font-sans">{inlineErrorMsg}</span>
          </div>
          {overlay.inlineError?.onAsk && (
            <button
              type="button"
              onClick={overlay.inlineError.onAsk}
              className="shrink-0 rounded border border-[#7a3344] bg-[#361a21] px-3 py-1 font-sans text-[11px] font-medium text-white hover:border-[#fb7185]"
            >
              Ask about this
            </button>
          )}
        </div>
      )}

      {/* Editor body: either interactive line-overlay OR real VS Code Monaco Editor */}
      {isInteractiveOverlay ? (
        <div className="relative min-h-0 flex-1 overflow-auto py-4 font-mono text-[15px] leading-[28px]">
          {lines.map((line, i) => {
            const n = i + 1;
            const isFocus = focused.includes(n);
            const isTraceLine =
              (overlay.mode === "play-computer" || overlay.mode === "walkthrough") &&
              overlay.traceFrame?.line === n;
            const isMutatedLine =
              overlay.mode === "mutation" && overlay.mutation?.targetLine === n;
            const isSelected = overlay.selectedLine === n;
            const dimmed =
              (overlay.mode === "play-computer" || overlay.mode === "mutation") &&
              focused.length > 0 &&
              !isFocus &&
              !isTraceLine &&
              !isMutatedLine;

            return (
              <div key={n}>
                <button
                  type="button"
                  onClick={() => overlay.onSelectLine?.(n)}
                  className={`group flex min-h-[28px] w-full items-center text-left transition ${
                    isSelected
                      ? "bg-[#243142]"
                      : isMutatedLine
                        ? "bg-[#381b1f]"
                        : isTraceLine || isFocus
                          ? "bg-[#281f3d]"
                          : "hover:bg-[#181818]"
                  } ${dimmed ? "opacity-30" : ""}`}
                >
                  <span
                    className={`mr-4 w-12 shrink-0 select-none border-r pr-3 text-right text-[12px] ${
                      isSelected
                        ? "border-[#5b8fd9] text-[#8ab8ff]"
                        : isMutatedLine
                          ? "border-[#ef4444] text-[#ef7777]"
                          : isTraceLine || isFocus
                            ? "border-[#8b5cf6] text-[#c4b5fd]"
                            : "border-[#222] text-[#555]"
                    }`}
                  >
                    {isMutatedLine ? `-${n}` : n}
                  </span>
                  <code
                    className={`whitespace-pre ${isMutatedLine ? "line-through opacity-75" : ""}`}
                  >
                    {highlightPythonTokens(line)}
                  </code>
                  {isTraceLine && overlay.traceFrame && (
                    <span className="ml-4 flex flex-wrap gap-1.5">
                      {Object.entries(overlay.traceFrame.locals).map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded border border-[#523a80] bg-[#211933] px-2 text-[11px] leading-5 text-[#c4b5fd]"
                        >
                          {k}={v}
                        </span>
                      ))}
                    </span>
                  )}
                  {isSelected && overlay.mode === "pinpoint" && (
                    <span className="ml-4 rounded border border-[#446b9e] bg-[#1e2d40] px-2 text-[10px] leading-5 text-[#93c5fd]">
                      selected
                    </span>
                  )}
                </button>
                {isMutatedLine && overlay.mutation && (
                  <div className="flex min-h-[28px] w-full items-center bg-[#182e1e]">
                    <span className="mr-4 w-12 shrink-0 select-none border-r border-[#2e7843] pr-3 text-right text-[12px] text-[#5ed47d]">
                      +{n}
                    </span>
                    <code className="whitespace-pre text-[#8ee3a4]">
                      {overlay.mutation.mutatedLine}
                    </code>
                    <span className="ml-4 rounded border border-[#2d6940] bg-[#16291c] px-2 text-[10px] leading-5 text-[#6ee794]">
                      what if?
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="relative min-h-0 flex-1 bg-[#101010]">
          <Editor
            height="100%"
            language="python"
            theme="own-dark"
            value={code}
            onChange={(val) => onChange?.(val ?? "")}
            onMount={handleEditorMount}
            loading={
              <div className="flex h-full items-center justify-center font-mono text-xs text-[#777]">
                Loading VS Code editor...
              </div>
            }
            options={{
              fontSize: 15,
              lineHeight: 26,
              fontFamily: '"JetBrains Mono", monospace',
              fontLigatures: true,
              tabSize: 4,
              insertSpaces: true,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              quickSuggestions: true,
              suggestOnTriggerCharacters: true,
              acceptSuggestionOnEnter: "on",
              bracketPairColorization: { enabled: true },
              padding: { top: 14, bottom: 14 },
              renderLineHighlight: "line",
              smoothScrolling: true,
              cursorBlinking: "smooth",
              wordWrap: "off",
            }}
          />
        </div>
      )}

      {/* VS Code-style Tabbed Bottom Panel: CHECKS · TERMINAL (Python REPL) · PROBLEMS */}
      {!hideConsole && (
        <div
          className={`flex shrink-0 flex-col border-t border-[#292929] bg-[#141414] transition-all ${
            panelOpen ? "h-48" : "h-10"
          }`}
        >
          {/* Panel Tab Header */}
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#252525] px-4">
            <div className="flex h-full items-center gap-5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("checks");
                  setPanelOpen(true);
                }}
                className={`flex h-full items-center gap-1.5 border-b-2 font-mono text-[11px] font-semibold uppercase tracking-[.1em] transition ${
                  activeTab === "checks" && panelOpen
                    ? "border-[#8b5cf6] text-white"
                    : "border-transparent text-[#777] hover:text-[#ccc]"
                }`}
              >
                CHECKS
                {execution && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] ${
                      passedCurrentCount === totalCurrentCount && totalCurrentCount > 0
                        ? "bg-[#16301f] text-[#5ed47d]"
                        : "bg-[#381d25] text-[#fda4af]"
                    }`}
                  >
                    {passedCurrentCount}/{totalCurrentCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("terminal");
                  setPanelOpen(true);
                }}
                className={`flex h-full items-center gap-1.5 border-b-2 font-mono text-[11px] font-semibold uppercase tracking-[.1em] transition ${
                  activeTab === "terminal" && panelOpen
                    ? "border-[#8b5cf6] text-white"
                    : "border-transparent text-[#777] hover:text-[#ccc]"
                }`}
              >
                <Icon name="terminal" size={12} /> TERMINAL
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("problems");
                  setPanelOpen(true);
                }}
                className={`flex h-full items-center gap-1.5 border-b-2 font-mono text-[11px] font-semibold uppercase tracking-[.1em] transition ${
                  activeTab === "problems" && panelOpen
                    ? "border-[#8b5cf6] text-white"
                    : "border-transparent text-[#777] hover:text-[#ccc]"
                }`}
              >
                PROBLEMS
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[9px] ${
                    lintDiagnostics.length > 0
                      ? "bg-[#381d25] text-[#ff8fa3]"
                      : "bg-[#242424] text-[#777]"
                  }`}
                >
                  {lintDiagnostics.length}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {activeTab === "terminal" && replHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => setReplHistory([])}
                  className="font-mono text-[10px] text-[#777] hover:text-white"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setPanelOpen((o) => !o)}
                aria-label="Toggle bottom panel"
                className="text-[#777] hover:text-white"
              >
                <Icon name="chevron" size={14} className={panelOpen ? "rotate-180" : ""} />
              </button>
            </div>
          </div>

          {/* Panel Body */}
          {panelOpen && (
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 font-mono text-[12px]">
              {/* TAB 1: CHECKS */}
              {activeTab === "checks" && (
                <div className="space-y-1.5">
                  {pyodideStatus === "loading" ? (
                    <p className="text-[#e5a83c]">Loading Python 3.12 runtime...</p>
                  ) : !execution ? (
                    <p className="text-[#777]">
                      Write your solution and click <strong className="text-[#eee]">Run</strong> to
                      execute Python 3.12 unit tests.
                    </p>
                  ) : (
                    execution.tests.map((t) => {
                      const isFuture = t.stepIndex > activeStepIndex;
                      return (
                        <div
                          key={t.id}
                          className={`flex items-baseline gap-2.5 ${
                            isFuture ? "opacity-45" : ""
                          }`}
                        >
                          <span
                            className={`w-12 shrink-0 text-[11px] font-semibold ${
                              isFuture
                                ? "text-[#666]"
                                : t.passed
                                  ? "text-[#4ade80]"
                                  : "text-[#fb7185]"
                            }`}
                          >
                            {isFuture ? "LATER" : t.passed ? "PASS" : "FAIL"}
                          </span>
                          <span className="text-[#ddd]">{t.label}</span>
                          {!isFuture && !t.passed && t.plainError && (
                            <span className="truncate text-[11px] text-[#fda4af]">
                              — {t.plainError}
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 2: INTERACTIVE PYTHON 3.12 TERMINAL / REPL */}
              {activeTab === "terminal" && (
                <div className="flex h-full flex-col justify-between">
                  <div className="space-y-1.5 overflow-y-auto pb-2">
                    {execution?.stdout && (
                      <div className="rounded border border-[#262626] bg-[#101010] px-2.5 py-1.5 text-[11px] text-[#bbb]">
                        <span className="text-[#777]">[Run stdout] </span>
                        {execution.stdout.trim()}
                      </div>
                    )}
                    {replHistory.length === 0 && !execution?.stdout && (
                      <p className="text-[11px] text-[#777]">
                        Python 3.12 interactive console — your file ({filename}) is loaded
                        automatically. Try typing an expression like{" "}
                        <code className="text-[#c4b5fd]">bst = BinarySearchTree(); bst.insert(8); bst.root.value</code>{" "}
                        or <code className="text-[#c4b5fd]">(4 + 5) // 2</code>.
                      </p>
                    )}
                    {replHistory.map((item) => (
                      <div key={item.id} className="space-y-0.5">
                        <div className="text-[#a78bfa]">
                          <span className="mr-2 select-none text-[#666]">&gt;&gt;&gt;</span>
                          {item.cmd}
                        </div>
                        <div
                          className={`whitespace-pre-wrap pl-7 text-[12px] ${
                            item.isError ? "text-[#ff8fa3]" : "text-[#d4d4d8]"
                          }`}
                        >
                          {item.output}
                        </div>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => void handleRunRepl(e)}
                    className="mt-1 flex items-center gap-2 border-t border-[#242424] pt-2"
                  >
                    <span className="select-none font-bold text-[#a78bfa]">&gt;&gt;&gt;</span>
                    <input
                      value={replInput}
                      onChange={(e) => setReplInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp" && replHistory.length > 0) {
                          e.preventDefault();
                          const next =
                            cmdCursor === -1
                              ? replHistory.length - 1
                              : Math.max(0, cmdCursor - 1);
                          setCmdCursor(next);
                          setReplInput(replHistory[next].cmd);
                        } else if (e.key === "ArrowDown" && cmdCursor !== -1) {
                          e.preventDefault();
                          const next = cmdCursor + 1;
                          if (next >= replHistory.length) {
                            setCmdCursor(-1);
                            setReplInput("");
                          } else {
                            setCmdCursor(next);
                            setReplInput(replHistory[next].cmd);
                          }
                        }
                      }}
                      placeholder={
                        replRunning
                          ? "Executing in Python 3.12..."
                          : "Type any Python expression and press Enter..."
                      }
                      disabled={replRunning}
                      className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-[#555]"
                    />
                  </form>
                </div>
              )}

              {/* TAB 3: LIVE LINTER PROBLEMS */}
              {activeTab === "problems" && (
                <div className="space-y-1.5">
                  {lintDiagnostics.length === 0 ? (
                    <p className="text-[#5ed47d]">
                      No syntax or linter problems detected in {filename}.
                    </p>
                  ) : (
                    lintDiagnostics.map((d, idx) => (
                      <button
                        type="button"
                        key={`${d.line}-${d.code}-${idx}`}
                        onClick={() => jumpToLine(d.line, d.startCol)}
                        className="flex w-full items-center gap-2.5 rounded px-2 py-1 text-left hover:bg-[#1e1a2b]"
                      >
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            d.severity === "error"
                              ? "bg-[#381d25] text-[#ff8fa3]"
                              : "bg-[#332713] text-[#f1bd58]"
                          }`}
                        >
                          {d.severity === "error" ? "ERR" : "WARN"}
                        </span>
                        <span className="text-[#ddd]">{d.message}</span>
                        <span className="ml-auto text-[11px] text-[#777]">
                          {filename}:{d.line}:{d.startCol}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
