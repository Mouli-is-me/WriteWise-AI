export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

const TOKEN_KEY = "writewise_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(0, "Unable to reach the WriteWise server. Please check your connection.");
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore parse failure
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export interface UserPreferences {
  preferred_tone: string;
  english_level: string;
  writing_preferences: Record<string, unknown>;
}

export interface User {
  id: string;
  name: string;
  email: string;
  created_at: string;
  preferences?: UserPreferences | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface DocumentItem {
  id: string;
  user_id: string;
  title: string;
  content: string;
  plain_text: string;
  word_count: number;
  created_at: string;
  updated_at: string;
}

export interface WritingIssue {
  original: string;
  suggestion: string;
  category: string;
  explanation: string;
  severity: "low" | "medium" | "high";
}

export interface WritingAnalysisPayload {
  original_text: string;
  improved_text: string;
  overall_assessment: string;
  issues: WritingIssue[];
  alternative_expressions: string[];
  learning_takeaways: string[];
  confidence: "low" | "medium" | "high";
}

export interface WritingAnalysisRecord {
  id: string;
  document_id: string | null;
  context_type: string;
  target_tone: string;
  original_text: string;
  improved_text: string;
  analysis_result: WritingAnalysisPayload;
  status: string;
  created_at: string;
}

export interface EvaluationDimension {
  dimension: string;
  rating: string;
  feedback: string;
  recommendation: string;
}

export interface WritingEvaluationPayload {
  summary: string;
  disclaimer: string;
  dimensions: EvaluationDimension[];
  priority_next_steps: string[];
  confidence: string;
}

export interface ExplainMistakesPayload {
  summary: string;
  explanations: {
    mistake: string;
    correction: string;
    rule_summary: string;
    why_it_matters: string;
    practice_tip: string;
  }[];
  recommended_exercise: string;
}

export interface GenerateDraftPayload {
  suggested_title: string;
  draft_text: string;
  structure_notes: string[];
  placeholders_to_fill: string[];
}

export interface ThanglishConversionPayload {
  original_thanglish: string;
  natural_english: string;
  formal_english: string;
  casual_english: string;
  phrase_breakdown: {
    thanglish_phrase: string;
    english_meaning: string;
    explanation: string;
  }[];
  learning_notes: string[];
}

export interface AgentExecuteResponse {
  conversation_id: string;
  intent: {
    category: string;
    summary: string;
    content_type: string;
    intended_audience: string;
    desired_tone: string;
    modifies_document: boolean;
  };
  tools_used: string[];
  tool_outputs: Record<string, unknown>;
  quality_check?: {
    passed: boolean;
    meaning_preserved: boolean;
    tone_consistent: boolean;
    notes: string;
    disclaimer: string;
  } | null;
  assistant_message: string;
  proposed_text: string | null;
  requires_user_approval: boolean;
}

export interface MessageItem {
  id: string;
  role: string;
  content: string;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface ConversationItem {
  id: string;
  title: string;
  document_id: string | null;
  created_at: string;
  updated_at: string;
  messages: MessageItem[];
}

export async function streamAgentChat(
  body: {
    message: string;
    conversation_id?: string | null;
    document_id?: string | null;
    document_text?: string | null;
  },
  handlers: {
    onMeta?: (conversationId: string) => void;
    onToken: (token: string) => void;
    onDone?: (conversationId: string) => void;
    onError: (message: string) => void;
  }
) {
  const token = getStoredToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/agent/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    handlers.onError("Unable to reach the WriteWise server. Please check your connection.");
    return;
  }

  if (!res.ok || !res.body) {
    let detail = `Stream failed (${res.status})`;
    try {
      const err = await res.json();
      detail = err.detail || detail;
    } catch {
      // ignore
    }
    handlers.onError(detail);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() || "";
    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      try {
        const evt = JSON.parse(jsonStr);
        if (evt.type === "meta" && evt.conversation_id) {
          handlers.onMeta?.(evt.conversation_id);
        } else if (evt.type === "token" && typeof evt.content === "string") {
          handlers.onToken(evt.content);
        } else if (evt.type === "done" && evt.conversation_id) {
          handlers.onDone?.(evt.conversation_id);
        } else if (evt.type === "error") {
          handlers.onError(evt.detail || "AI streaming error");
        }
      } catch {
        // ignore malformed chunk
      }
    }
  }
}
