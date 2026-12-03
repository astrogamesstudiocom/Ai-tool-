import { useRef, useState } from "react";
import { ArrowUp, Paperclip, Square, X } from "lucide-react";
import type { ChatAttachment, ModeConfig, ReasoningDepth } from "../types/egi";

interface ComposerProps {
  mode: ModeConfig;
  reasoning: ReasoningDepth;
  useSearch: boolean;
  isStreaming: boolean;
  onSend: (text: string, attachments: ChatAttachment[]) => void;
  onStop: () => void;
}

const ACCEPTED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);
const MAX_FILE_BYTES = 6 * 1024 * 1024;
const MAX_ATTACHMENTS = 4;

function formatReasoningLabel(depth: ReasoningDepth): string {
  if (depth === "low") return "Fast";
  if (depth === "high") return "Deep";
  return "Balanced";
}

export function Composer({
  mode,
  reasoning,
  useSearch,
  isStreaming,
  onSend,
  onStop,
}: ComposerProps) {
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resizeTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  };

  const handleSubmit = () => {
    const trimmed = input.trim();
    if ((!trimmed && attachments.length === 0) || isStreaming) return;
    onSend(trimmed, attachments);
    setInput("");
    setAttachments([]);
    setFileError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFileError(null);

    const remainingSlots = MAX_ATTACHMENTS - attachments.length;
    if (remainingSlots <= 0) {
      setFileError(`You can attach up to ${MAX_ATTACHMENTS} images per message.`);
      return;
    }

    const selected = Array.from(files).slice(0, remainingSlots);
    const nextAttachments: ChatAttachment[] = [];

    for (const file of selected) {
      if (!ACCEPTED_MIME.has(file.type)) {
        setFileError("Only PNG, JPEG, WEBP, and GIF images are supported.");
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFileError(`"${file.name}" exceeds the 6 MB image limit.`);
        continue;
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      }).catch(() => "");

      const commaIdx = dataUrl.indexOf(",");
      if (commaIdx === -1) continue;

      nextAttachments.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        mimeType: file.type,
        data: dataUrl.slice(commaIdx + 1),
        previewUrl: dataUrl,
      });
    }

    if (nextAttachments.length > 0) {
      setAttachments((prev) => [...prev, ...nextAttachments]);
    }
  };

  return (
    <div className="px-4 sm:px-8 pb-5 pt-2 bg-gradient-to-t from-zinc-50 via-zinc-50 to-transparent dark:from-zinc-950 dark:via-zinc-950 shrink-0">
      <div className="w-full max-w-3xl mx-auto">
        {fileError && (
          <div className="mb-2 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
            <span>{fileError}</span>
            <button
              type="button"
              onClick={() => setFileError(null)}
              aria-label="Dismiss attachment warning"
              className="p-0.5 hover:opacity-75 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs focus-within:border-blue-600 dark:focus-within:border-blue-500 transition-colors">
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-3.5 pt-3">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="relative group rounded-lg border border-zinc-200 dark:border-zinc-700 overflow-hidden w-16 h-16 bg-zinc-100 dark:bg-zinc-800"
                >
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                    }
                    aria-label={`Remove ${att.name}`}
                    className="absolute top-1 right-1 p-0.5 rounded bg-zinc-950/75 text-white hover:bg-zinc-950 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              resizeTextarea(e.target);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={mode.placeholder}
            aria-label="Prompt input"
            className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none max-h-[200px]"
          />

          <div className="flex items-center justify-between gap-3 px-3 pb-2.5 pt-1">
            <div className="flex items-center gap-2 min-w-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach image"
                aria-label="Attach image"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Attach image</span>
              </button>

              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-400 dark:text-zinc-500 truncate">
                <span>{mode.shortLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{formatReasoningLabel(reasoning)}</span>
                {mode.supportsSearch && useSearch && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-blue-700 dark:text-blue-400">Web Search</span>
                  </>
                )}
              </span>
            </div>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!input.trim() && attachments.length === 0}
                aria-label="Send message"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Send</span>
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
