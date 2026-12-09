import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  StreamLanguage,
  type StreamParser,
  syntaxHighlighting,
} from '@codemirror/language';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { oneDarkHighlightStyle } from '@codemirror/theme-one-dark';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { sass } from '@codemirror/lang-sass';
import { less } from '@codemirror/lang-less';
import { javascript } from '@codemirror/lang-javascript';
import { vue } from '@codemirror/lang-vue';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { php } from '@codemirror/lang-php';
import { cpp } from '@codemirror/lang-cpp';
import { go } from '@codemirror/lang-go';
import { rust } from '@codemirror/lang-rust';
import { sql } from '@codemirror/lang-sql';
import { json } from '@codemirror/lang-json';
import { yaml } from '@codemirror/lang-yaml';
import { xml } from '@codemirror/lang-xml';
import { markdown } from '@codemirror/lang-markdown';
import { c, csharp, dart, kotlin } from '@codemirror/legacy-modes/mode/clike';
import { dockerFile } from '@codemirror/legacy-modes/mode/dockerfile';
import { powerShell } from '@codemirror/legacy-modes/mode/powershell';
import { properties } from '@codemirror/legacy-modes/mode/properties';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { toml } from '@codemirror/legacy-modes/mode/toml';
import {
  getTokenTailwindClass,
  type SupportedLanguageId,
  tokenizeCodeLines,
} from './languageSupport';

const batchStreamParser: StreamParser<Record<string, never>> = {
  startState: () => ({}),
  token(stream) {
    if (stream.sol()) {
      stream.eatSpace();
      if (stream.match(/^(?:REM\b|::)/i)) {
        stream.skipToEnd();
        return 'comment';
      }
      if (stream.match(/^:[A-Za-z0-9_.-]+/)) {
        return 'labelName';
      }
    }
    if (stream.eat('"')) {
      while (!stream.eol()) {
        if (stream.next() === '"') break;
      }
      return 'string';
    }
    if (stream.match(/^%[A-Za-z0-9_*~:-]+%?/) || stream.match(/^![A-Za-z0-9_]+!/)) {
      return 'variableName';
    }
    if (stream.match(/^@?(?:echo|off|on|set|setlocal|endlocal|if|else|exist|defined|for|in|do|goto|call|exit|pause|cd|dir|copy|move|del)\b/i)) {
      return 'keyword';
    }
    if (stream.match(/^\d+/)) {
      return 'number';
    }
    stream.next();
    return null;
  },
};

function resolveCodeMirrorLanguageExtension(
  langId: SupportedLanguageId,
  filename: string
): Extension {
  switch (langId) {
    case 'html':
      return html();
    case 'svelte':
      return html();
    case 'vue':
      return vue({ base: html() });
    case 'css':
      return css();
    case 'scss':
      return sass({ indented: filename.toLowerCase().endsWith('.sass') });
    case 'less':
      return less();
    case 'javascript':
      return javascript();
    case 'jsx':
      return javascript({ jsx: true });
    case 'typescript':
      return javascript({ typescript: true });
    case 'tsx':
      return javascript({ jsx: true, typescript: true });
    case 'python':
      return python();
    case 'java':
      return java();
    case 'php':
      return php({ plain: false });
    case 'c':
      return StreamLanguage.define(c);
    case 'cpp':
      return cpp();
    case 'csharp':
      return StreamLanguage.define(csharp);
    case 'go':
      return go();
    case 'rust':
      return rust();
    case 'ruby':
      return StreamLanguage.define(ruby);
    case 'kotlin':
      return StreamLanguage.define(kotlin);
    case 'swift':
      return StreamLanguage.define(swift);
    case 'dart':
      return StreamLanguage.define(dart);
    case 'sql':
      return sql();
    case 'json':
      return json();
    case 'yaml':
      return yaml();
    case 'xml':
    case 'svg':
      return xml();
    case 'markdown':
      return markdown();
    case 'shell':
      return StreamLanguage.define(shell);
    case 'powershell':
      return StreamLanguage.define(powerShell);
    case 'batch':
      return StreamLanguage.define(batchStreamParser);
    case 'dockerfile':
      return StreamLanguage.define(dockerFile);
    case 'dotenv':
    case 'ini':
      return StreamLanguage.define(properties);
    case 'toml':
      return StreamLanguage.define(toml);
    case 'text':
    case 'image':
    default:
      return [];
  }
}

const nexoraDarkEditorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: '#060a19',
      color: '#e2e8f0',
      fontSize: '12.5px',
      fontFamily: 'var(--font-mono, "JetBrains Mono", ui-monospace, monospace)',
    },
    '.cm-scroller': {
      overflow: 'auto',
      lineHeight: '1.6',
      fontFamily: 'var(--font-mono, "JetBrains Mono", ui-monospace, monospace)',
    },
    '.cm-content': {
      padding: '10px 0',
      caretColor: '#60a5fa',
    },
    '.cm-gutters': {
      backgroundColor: '#070b1c',
      color: '#64748b',
      borderRight: '1px solid rgba(99, 102, 241, 0.16)',
      minWidth: '44px',
      fontVariantNumeric: 'tabular-nums',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(59, 130, 246, 0.14)',
      color: '#93c5fd',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(59, 130, 246, 0.08)',
    },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(59, 130, 246, 0.28) !important',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#60a5fa',
      borderLeftWidth: '2px',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(99, 102, 241, 0.28)',
      outline: '1px solid rgba(129, 140, 248, 0.5)',
    },
    '.cm-panels': {
      backgroundColor: '#0b1128',
      color: '#e2e8f0',
      borderTop: '1px solid rgba(99, 102, 241, 0.25)',
      borderBottom: '1px solid rgba(99, 102, 241, 0.25)',
    },
    '.cm-textfield': {
      backgroundColor: '#060918',
      color: '#e2e8f0',
      border: '1px solid rgba(99, 102, 241, 0.3)',
      borderRadius: '4px',
    },
    '.cm-button': {
      backgroundImage: 'none',
      backgroundColor: '#17234f',
      color: '#e2e8f0',
      border: '1px solid rgba(99, 102, 241, 0.35)',
      borderRadius: '4px',
    },
    '.cm-tooltip': {
      backgroundColor: '#0b1128',
      border: '1px solid rgba(99, 102, 241, 0.3)',
    },
  },
  { dark: true }
);

export interface VsCodeCodeEditorProps {
  value: string;
  filename: string;
  languageId: SupportedLanguageId;
  onChange: (nextValue: string) => void;
  onCursorChange?: (cursor: { line: number; col: number }) => void;
}

const FallbackHighlightedEditor: React.FC<VsCodeCodeEditorProps> = ({
  value,
  filename,
  languageId,
  onChange,
  onCursorChange,
}) => {
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLPreElement | null>(null);

  const lines = useMemo(() => {
    const count = Math.max(1, value.split('\n').length);
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [value]);

  const highlightedLines = useMemo(
    () => tokenizeCodeLines(value, filename, languageId),
    [value, filename, languageId]
  );

  const reportCursor = (target: HTMLTextAreaElement) => {
    if (!onCursorChange) return;
    const pos = target.selectionStart ?? 0;
    const upTo = value.slice(0, pos);
    const split = upTo.split('\n');
    onCursorChange({
      line: split.length,
      col: split[split.length - 1].length + 1,
    });
  };

  return (
    <div className="flex-1 flex bg-[#060a19] overflow-hidden relative min-h-[280px]">
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="w-11 py-3 pr-2.5 bg-[#070b1c] border-r border-indigo-500/15 text-right text-[12px] leading-[20px] font-mono tabular-nums text-slate-600 select-none overflow-hidden shrink-0"
      >
        {lines.map((num) => (
          <div key={num}>{num}</div>
        ))}
      </div>
      <div className="relative flex-1 min-w-0 min-h-[280px] overflow-hidden">
        <pre
          ref={highlightRef}
          aria-hidden="true"
          className="code-editor pointer-events-none absolute inset-0 m-0 p-3 font-mono text-[12.5px] leading-[20px] whitespace-pre overflow-hidden select-none"
        >
          {highlightedLines.map((lineTokens, lineIdx) => (
            <div key={lineIdx} className="min-h-[20px]">
              {lineTokens.length === 0 || (lineTokens.length === 1 && lineTokens[0].text === '') ? (
                ' '
              ) : (
                lineTokens.map((tok, tokIdx) => (
                  <span key={tokIdx} className={getTokenTailwindClass(tok.kind)}>
                    {tok.text}
                  </span>
                ))
              )}
            </div>
          ))}
        </pre>
        <textarea
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            reportCursor(e.currentTarget);
          }}
          onClick={(e) => reportCursor(e.currentTarget)}
          onKeyUp={(e) => reportCursor(e.currentTarget)}
          onScroll={(e) => {
            if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
            if (highlightRef.current) {
              highlightRef.current.scrollTop = e.currentTarget.scrollTop;
              highlightRef.current.scrollLeft = e.currentTarget.scrollLeft;
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              const target = e.currentTarget;
              const start = target.selectionStart;
              const end = target.selectionEnd;
              const updated = value.substring(0, start) + '  ' + value.substring(end);
              onChange(updated);
              requestAnimationFrame(() => {
                target.selectionStart = target.selectionEnd = start + 2;
              });
            }
          }}
          spellCheck={false}
          aria-label={`Code editor for ${filename}`}
          className="code-editor relative z-10 w-full h-full min-h-[280px] p-3 bg-transparent font-mono text-[12.5px] leading-[20px] text-transparent caret-white selection:bg-blue-500/35 focus:outline-none resize-none overflow-auto whitespace-pre"
        />
      </div>
    </div>
  );
};

