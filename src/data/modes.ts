import type { ModeConfig } from "../types/egi";

export const EGI_MODES: ModeConfig[] = [
  {
    id: "general",
    label: "General Assistant",
    shortLabel: "Assistant",
    description:
      "Fast reasoning, everyday problem-solving, and optional live web search grounding.",
    placeholder: "Ask egi a question, paste context, or explore an idea...",
    supportsSearch: true,
    starterPrompts: [
      {
        title: "Decision Trade-Offs",
        prompt:
          "Compare PostgreSQL vs SQLite for a small internal tool with 20 daily users. Summarize trade-offs in a concise table.",
      },
      {
        title: "Concept Breakdown",
        prompt:
          "Explain how Server-Sent Events (SSE) differ from WebSockets and when each is the better engineering choice.",
      },
      {
        title: "Weekly Planning",
        prompt:
          "Help me structure a focused 5-day sprint plan to ship an MVP web app, including daily milestones and risk checks.",
      },
    ],
  },
  {
    id: "writer",
    label: "Writing Studio",
    shortLabel: "Writer",
    description:
      "Draft, tighten, and restructure memos, emails, documentation, and product copy.",
    placeholder: "Paste a draft to tighten, or describe what you want to write...",
    supportsSearch: false,
    starterPrompts: [
      {
        title: "Tighten Product Copy",
        prompt:
          "Rewrite this announcement to be clear, confident, and under 80 words without buzzwords: 'We are thrilled to unveil our revolutionary next-gen AI platform that empowers synergy across your entire workflow.'",
      },
      {
        title: "Executive Summary",
        prompt:
          "Draft a 3-paragraph project kickoff memo outlining goals, scope boundaries, and timeline for a customer portal redesign.",
      },
      {
        title: "Clear Release Notes",
        prompt:
          "Write crisp user-facing release notes for an update that adds keyboard shortcuts, CSV export, and dark mode.",
      },
    ],
  },
  {
    id: "coder",
    label: "Code & Architecture",
    shortLabel: "Code",
    description:
      "Generate clean code, review functions for edge cases, and design APIs.",
    placeholder: "Paste code to review, describe a bug, or ask for an implementation...",
    supportsSearch: true,
    starterPrompts: [
      {
        title: "TypeScript Retry Utility",
        prompt:
          "Write a clean, well-typed TypeScript exponential backoff retry helper with AbortSignal support and jitter.",
      },
      {
        title: "SQL Query Optimization",
        prompt:
          "Explain common causes of slow pagination with OFFSET/LIMIT in large tables and show a keyset pagination example in SQL.",
      },
      {
        title: "API Error Schema",
        prompt:
          "Design a consistent REST API error response structure in TypeScript with Express middleware handling.",
      },
    ],
  },
  {
    id: "extractor",
    label: "Data & JSON Extractor",
    shortLabel: "Extractor",
    description:
      "Convert unstructured notes, transcripts, or logs into clean tables and JSON.",
    placeholder: "Paste raw notes, meeting text, or logs to structure...",
    supportsSearch: false,
    starterPrompts: [
      {
        title: "Action Items to Table",
        prompt:
          "Extract owners, tasks, and due dates into a Markdown table: 'Maya will finalize the Q3 budget by Friday. Liam needs to update the staging SSL cert before Wednesday noon. Sara is reviewing vendor quotes next Tuesday.'",
      },
      {
        title: "Invoice Text to JSON",
        prompt:
          "Convert this line into structured JSON with vendor, amount, currency, and date: 'Paid CloudHost Inc $148.50 USD on 2026-11-18 for compute cluster renewal.'",
      },
      {
        title: "Normalize Contact List",
        prompt:
          "Parse and clean these messy entries into a consistent table: 'alex@north.io (Alex Kim - Design), Samira Patel <samira@build.co> Engineering Lead'.",
      },
    ],
  },
  {
    id: "inspector",
    label: "Image & URL Inspector",
    shortLabel: "Inspector",
    description:
      "Attach screenshots, diagrams, or paste URLs for visual analysis and extraction.",
    placeholder: "Attach an image or paste a URL and ask what to inspect...",
    supportsSearch: false,
    starterPrompts: [
      {
        title: "Summarize a Webpage",
        prompt:
          "Summarize the core documentation structure and key takeaways from https://react.dev/learn",
      },
      {
        title: "UI Critique Checklist",
        prompt:
          "Give me a structured 6-point visual hierarchy and accessibility checklist I can use when uploading UI screenshots here.",
      },
      {
        title: "OCR & Table Capture",
        prompt:
          "When I attach a photo of a receipt, whiteboard, or chart, extract all visible text and numbers into a clean Markdown table.",
      },
    ],
  },
];

export function getModeConfig(id: string): ModeConfig {
  return EGI_MODES.find((m) => m.id === id) ?? EGI_MODES[0];
}
