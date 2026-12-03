import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { Content, Part } from "@google/genai";
import type { EgiModeId, ReasoningDepth } from "./src/types/egi.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = "gemini-3.1-flash-lite";
const FALLBACK_MODEL = "gemini-4-hydrogen";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const SYSTEM_INSTRUCTIONS: Record<EgiModeId, string> = {
  general:
    "You are egi, a clear, accurate, and thoughtful AI assistant. Give direct, well-structured answers using Markdown when helpful. Do not invent facts or citations.",
  writer:
    "You are egi in Writing Studio mode. Craft crisp, natural prose with strong structure, rhythm, and clarity. When editing user drafts, preserve their voice while tightening phrasing, and offer concise rationale when useful.",
  coder:
    "You are egi in Code & Architecture mode. Write clean, idiomatic, production-ready code with clear edge-case handling. Explain architectural trade-offs concisely and use fenced code blocks with accurate language tags.",
  extractor:
    "You are egi in Data & JSON Extractor mode. Transform unstructured notes, logs, or prose into clean Markdown tables or valid JSON blocks. Preserve exact values from the source and flag any missing or ambiguous fields.",
  inspector:
    "You are egi in Document & Image Inspector mode. Analyze attached images, screenshots, or referenced web pages thoroughly. Describe concrete visual details, extract readable text accurately, and answer questions precisely.",
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
      timeout: 15000,
      retryOptions: {
        attempts: 1,
      },
    },
  });
}

function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function extractReadableErrorMessage(err: unknown): string {
  let msg = err instanceof Error ? err.message : String(err);
  for (let i = 0; i < 3; i++) {
    const trimmed = msg.trim();
    if (!trimmed.startsWith("{")) break;
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { message?: string };
        message?: string;
      };
      const inner = parsed?.error?.message ?? parsed?.message;
      if (typeof inner === "string" && inner.trim()) {
        msg = inner;
      } else {
        break;
      }
    } catch {
      break;
    }
  }
  return msg;
}

function isServiceUnavailableError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    status === 503 ||
    raw.includes("503") ||
    raw.toUpperCase().includes("UNAVAILABLE") ||
    raw.toLowerCase().includes("high demand")
  );
}

function isTransientOrUnavailable(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    isServiceUnavailableError(err) ||
    raw.toLowerCase().includes("aborted") ||
    raw.toLowerCase().includes("timeout")
  );
}

function formatUpstreamError(err: unknown): { status: number; message: string } {
  const rawMessage = extractReadableErrorMessage(err);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied") ||
    lower.includes("403") ||
    lower.includes("401")
  ) {
    return {
      status: 401,
      message:
        "The configured GEMINI_API_KEY was rejected by the Gemini API. Verify your key in Settings > Secrets.",
    };
  }

  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message:
        "Rate limit or quota reached for the current API key. Please wait a moment or check your quota in Settings > Secrets.",
    };
  }

  if (isServiceUnavailableError(err)) {
    return {
      status: 503,
      message:
        "The model is currently experiencing high demand. Please wait a few seconds and try again.",
    };
  }

  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      message: `Requested model (${PRIMARY_MODEL}) was not found or is unavailable for this key.`,
    };
  }

  return {
    status: 500,
    message: rawMessage || "An unexpected error occurred while contacting Gemini.",
  };
}

interface IncomingAttachment {
  mimeType?: unknown;
  data?: unknown;
}

interface IncomingMessage {
  role?: unknown;
  text?: unknown;
  attachments?: unknown;
}

