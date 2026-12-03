import { Download, Globe, Menu, Moon, Sun } from "lucide-react";
import type { ModeConfig, ReasoningDepth } from "../types/egi";

interface WorkspaceHeaderProps {
  mode: ModeConfig;
  threadTitle: string | null;
  reasoning: ReasoningDepth;
  useSearch: boolean;
  canExport: boolean;
  darkMode: boolean;
  onOpenMobileSidebar: () => void;
  onChangeReasoning: (depth: ReasoningDepth) => void;
  onToggleSearch: () => void;
  onExportMarkdown: () => void;
  onToggleDarkMode: () => void;
}

const REASONING_OPTIONS: { id: ReasoningDepth; label: string }[] = [
  { id: "low", label: "Fast" },
  { id: "medium", label: "Balanced" },
  { id: "high", label: "Deep" },
];

export function WorkspaceHeader({
  mode,
  threadTitle,
  reasoning,
  useSearch,
  canExport,
  darkMode,
  onOpenMobileSidebar,
  onChangeReasoning,
  onToggleSearch,
  onExportMarkdown,
  onToggleDarkMode,
}: WorkspaceHeaderProps) {
  return (
    <header className="h-14 px-4 sm:px-6 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation"
          className="lg:hidden p-2 -ml-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 min-w-0 text-sm">
          <span className="font-display font-semibold text-zinc-950 dark:text-white whitespace-nowrap shrink-0 lg:hidden">
            egi
          </span>
          <span className="text-zinc-300 dark:text-zinc-700 lg:hidden" aria-hidden="true">
            /
          </span>
          <span className="font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0">
            {mode.label}
          </span>
          {threadTitle && (
            <>
              <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                /
              </span>
              <span className="hidden sm:inline text-zinc-500 dark:text-zinc-400 truncate max-w-[260px]">
                {threadTitle}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div
          className="hidden sm:flex items-center p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
          role="group"
          aria-label="Reasoning depth"
        >
          {REASONING_OPTIONS.map((opt) => {
            const active = reasoning === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeReasoning(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {mode.supportsSearch && (
          <button
            type="button"
            onClick={onToggleSearch}
            aria-pressed={useSearch}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              useSearch
                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
                : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">Web Search</span>
          </button>
        )}

        <button
          type="button"
          onClick={onExportMarkdown}
          disabled={!canExport}
          title="Export conversation as Markdown"
          aria-label="Export conversation as Markdown"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Export</span>
        </button>

        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
