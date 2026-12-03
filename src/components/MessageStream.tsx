import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  Image as ImageIcon,
  RotateCcw,
} from "lucide-react";
import type { ChatMessage, ModeConfig } from "../types/egi";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface MessageStreamProps {
  mode: ModeConfig;
  messages: ChatMessage[];
  isStreaming: boolean;
  onSelectPrompt: (prompt: string) => void;
  onRegenerate: () => void;
}

function formatMessageTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CopyResponseButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

export function MessageStream({
  mode,
  messages,
  isStreaming,
  onSelectPrompt,
  onRegenerate,
}: MessageStreamProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, messages[messages.length - 1]?.text]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-10 flex flex-col justify-center">
        <div className="w-full max-w-3xl mx-auto">
          <div className="mb-8">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-2">
              {mode.label}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-950 dark:text-white text-balance">
              What would you like egi to work on?
            </h1>
            <p className="mt-3 text-base text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
              {mode.description}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mode.starterPrompts.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => onSelectPrompt(item.prompt)}
                className="group text-left p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-50/70 dark:hover:bg-zinc-900 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                    {item.title}
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                    {item.prompt}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors">
                  <span>Run prompt</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
      <div className="w-full max-w-3xl mx-auto space-y-6">
        {messages.map((msg, index) => {
          const isLastModel =
            msg.role === "model" && index === messages.length - 1;

          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] sm:max-w-[78%] rounded-xl px-4 py-3 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100">
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2.5">
                      {msg.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="relative overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-200/60 dark:bg-zinc-800 w-24 h-24 flex items-center justify-center"
                        >
                          {att.previewUrl ? (
                            <img
                              src={att.previewUrl}
                              alt={att.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-1 px-2 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                              <ImageIcon className="w-4 h-4" />
                              <span className="truncate w-full">{att.name}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                    {msg.text}
                  </p>
                </div>
              </div>
            );
          }

          return (
            <article
              key={msg.id}
              className="py-2 border-b border-zinc-100 dark:border-zinc-900 last:border-b-0"
            >
              <div className="flex items-center gap-2 mb-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-display font-semibold text-sm text-zinc-950 dark:text-white">
                  egi
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {formatMessageTime(msg.createdAt)}
                </span>
              </div>

              {msg.error ? (
                <div
                  role="alert"
                  className="p-4 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200 text-sm flex items-start gap-3"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">Request failed</div>
                    <p className="mt-1 text-xs leading-relaxed text-red-800 dark:text-red-300">
                      {msg.error}
                    </p>
                    {isLastModel && !isStreaming && (
                      <button
                        type="button"
                        onClick={onRegenerate}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-red-300 dark:border-red-800 bg-white dark:bg-zinc-900 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Try again</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : msg.text.length === 0 && isStreaming && isLastModel ? (
                <div className="py-2 text-sm text-zinc-500 dark:text-zinc-400">
                  Thinking...
                </div>
              ) : (
                <>
                  <MarkdownRenderer content={msg.text} />

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-zinc-200/80 dark:border-zinc-800">
                      <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-2">
                        Sources
                      </div>
                      <ul className="space-y-1.5">
                        {msg.sources.map((src) => (
                          <li key={src.uri} className="text-xs">
                            <a
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline break-all"
                            >
                              <span className="truncate max-w-md">{src.title}</span>
                              <ArrowUpRight className="w-3 h-3 shrink-0" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {!(isStreaming && isLastModel) && msg.text.length > 0 && (
                    <div className="mt-3 flex items-center gap-1">
                      <CopyResponseButton text={msg.text} />
                      {isLastModel && (
                        <button
                          type="button"
                          onClick={onRegenerate}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Regenerate</span>
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </article>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
