import { useCallback, useEffect, useRef, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { WorkspaceHeader } from "./components/WorkspaceHeader";
import { MessageStream } from "./components/MessageStream";
import { Composer } from "./components/Composer";
import { getModeConfig } from "./data/modes";
import type {
  ChatAttachment,
  ChatMessage,
  EgiModeId,
  EgiThread,
  GroundingSource,
  ReasoningDepth,
} from "./types/egi";

const THREADS_STORAGE_KEY = "egi_threads_v1";
const THEME_STORAGE_KEY = "egi_theme";

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function deriveThreadTitle(text: string, hasAttachments: boolean): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return hasAttachments ? "Image inspection" : "Untitled thread";
  }
  return cleaned.length > 52 ? `${cleaned.slice(0, 52)}...` : cleaned;
}

function loadInitialThreads(): EgiThread[] {
  try {
    const raw = localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistThreadsSafely(threads: EgiThread[]) {
  try {
    const lightweight = threads.slice(0, 40).map((t) => ({
      ...t,
      messages: t.messages.map((m) => ({
        ...m,
        attachments: m.attachments?.map((att) => ({
          id: att.id,
          name: att.name,
          mimeType: att.mimeType,
          data: "",
        })),
      })),
    }));
    localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(lightweight));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export default function App() {
  const [threads, setThreads] = useState<EgiThread[]>(loadInitialThreads);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [draftMode, setDraftMode] = useState<EgiModeId>("general");
  const [draftReasoning, setDraftReasoning] = useState<ReasoningDepth>("medium");
  const [draftUseSearch, setDraftUseSearch] = useState<boolean>(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === "dark";
    } catch {
      return false;
    }
  });

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    persistThreadsSafely(threads);
  }, [threads]);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? null;
  const activeModeId = activeThread ? activeThread.mode : draftMode;
  const activeMode = getModeConfig(activeModeId);
  const activeReasoning = activeThread ? activeThread.reasoning : draftReasoning;
  const activeUseSearch = activeThread ? activeThread.useSearch : draftUseSearch;

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const streamCompletion = useCallback(
    async (
      threadId: string,
      historyMessages: ChatMessage[],
      assistantMsgId: string,
      mode: EgiModeId,
      reasoning: ReasoningDepth,
      useSearch: boolean
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const updateAssistantMessage = (
        updater: (msg: ChatMessage) => ChatMessage
      ) => {
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id !== threadId) return t;
            return {
              ...t,
              updatedAt: Date.now(),
              messages: t.messages.map((m) =>
                m.id === assistantMsgId ? updater(m) : m
              ),
            };
          })
        );
      };

      try {
        const response = await fetch("/api/chat/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            mode,
            reasoning,
            useSearch,
            messages: historyMessages.map((m) => ({
              role: m.role,
              text: m.text,
              attachments: m.attachments
                ?.filter((a) => a.data.length > 0)
                .map((a) => ({
                  mimeType: a.mimeType,
                  data: a.data,
                })),
            })),
          }),
        });

        if (!response.ok) {
          let errMsg = `Server error (${response.status})`;
          try {
            const errBody = (await response.json()) as { error?: string };
            if (errBody?.error) errMsg = errBody.error;
          } catch {
            // keep status fallback
          }
          updateAssistantMessage((m) => ({ ...m, error: errMsg }));
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          updateAssistantMessage((m) => ({
            ...m,
            error: "Streaming response is unavailable in this browser.",
          }));
          return;
        }

        const decoder = new TextDecoder();
        let buffer = "";
        let receivedAnyText = false;
        let receivedError = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() ?? "";

          for (const rawEvent of events) {
            const lines = rawEvent.split(/\r?\n/);
            for (const line of lines) {
              if (!line.startsWith("data:")) continue;
              const jsonStr = line.slice(5).trim();
              if (!jsonStr) continue;

              let parsed: {
                type?: string;
                text?: string;
                sources?: GroundingSource[];
                message?: string;
              };
              try {
                parsed = JSON.parse(jsonStr);
              } catch {
                continue;
              }

              if (parsed.type === "delta" && typeof parsed.text === "string") {
                receivedAnyText = true;
                const deltaText = parsed.text;
                updateAssistantMessage((m) => ({
                  ...m,
                  text: m.text + deltaText,
                }));
              } else if (
                parsed.type === "sources" &&
                Array.isArray(parsed.sources)
              ) {
                const sources = parsed.sources;
                updateAssistantMessage((m) => ({ ...m, sources }));
              } else if (
                parsed.type === "error" &&
                typeof parsed.message === "string"
              ) {
                receivedError = true;
                const errText = parsed.message;
                updateAssistantMessage((m) => ({ ...m, error: errText }));
              }
            }
          }
        }

        if (!receivedAnyText && !receivedError) {
          updateAssistantMessage((m) => ({
            ...m,
            error: "No response was received from the model. Please try again.",
          }));
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Unable to reach the server. Please try again.";
        updateAssistantMessage((m) => ({ ...m, error: message }));
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    []
  );

  const handleSend = useCallback(
    (text: string, attachments: ChatAttachment[]) => {
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: createId(),
        role: "user",
        text,
        attachments: attachments.length > 0 ? attachments : undefined,
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: createId(),
        role: "model",
        text: "",
        createdAt: now + 1,
      };

      if (activeThread) {
        const nextHistory = [...activeThread.messages, userMsg];
        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeThread.id
              ? {
                  ...t,
                  updatedAt: now,
                  messages: [...nextHistory, assistantMsg],
                }
              : t
          )
        );
        void streamCompletion(
          activeThread.id,
          nextHistory,
          assistantMsg.id,
          activeThread.mode,
          activeThread.reasoning,
          activeThread.useSearch
        );
      } else {
        const newThreadId = createId();
        const newThread: EgiThread = {
          id: newThreadId,
          title: deriveThreadTitle(text, attachments.length > 0),
          mode: draftMode,
          reasoning: draftReasoning,
          useSearch: activeMode.supportsSearch ? draftUseSearch : false,
          messages: [userMsg, assistantMsg],
          createdAt: now,
          updatedAt: now,
        };
        setThreads((prev) => [newThread, ...prev]);
        setActiveThreadId(newThreadId);
        void streamCompletion(
          newThreadId,
          [userMsg],
          assistantMsg.id,
          newThread.mode,
          newThread.reasoning,
          newThread.useSearch
        );
      }
    },
    [
      activeMode.supportsSearch,
      activeThread,
      draftMode,
      draftReasoning,
      draftUseSearch,
      streamCompletion,
    ]
  );

  const handleRegenerate = useCallback(() => {
    if (!activeThread || isStreaming) return;
    const msgs = activeThread.messages;
    if (msgs.length === 0) return;

    const lastMsg = msgs[msgs.length - 1];
    const baseHistory =
      lastMsg.role === "model" ? msgs.slice(0, -1) : [...msgs];
    if (baseHistory.length === 0) return;

    const newAssistantMsg: ChatMessage = {
      id: createId(),
      role: "model",
      text: "",
      createdAt: Date.now(),
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              updatedAt: Date.now(),
              messages: [...baseHistory, newAssistantMsg],
            }
          : t
      )
    );

    void streamCompletion(
      activeThread.id,
      baseHistory,
      newAssistantMsg.id,
      activeThread.mode,
      activeThread.reasoning,
      activeThread.useSearch
    );
  }, [activeThread, isStreaming, streamCompletion]);

  const handleNewThread = useCallback(() => {
    stopStreaming();
    setActiveThreadId(null);
  }, [stopStreaming]);

  const handleSelectMode = useCallback(
    (mode: EgiModeId) => {
      if (activeThread) {
        if (isStreaming) stopStreaming();
        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeThread.id ? { ...t, mode, updatedAt: Date.now() } : t
          )
        );
      } else {
        setDraftMode(mode);
      }
    },
    [activeThread, isStreaming, stopStreaming]
  );

  const handleChangeReasoning = useCallback(
    (reasoning: ReasoningDepth) => {
      if (activeThread) {
        setThreads((prev) =>
          prev.map((t) => (t.id === activeThread.id ? { ...t, reasoning } : t))
        );
      } else {
        setDraftReasoning(reasoning);
      }
    },
    [activeThread]
  );

  const handleToggleSearch = useCallback(() => {
    if (activeThread) {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id ? { ...t, useSearch: !t.useSearch } : t
        )
      );
    } else {
      setDraftUseSearch((prev) => !prev);
    }
  }, [activeThread]);

  const handleSelectThread = useCallback(
    (threadId: string) => {
      if (isStreaming) stopStreaming();
      setActiveThreadId(threadId);
    },
    [isStreaming, stopStreaming]
  );

  const handleDeleteThread = useCallback(
    (threadId: string) => {
      if (activeThreadId === threadId && isStreaming) {
        stopStreaming();
      }
      setThreads((prev) => prev.filter((t) => t.id !== threadId));
      if (activeThreadId === threadId) {
        setActiveThreadId(null);
      }
    },
    [activeThreadId, isStreaming, stopStreaming]
  );

  const handleExportMarkdown = useCallback(() => {
    if (!activeThread || activeThread.messages.length === 0) return;

    const lines: string[] = [
      `# ${activeThread.title}`,
      "",
      `Mode: ${getModeConfig(activeThread.mode).label}`,
      "",
      "---",
      "",
    ];

    for (const msg of activeThread.messages) {
      const speaker = msg.role === "user" ? "User" : "egi";
      lines.push(`## ${speaker}`);
      lines.push("");
      lines.push(msg.text || (msg.error ? `Error: ${msg.error}` : ""));
      if (msg.sources && msg.sources.length > 0) {
        lines.push("");
        lines.push("Sources:");
        for (const s of msg.sources) {
          lines.push(`- [${s.title}](${s.uri})`);
        }
      }
      lines.push("");
    }

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeThread.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "egi-thread"}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [activeThread]);

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <Sidebar
        activeMode={activeModeId}
        threads={threads}
        activeThreadId={activeThreadId}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNewThread={handleNewThread}
        onSelectMode={handleSelectMode}
        onSelectThread={handleSelectThread}
        onDeleteThread={handleDeleteThread}
      />

      <main className="flex-1 min-w-0 flex flex-col h-full">
        <WorkspaceHeader
          mode={activeMode}
          threadTitle={activeThread?.title ?? null}
          reasoning={activeReasoning}
          useSearch={activeUseSearch}
          canExport={Boolean(activeThread && activeThread.messages.length > 0)}
          darkMode={darkMode}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onChangeReasoning={handleChangeReasoning}
          onToggleSearch={handleToggleSearch}
          onExportMarkdown={handleExportMarkdown}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        />

        <MessageStream
          mode={activeMode}
          messages={activeThread?.messages ?? []}
          isStreaming={isStreaming}
          onSelectPrompt={(prompt) => handleSend(prompt, [])}
          onRegenerate={handleRegenerate}
        />

        <Composer
          mode={activeMode}
          reasoning={activeReasoning}
          useSearch={activeUseSearch}
          isStreaming={isStreaming}
          onSend={handleSend}
          onStop={stopStreaming}
        />
      </main>
    </div>
  );
}