function buildContents(messages: IncomingMessage[]): Content[] {
  const contents: Content[] = [];

  for (const msg of messages) {
    const role = msg.role === "model" ? "model" : "user";
    const parts: Part[] = [];

    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments as IncomingAttachment[]) {
        if (
          typeof att?.mimeType === "string" &&
          ALLOWED_IMAGE_MIMES.has(att.mimeType) &&
          typeof att?.data === "string" &&
          att.data.length > 0 &&
          att.data.length <= 10_000_000
        ) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.data,
            },
          });
        }
      }
    }

    const text = typeof msg.text === "string" ? msg.text.trim() : "";
    if (text.length > 0) {
      parts.push({ text });
    }

    if (parts.length > 0) {
      contents.push({ role, parts });
    }
  }

  return contents;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/chat/stream", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          "GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      messages?: unknown;
      mode?: unknown;
      reasoning?: unknown;
      useSearch?: unknown;
    };

    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: "At least one message is required." });
      return;
    }

    const mode: EgiModeId =
      body.mode === "writer" ||
      body.mode === "coder" ||
      body.mode === "extractor" ||
      body.mode === "inspector"
        ? body.mode
        : "general";

    const reasoning: ReasoningDepth =
      body.reasoning === "low" || body.reasoning === "high" ? body.reasoning : "medium";

    const useSearch = Boolean(body.useSearch);

    const contents = buildContents(body.messages as IncomingMessage[]);
    if (contents.length === 0) {
      res.status(400).json({ error: "Message content cannot be empty." });
      return;
    }

    const lastUserText =
      contents
        .filter((c) => c.role === "user")
        .at(-1)
        ?.parts?.map((p) => ("text" in p && typeof p.text === "string" ? p.text : ""))
        .join(" ") ?? "";

    const containsUrl = /https?:\/\/[^\s]+/i.test(lastUserText);

    const tools: Array<{ googleSearch?: Record<string, never>; urlContext?: Record<string, never> }> = [];
    if (useSearch) {
      tools.push({ googleSearch: {} });
    } else if (mode === "inspector" && containsUrl) {
      tools.push({ urlContext: {} });
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write(": connected\n\n");

    let clientClosed = false;
    const upstreamAbort = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) {
        clientClosed = true;
        upstreamAbort.abort();
      }
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const runModelStream = async (modelName: string) => {
      const thinkingConfig =
        reasoning === "low"
          ? { thinkingLevel: ThinkingLevel.LOW }
          : reasoning === "high"
            ? { thinkingLevel: ThinkingLevel.HIGH }
            : undefined;

      return ai.models.generateContentStream({
        model: modelName,
        contents,
        config: {
          abortSignal: upstreamAbort.signal,
          systemInstruction: SYSTEM_INSTRUCTIONS[mode],
          ...(thinkingConfig ? { thinkingConfig } : {}),
          ...(tools.length > 0 ? { tools } : {}),
        },
      });
    };

    try {
      let stream;
      try {
        stream = await runModelStream(PRIMARY_MODEL);
      } catch (primaryErr) {
        if (!clientClosed && isTransientOrUnavailable(primaryErr)) {
          stream = await runModelStream(FALLBACK_MODEL);
        } else {
          throw primaryErr;
        }
      }

      const seenUris = new Set<string>();
      const collectedSources: Array<{ title: string; uri: string }> = [];

      for await (const chunk of stream) {
        if (clientClosed) break;

        if (chunk.text) {
          writeEvent({ type: "delta", text: chunk.text });
        }

        const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(groundingChunks)) {
          for (const gChunk of groundingChunks) {
            const web = gChunk.web;
            if (web && isSafeHttpUrl(web.uri) && !seenUris.has(web.uri)) {
              seenUris.add(web.uri);
              collectedSources.push({
                title: typeof web.title === "string" && web.title.trim() ? web.title.trim() : web.uri,
                uri: web.uri,
              });
            }
          }
        }
      }

      if (!clientClosed) {
        if (collectedSources.length > 0) {
          writeEvent({ type: "sources", sources: collectedSources });
        }
        writeEvent({ type: "done" });
      }
    } catch (err) {
      if (!clientClosed) {
        const formatted = formatUpstreamError(err);
        writeEvent({ type: "error", message: formatted.message, status: formatted.status });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`egi server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start egi server:", err);
  process.exit(1);
});