class CodeMirrorErrorBoundary extends React.Component<
  { children: React.ReactNode; onFallback: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onFallback: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onFallback();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export const VsCodeCodeEditor: React.FC<VsCodeCodeEditorProps> = (props) => {
  const { value, filename, languageId, onChange, onCursorChange } = props;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompartmentRef = useRef<Compartment>(new Compartment());
  const onChangeRef = useRef(onChange);
  const onCursorChangeRef = useRef(onCursorChange);
  const [useFallback, setUseFallback] = useState(false);

  onChangeRef.current = onChange;
  onCursorChangeRef.current = onCursorChange;

  useEffect(() => {
    if (useFallback || !hostRef.current) return;

    try {
      const langExt = resolveCodeMirrorLanguageExtension(languageId, filename);
      const startState = EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          history(),
          foldGutter(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          autocompletion(),
          highlightActiveLine(),
          highlightSelectionMatches(),
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...searchKeymap,
            ...historyKeymap,
            ...foldKeymap,
            ...completionKeymap,
            indentWithTab,
          ]),
          syntaxHighlighting(oneDarkHighlightStyle, { fallback: true }),
          nexoraDarkEditorTheme,
          langCompartmentRef.current.of(langExt),
          EditorView.contentAttributes.of({
            'aria-label': `Code editor for ${filename}`,
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onChangeRef.current(update.state.doc.toString());
            }
            if (update.selectionSet || update.docChanged) {
              const head = update.state.selection.main.head;
              const lineInfo = update.state.doc.lineAt(head);
              onCursorChangeRef.current?.({
                line: lineInfo.number,
                col: head - lineInfo.from + 1,
              });
            }
          }),
        ],
      });

      const view = new EditorView({
        state: startState,
        parent: hostRef.current,
      });
      viewRef.current = view;

      const head = view.state.selection.main.head;
      const lineInfo = view.state.doc.lineAt(head);
      onCursorChangeRef.current?.({
        line: lineInfo.number,
        col: head - lineInfo.from + 1,
      });

      return () => {
        view.destroy();
        viewRef.current = null;
      };
    } catch {
      setUseFallback(true);
      return undefined;
    }
    // Mount once per fallback toggle; document & language updates flow smoothly via dispatch below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useFallback]);

  // Sync external document changes & file switches smoothly without remounting CodeMirror
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
      });
    }
  }, [value, filename]);

  // Reconfigure language highlighting & aria label dynamically on file switch or manual language override
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    try {
      const nextLangExt = resolveCodeMirrorLanguageExtension(languageId, filename);
      view.dispatch({
        effects: langCompartmentRef.current.reconfigure(nextLangExt),
      });
    } catch {
      setUseFallback(true);
    }
  }, [languageId, filename]);

  if (useFallback) {
    return <FallbackHighlightedEditor {...props} />;
  }

  return (
    <CodeMirrorErrorBoundary onFallback={() => setUseFallback(true)}>
      <div
        ref={hostRef}
        className="flex-1 min-h-[280px] h-full overflow-hidden bg-[#060a19]"
      />
    </CodeMirrorErrorBoundary>
  );
};
