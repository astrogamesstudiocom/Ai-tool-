import { useMemo, useState } from "react";
import {
  Code2,
  FileSearch,
  MessageSquare,
  PenLine,
  Plus,
  Search,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { EGI_MODES } from "../data/modes";
import type { EgiModeId, EgiThread } from "../types/egi";

interface SidebarProps {
  activeMode: EgiModeId;
  threads: EgiThread[];
  activeThreadId: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNewThread: () => void;
  onSelectMode: (mode: EgiModeId) => void;
  onSelectThread: (threadId: string) => void;
  onDeleteThread: (threadId: string) => void;
}

function ModeIcon({ modeId }: { modeId: EgiModeId }) {
  const cls = "w-4 h-4 shrink-0";
  switch (modeId) {
    case "writer":
      return <PenLine className={cls} />;
    case "coder":
      return <Code2 className={cls} />;
    case "extractor":
      return <Table2 className={cls} />;
    case "inspector":
      return <FileSearch className={cls} />;
    default:
      return <MessageSquare className={cls} />;
  }
}

function formatRelativeTime(timestamp: number): string {
  const diffMin = Math.floor((Date.now() - timestamp) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function Sidebar({
  activeMode,
  threads,
  activeThreadId,
  mobileOpen,
  onCloseMobile,
  onNewThread,
  onSelectMode,
  onSelectThread,
  onDeleteThread,
}: SidebarProps) {
  const [query, setQuery] = useState("");

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...threads].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [threads, query]);

  const sidebarBody = (
    <div className="flex flex-col h-full bg-zinc-100/80 dark:bg-zinc-900/90 border-r border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100">
      <div className="flex items-center justify-between h-14 px-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
        <span className="font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0">
          egi
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="lg:hidden p-2 -mr-1 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-zinc-200/80 dark:border-zinc-800/80">
        <button
          type="button"
          onClick={() => {
            onNewThread();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New Thread</span>
        </button>
      </div>

      <div className="px-3 pt-4 pb-2">
        <h2 className="px-2 mb-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          Tools
        </h2>
        <nav className="space-y-0.5" aria-label="AI tool modes">
          {EGI_MODES.map((mode) => {
            const isActive = mode.id === activeMode;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  onSelectMode(mode.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors text-left whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white font-medium border border-zinc-200 dark:border-zinc-700"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 border border-transparent"
                }`}
              >
                <ModeIcon modeId={mode.id} />
                <span className="truncate">{mode.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex-1 min-h-0 flex flex-col px-3 pt-3 pb-3 border-t border-zinc-200/80 dark:border-zinc-800/80 mt-2">
        <div className="flex items-center justify-between px-2 mb-2">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            History
          </h2>
          <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
            {threads.length}
          </span>
        </div>

        <div className="relative mb-2">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search threads..."
            aria-label="Search threads"
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
          {filteredThreads.length === 0 ? (
            <p className="px-2 py-6 text-xs text-zinc-500 dark:text-zinc-400 text-center">
              {threads.length === 0
                ? "Your saved threads will appear here."
                : "No matching threads found."}
            </p>
          ) : (
            filteredThreads.map((thread) => {
              const isSelected = thread.id === activeThreadId;
              const modeLabel =
                EGI_MODES.find((m) => m.id === thread.mode)?.shortLabel ?? "Assistant";
              return (
                <div
                  key={thread.id}
                  className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg transition-colors ${
                    isSelected
                      ? "bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700"
                      : "hover:bg-zinc-200/60 dark:hover:bg-zinc-800/50 border border-transparent"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectThread(thread.id);
                      onCloseMobile();
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div
                      className={`text-xs truncate ${
                        isSelected
                          ? "font-semibold text-zinc-950 dark:text-white"
                          : "font-medium text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      {thread.title}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      <span className="truncate">{modeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">
                        {formatRelativeTime(thread.updatedAt)}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteThread(thread.id);
                    }}
                    aria-label={`Delete thread ${thread.title}`}
                    className="p-1.5 rounded text-zinc-400 hover:text-red-600 dark:hover:text-red-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[272px] shrink-0 h-full">
        {sidebarBody}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[280px] max-w-[85vw] h-full">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
