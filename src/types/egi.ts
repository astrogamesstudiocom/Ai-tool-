export type EgiModeId = "general" | "writer" | "coder" | "extractor" | "inspector";

export type ReasoningDepth = "low" | "medium" | "high";

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  data: string; // base64 without data URL prefix
  previewUrl?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  attachments?: ChatAttachment[];
  sources?: GroundingSource[];
  createdAt: number;
  error?: string;
}

export interface EgiThread {
  id: string;
  title: string;
  mode: EgiModeId;
  reasoning: ReasoningDepth;
  useSearch: boolean;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface ModeConfig {
  id: EgiModeId;
  label: string;
  shortLabel: string;
  description: string;
  placeholder: string;
  supportsSearch: boolean;
  starterPrompts: {
    title: string;
    prompt: string;
  }[];
}
