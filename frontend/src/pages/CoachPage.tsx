import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, MessageSquarePlus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  apiRequest,
  streamAgentChat,
  type ConversationItem,
} from "@/lib/api";

const SUGGESTED_PROMPTS = [
  "What is the difference between 'affect' and 'effect' with examples?",
  "How can I politely follow up on an internship application email?",
  "Explain when to use present perfect vs. simple past tense.",
  "Suggest 5 natural alternatives to 'very important' in academic writing.",
];

export function CoachPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(searchParams.get("conv"));
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<ConversationItem[]>("/api/agent/conversations")
      .then((list) => {
        setConversations(list);
        const paramId = searchParams.get("conv");
        if (paramId) {
          const found = list.find((c) => c.id === paramId);
          if (found) {
            setActiveId(found.id);
            setMessages(found.messages);
          }
        }
      })
      .catch(() => setConversations([]));
  }, [searchParams]);

  async function selectConversation(id: string) {
    setActiveId(id);
    setSearchParams({ conv: id });
    const conv = await apiRequest<ConversationItem>(`/api/agent/conversations/${id}`);
    setMessages(conv.messages);
  }

  function startNewConversation() {
    setActiveId(null);
    setMessages([]);
    setSearchParams({});
  }

  async function deleteConversation(id: string) {
    await apiRequest(`/api/agent/conversations/${id}`, { method: "DELETE" });
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      startNewConversation();
    }
  }

  async function sendMessage(text?: string) {
    const msg = (text ?? input).trim();
    if (!msg || streaming) return;
    if (!text) setInput("");
    setError(null);
    setStreaming(true);

    setMessages((prev) => [...prev, { role: "user", content: msg }, { role: "assistant", content: "" }]);

    let createdConvId = activeId;
    await streamAgentChat(
      { message: msg, conversation_id: activeId },
      {
        onMeta: (convId) => {
          createdConvId = convId;
          setActiveId(convId);
          setSearchParams({ conv: convId });
        },
        onToken: (token) => {
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last && last.role === "assistant") {
              copy[copy.length - 1] = { ...last, content: last.content + token };
            }
            return copy;
          });
        },
        onDone: () => {
          setStreaming(false);
          apiRequest<ConversationItem[]>("/api/agent/conversations").then(setConversations);
          if (createdConvId) setActiveId(createdConvId);
        },
        onError: (errMsg) => {
          setStreaming(false);
          setError(errMsg);
        },
      }
    );
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Conversation Sidebar */}
      <aside className="hidden md:flex md:w-64 flex-col border-r border-border bg-card">
        <div className="p-3 border-b border-border">
          <Button variant="outline" className="w-full justify-start" onClick={startNewConversation}>
            <MessageSquarePlus className="h-4 w-4" />
            New Conversation
          </Button>
        </div>
        <ScrollArea className="flex-1 p-2">
          <div className="space-y-1">
            {conversations.map((c) => (
              <div
                key={c.id}
                className={`group flex items-center justify-between rounded-md px-2.5 py-2 text-xs cursor-pointer ${
                  activeId === c.id ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                }`}
                onClick={() => selectConversation(c.id)}
              >
                <span className="truncate">{c.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteConversation(c.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive cursor-pointer"
                  title="Delete conversation"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </aside>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="border-b border-border px-6 py-3 flex items-center justify-between bg-card">
          <div>
            <h1 className="text-base font-semibold">English Learning Coach</h1>
            <p className="text-xs text-muted-foreground">
              Ask grammar questions, compare similar words, and practice natural English.
            </p>
          </div>
          <Button variant="outline" size="sm" className="md:hidden" onClick={startNewConversation}>
            New Chat
          </Button>
        </div>

        <ScrollArea className="flex-1 p-6">
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.length === 0 && (
              <div className="py-10 space-y-6">
                <div className="text-center space-y-1">
                  <h2 className="text-lg font-semibold">How can I help you improve today?</h2>
                  <p className="text-sm text-muted-foreground">
                    Try one of these prompts or ask any English communication question.
                  </p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="rounded-xl border border-border bg-card p-3.5 text-left text-xs hover:border-ring/60 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border border-border"
                  }`}
                >
                  {m.content || (streaming && idx === messages.length - 1 ? "Thinking..." : "")}
                </div>
              </div>
            ))}

            {error && (
              <div className="rounded-lg bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
                {error}
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="border-t border-border bg-card p-4">
          <div className="max-w-3xl mx-auto flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
              placeholder="Ask about grammar, vocabulary, tone, or usage..."
              disabled={streaming}
            />
            <Button onClick={() => sendMessage()} disabled={streaming || !input.trim()}>
              {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
