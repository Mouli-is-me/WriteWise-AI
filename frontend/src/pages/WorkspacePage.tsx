import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  FilePlus,
  HelpCircle,
  Loader2,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/editor/RichTextEditor";
import {
  apiRequest,
  type AgentExecuteResponse,
  type DocumentItem,
  type ExplainMistakesPayload,
  type GenerateDraftPayload,
  type ThanglishConversionPayload,
  type WritingAnalysisRecord,
  type WritingEvaluationPayload,
} from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";

const CONTEXT_OPTIONS = [
  { value: "general", label: "General Writing" },
  { value: "professional_email", label: "Professional Email" },
  { value: "academic_assignment", label: "Academic Assignment" },
  { value: "report", label: "Report" },
  { value: "essay", label: "Essay" },
  { value: "internship_application", label: "Internship Application" },
  { value: "formal_request", label: "Formal Request" },
  { value: "presentation", label: "Presentation" },
  { value: "casual_conversation", label: "Casual Conversation" },
  { value: "social_media", label: "Social Media Caption" },
];

const TONE_OPTIONS = [
  { value: "natural", label: "Natural" },
  { value: "professional", label: "Professional" },
  { value: "formal", label: "Formal" },
  { value: "casual", label: "Casual" },
  { value: "friendly", label: "Friendly" },
  { value: "academic", label: "Academic" },
  { value: "persuasive", label: "Persuasive" },
  { value: "concise", label: "Concise" },
];

export function WorkspacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [activeDoc, setActiveDoc] = useState<DocumentItem | null>(null);
  const [title, setTitle] = useState("Untitled Document");
  const [content, setContent] = useState("");
  const [plainText, setPlainText] = useState("");
  const [selectedText, setSelectedText] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [contextType, setContextType] = useState("general");
  const [targetTone, setTargetTone] = useState(
    user?.preferences?.preferred_tone || "professional"
  );

  // AI state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<WritingAnalysisRecord | null>(null);
  const [manualDraft, setManualDraft] = useState("");
  const [isEditingManual, setIsEditingManual] = useState(false);
  const [evaluation, setEvaluation] = useState<WritingEvaluationPayload | null>(null);
  const [explanation, setExplanation] = useState<ExplainMistakesPayload | null>(null);

  // Sidebar Assistant chat
  const [chatInput, setChatInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<
    { role: "user" | "assistant"; content: string; toolsUsed?: string[] }[]
  >([]);

  // Content Generator & Thanglish Converter
  const [studioMode, setStudioMode] = useState<"generate" | "thanglish">("generate");
  const [contentKind, setContentKind] = useState("email");
  const [genPrompt, setGenPrompt] = useState("");
  const [genKeyPoints, setGenKeyPoints] = useState("");
  const [generatedDraft, setGeneratedDraft] = useState<GenerateDraftPayload | null>(null);
  const [thanglishInput, setThanglishInput] = useState("");
  const [thanglishResult, setThanglishResult] = useState<ThanglishConversionPayload | null>(null);

  useEffect(() => {
    apiRequest<DocumentItem[]>("/api/documents").then((docs) => {
      setDocuments(docs);
      const paramId = searchParams.get("doc");
      const target = (paramId && docs.find((d) => d.id === paramId)) || docs[0] || null;
      if (target) {
        setActiveDoc(target);
        setTitle(target.title);
        setContent(target.content);
        setPlainText(target.plain_text);
      }
    });
  }, [searchParams]);

  async function handleNew() {
    const doc = await apiRequest<DocumentItem>("/api/documents", {
      method: "POST",
      body: JSON.stringify({ title: "Untitled Document", content: "" }),
    });
    setDocuments((prev) => [doc, ...prev]);
    setActiveDoc(doc);
    setTitle(doc.title);
    setContent(doc.content);
    setPlainText(doc.plain_text);
    setAnalysis(null);
    setEvaluation(null);
    setSearchParams({ doc: doc.id });
  }

  async function handleSave(overrideContent?: string) {
    setSaving(true);
    setStatusMsg(null);
    const htmlToSave = overrideContent ?? content;
    try {
      if (!activeDoc) {
        const created = await apiRequest<DocumentItem>("/api/documents", {
          method: "POST",
          body: JSON.stringify({ title, content: htmlToSave }),
        });
        setDocuments((prev) => [created, ...prev]);
        setActiveDoc(created);
        setSearchParams({ doc: created.id });
      } else {
        const updated = await apiRequest<DocumentItem>(`/api/documents/${activeDoc.id}`, {
          method: "PUT",
          body: JSON.stringify({ title, content: htmlToSave }),
        });
        setActiveDoc(updated);
        setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      }
      setStatusMsg("Saved");
    } finally {
      setSaving(false);
      setTimeout(() => setStatusMsg(null), 2000);
    }
  }

  async function handleDelete() {
    if (!activeDoc) return;
    await apiRequest(`/api/documents/${activeDoc.id}`, { method: "DELETE" });
    const remaining = documents.filter((d) => d.id !== activeDoc.id);
    setDocuments(remaining);
    const next = remaining[0] || null;
    setActiveDoc(next);
    setTitle(next?.title || "Untitled Document");
    setContent(next?.content || "");
    setPlainText(next?.plain_text || "");
    setSearchParams(next ? { doc: next.id } : {});
  }

  function handleSelectDoc(id: string) {
    const found = documents.find((d) => d.id === id);
    if (found) {
      setActiveDoc(found);
      setTitle(found.title);
      setContent(found.content);
      setPlainText(found.plain_text);
      setAnalysis(null);
      setEvaluation(null);
      setSearchParams({ doc: found.id });
    }
  }

  function getTargetText(): string {
    return (selectedText || plainText).trim();
  }

  async function runAnalyze() {
    const text = getTargetText();
    if (!text) return;
    setAiLoading(true);
    setAiError(null);
    setExplanation(null);
    try {
      const res = await apiRequest<WritingAnalysisRecord>("/api/writing/analyze", {
        method: "POST",
        body: JSON.stringify({
          text,
          document_id: activeDoc?.id ?? null,
          context_type: contextType,
          target_tone: targetTone,
        }),
      });
      setAnalysis(res);
      setManualDraft(res.improved_text);
      setIsEditingManual(false);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function runRewrite(customInstruction?: string, overrideTone?: string) {
    const text = getTargetText();
    if (!text) return;
    setAiLoading(true);
    setAiError(null);
    setExplanation(null);
    try {
      const res = await apiRequest<WritingAnalysisRecord>("/api/writing/rewrite", {
        method: "POST",
        body: JSON.stringify({
          text,
          document_id: activeDoc?.id ?? null,
          context_type: contextType,
          target_tone: overrideTone || targetTone,
          instruction: customInstruction,
        }),
      });
      setAnalysis(res);
      setManualDraft(res.improved_text);
      setIsEditingManual(false);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Rewrite failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function runEvaluate() {
    const text = getTargetText();
    if (!text) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiRequest<WritingEvaluationPayload>("/api/writing/evaluate", {
        method: "POST",
        body: JSON.stringify({
          text,
          context_type: contextType,
          target_tone: targetTone,
        }),
      });
      setEvaluation(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Evaluation failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function runExplain() {
    const text = getTargetText();
    if (!text) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiRequest<ExplainMistakesPayload>("/api/writing/explain", {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      setExplanation(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Explanation failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleAcceptSuggestion() {
    if (!analysis) return;
    const textToApply = isEditingManual ? manualDraft : analysis.improved_text;
    const escapeHtml = (s: string) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    let nextHtml: string;
    if (selectedText && plainText.includes(selectedText)) {
      const updatedPlain = plainText.replace(selectedText, textToApply);
      nextHtml = updatedPlain
        .split(/\n+/)
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("");
    } else {
      nextHtml = textToApply
        .split(/\n+/)
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("");
    }

    setContent(nextHtml);
    await apiRequest(`/api/writing/analyses/${analysis.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision: isEditingManual ? "partial" : "accepted" }),
    });
    await handleSave(nextHtml);
    setAnalysis(null);
  }

  async function handleRejectSuggestion() {
    if (!analysis) return;
    await apiRequest(`/api/writing/analyses/${analysis.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision: "rejected" }),
    });
    setAnalysis(null);
  }

  async function handleSendAssistant() {
    const msg = chatInput.trim();
    if (!msg) return;
    setChatInput("");
    setChatMessages((prev) => [...prev, { role: "user", content: msg }]);
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiRequest<AgentExecuteResponse>("/api/agent/execute", {
        method: "POST",
        body: JSON.stringify({
          message: msg,
          document_text: plainText,
          selected_text: selectedText || null,
          document_id: activeDoc?.id ?? null,
          context_type: contextType,
          target_tone: targetTone,
          conversation_id: conversationId,
        }),
      });
      setConversationId(res.conversation_id);
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.assistant_message,
          toolsUsed: res.tools_used,
        },
      ]);
      if (res.proposed_text && res.requires_user_approval) {
        setManualDraft(res.proposed_text);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Assistant request failed");
    } finally {
      setAiLoading(false);
    }
  }

  function insertTextIntoEditor(textToInsert: string, suggestedTitle?: string) {
    const escapeHtml = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const newParagraphs = textToInsert
      .split(/\n+/)
      .filter((p) => p.trim())
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");
    const combined = plainText.trim() ? `${content}${newParagraphs}` : newParagraphs;
    setContent(combined);
    if (suggestedTitle && title === "Untitled Document") {
      setTitle(suggestedTitle);
    }
  }

  async function handleGenerateContent() {
    if (!genPrompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiRequest<GenerateDraftPayload>("/api/writing/generate", {
        method: "POST",
        body: JSON.stringify({
          prompt: genPrompt.trim(),
          content_kind: contentKind,
          context_type: contextType,
          target_tone: targetTone,
          key_points: genKeyPoints.trim() || null,
        }),
      });
      setGeneratedDraft(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Content generation failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleConvertThanglish() {
    if (!thanglishInput.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiRequest<ThanglishConversionPayload>("/api/writing/thanglish", {
        method: "POST",
        body: JSON.stringify({
          text: thanglishInput.trim(),
          context_type: contextType,
          target_tone: targetTone,
        }),
      });
      setThanglishResult(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Thanglish conversion failed");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="flex h-full flex-col lg:flex-row overflow-hidden">
      {/* Left / Main Editor Area */}
      <div className="flex-1 flex flex-col min-w-0 p-4 md:p-6 gap-4 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="text-base font-semibold max-w-xs"
              placeholder="Document title"
            />
            {documents.length > 0 && (
              <Select value={activeDoc?.id || ""} onValueChange={handleSelectDoc}>
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="Switch document" />
                </SelectTrigger>
                <SelectContent>
                  {documents.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="flex items-center gap-2">
            {statusMsg && <span className="text-xs text-muted-foreground">{statusMsg}</span>}
            <Button variant="outline" size="sm" onClick={handleNew}>
              <FilePlus className="h-4 w-4" />
              New
            </Button>
            <Button size="sm" onClick={() => handleSave()} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save"}
            </Button>
            {activeDoc && (
              <Button variant="ghost" size="icon" onClick={handleDelete} title="Delete document">
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        </div>

        <RichTextEditor
          content={content}
          onChange={(html, text) => {
            setContent(html);
            setPlainText(text);
          }}
          onSelectionChange={setSelectedText}
        />

        {/* Assisted Comparison & User Approval Panel */}
        {analysis && (
          <Card className="border-ring/40">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm">Suggested Revision (Review Before Applying)</CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">
                    {analysis.analysis_result.overall_assessment}
                  </p>
                </div>
                <Badge variant="accent">Confidence: {analysis.analysis_result.confidence}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-border bg-muted/40 p-3">
                  <p className="text-[11px] font-medium uppercase text-muted-foreground mb-1">
                    Original
                  </p>
                  <p className="text-sm whitespace-pre-wrap">{analysis.original_text}</p>
                </div>
                <div className="rounded-lg border border-ring/30 bg-accent/20 p-3">
                  <p className="text-[11px] font-medium uppercase text-muted-foreground mb-1">
                    Improved {isEditingManual ? "(Editing Manually)" : ""}
                  </p>
                  {isEditingManual ? (
                    <Textarea
                      value={manualDraft}
                      onChange={(e) => setManualDraft(e.target.value)}
                      rows={5}
                    />
                  ) : (
                    <p className="text-sm whitespace-pre-wrap">{analysis.improved_text}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={handleAcceptSuggestion}>
                  <Check className="h-4 w-4" />
                  Accept Suggestion
                </Button>
                <Button size="sm" variant="outline" onClick={handleRejectSuggestion}>
                  <X className="h-4 w-4" />
                  Reject
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsEditingManual((v) => !v)}
                >
                  {isEditingManual ? "Preview Suggestion" : "Edit Manually"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => runRewrite()} disabled={aiLoading}>
                  <RefreshCw className="h-4 w-4" />
                  Regenerate
                </Button>
                <Button size="sm" variant="ghost" onClick={runExplain} disabled={aiLoading}>
                  <HelpCircle className="h-4 w-4" />
                  Explain Corrections
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right Sidebar: Tools, Suggestions & Assistant */}
      <aside className="w-full lg:w-[400px] border-t lg:border-t-0 lg:border-l border-border bg-card flex flex-col overflow-hidden">
        <div className="p-4 border-b border-border space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-medium text-muted-foreground">Context</label>
              <Select value={contextType} onValueChange={setContextType}>
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONTEXT_OPTIONS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-muted-foreground">Tone</label>
              <Select value={targetTone} onValueChange={setTargetTone}>
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TONE_OPTIONS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedText && (
            <div className="rounded-md border border-border bg-muted/40 p-2">
              <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                Selected Text Active
              </p>
              <p className="text-xs line-clamp-2 mt-0.5">{selectedText}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" onClick={runAnalyze} disabled={aiLoading || !getTargetText()}>
              {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Check Grammar
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => runRewrite()}
              disabled={aiLoading || !getTargetText()}
            >
              <Wand2 className="h-3.5 w-3.5" />
              Improve
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => runRewrite("Simplify and improve clarity", "concise")}
              disabled={aiLoading || !getTargetText()}
            >
              Simplify
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={runEvaluate}
              disabled={aiLoading || !getTargetText()}
            >
              Evaluate
            </Button>
          </div>

          {aiError && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {aiError}
            </div>
          )}
        </div>

        <Tabs defaultValue="feedback" className="flex-1 flex flex-col overflow-hidden p-4 pt-3">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="feedback" className="text-xs">Issues</TabsTrigger>
            <TabsTrigger value="studio" className="text-xs">Create &amp; Thanglish</TabsTrigger>
            <TabsTrigger value="assistant" className="text-xs">Assistant</TabsTrigger>
          </TabsList>

          <TabsContent value="feedback" className="flex-1 overflow-hidden">
            <ScrollArea className="h-full pr-2">
              <div className="space-y-3 pb-4">
                {analysis && analysis.analysis_result.issues.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">
                      Detected Issues ({analysis.analysis_result.issues.length})
                    </p>
                    {analysis.analysis_result.issues.map((issue, idx) => (
                      <div key={idx} className="rounded-lg border border-border p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className="capitalize">
                            {issue.category}
                          </Badge>
                          <Badge
                            variant={
                              issue.severity === "high"
                                ? "destructive"
                                : issue.severity === "medium"
                                  ? "warning"
                                  : "secondary"
                            }
                          >
                            {issue.severity}
                          </Badge>
                        </div>
                        <p className="text-xs line-through text-muted-foreground">
                          {issue.original}
                        </p>
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          {issue.suggestion}
                        </p>
                        <p className="text-xs text-muted-foreground">{issue.explanation}</p>
                      </div>
                    ))}
                  </div>
                )}

                {analysis && analysis.analysis_result.learning_takeaways.length > 0 && (
                  <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
                    <p className="text-xs font-semibold">Learning Takeaways</p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-muted-foreground">
                      {analysis.analysis_result.learning_takeaways.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {explanation && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                      Detailed Explanations
                    </p>
                    <p className="text-xs">{explanation.summary}</p>
                    {explanation.explanations.map((item, i) => (
                      <div key={i} className="rounded-lg border border-border p-3 space-y-1">
                        <p className="text-xs font-medium">{item.rule_summary}</p>
                        <p className="text-xs text-muted-foreground">{item.why_it_matters}</p>
                        <p className="text-xs text-ring">Tip: {item.practice_tip}</p>
                      </div>
                    ))}
                    {explanation.recommended_exercise && (
                      <div className="rounded-lg bg-accent/40 p-3 text-xs">
                        <span className="font-semibold">Practice Exercise: </span>
                        {explanation.recommended_exercise}
                      </div>
                    )}
                  </div>
                )}

                {evaluation && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                      Writing Evaluation
                    </p>
                    <p className="text-xs">{evaluation.summary}</p>
                    <p className="text-[11px] text-muted-foreground italic">
                      {evaluation.disclaimer}
                    </p>
                    {evaluation.dimensions.map((d) => (
                      <div key={d.dimension} className="rounded-lg border border-border p-2.5 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium capitalize">
                            {d.dimension.replace("_", " ")}
                          </span>
                          <Badge variant="secondary" className="capitalize">
                            {d.rating.replace("_", " ")}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{d.feedback}</p>
                        <p className="text-xs text-ring">{d.recommendation}</p>
                      </div>
                    ))}
                  </div>
                )}

                {!analysis && !evaluation && !explanation && (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Write or select text in the editor, then click Check Grammar, Improve, Simplify, or Evaluate.
                  </p>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="studio" className="flex-1 overflow-hidden">
            <ScrollArea className="h-full pr-2">
              <div className="space-y-3 pb-4">
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    size="sm"
                    variant={studioMode === "generate" ? "default" : "outline"}
                    onClick={() => setStudioMode("generate")}
                  >
                    Generate Draft
                  </Button>
                  <Button
                    size="sm"
                    variant={studioMode === "thanglish" ? "default" : "outline"}
                    onClick={() => setStudioMode("thanglish")}
                  >
                    Thanglish → EN
                  </Button>
                </div>

                {studioMode === "generate" ? (
                  <div className="space-y-2.5">
                    <div>
                      <label className="text-[11px] font-medium text-muted-foreground">
                        Content Type
                      </label>
                      <Select value={contentKind} onValueChange={setContentKind}>
                        <SelectTrigger className="h-8 text-xs mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="prompt">AI / Writing Prompt</SelectItem>
                          <SelectItem value="essay">Essay</SelectItem>
                          <SelectItem value="email">Email</SelectItem>
                          <SelectItem value="instagram_caption">Instagram Caption</SelectItem>
                          <SelectItem value="whatsapp_message">WhatsApp Message</SelectItem>
                          <SelectItem value="report">Report</SelectItem>
                          <SelectItem value="formal_request">Formal Request</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Textarea
                      value={genPrompt}
                      onChange={(e) => setGenPrompt(e.target.value)}
                      placeholder="Describe what you want to write (e.g., 'Leave request email to manager for Friday' or 'Instagram caption for college hackathon win')..."
                      rows={3}
                      className="text-xs"
                    />
                    <Input
                      value={genKeyPoints}
                      onChange={(e) => setGenKeyPoints(e.target.value)}
                      placeholder="Optional key points..."
                      className="text-xs"
                    />
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={handleGenerateContent}
                      disabled={aiLoading || genPrompt.trim().length < 3}
                    >
                      {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                      Generate {contentKind.replace("_", " ")}
                    </Button>

                    {generatedDraft && (
                      <div className="rounded-lg border border-border p-3 space-y-2 bg-muted/30">
                        <p className="text-xs font-semibold">{generatedDraft.suggested_title}</p>
                        <p className="text-xs whitespace-pre-wrap">{generatedDraft.draft_text}</p>
                        {generatedDraft.placeholders_to_fill.length > 0 && (
                          <p className="text-[11px] text-muted-foreground">
                            Fill in: {generatedDraft.placeholders_to_fill.join(", ")}
                          </p>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full"
                          onClick={() =>
                            insertTextIntoEditor(
                              generatedDraft.draft_text,
                              generatedDraft.suggested_title
                            )
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Insert into Editor
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <Textarea
                      value={thanglishInput}
                      onChange={(e) => setThanglishInput(e.target.value)}
                      placeholder="Type Thanglish here (e.g., 'Iniku konjam work load jasthi, naan nalaiku morning anupuren')..."
                      rows={3}
                      className="text-xs"
                    />
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={handleConvertThanglish}
                      disabled={aiLoading || !thanglishInput.trim()}
                    >
                      {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      Convert to English
                    </Button>

                    {thanglishResult && (
                      <div className="space-y-2">
                        {[
                          { label: "Natural English", text: thanglishResult.natural_english },
                          { label: "Formal English", text: thanglishResult.formal_english },
                          { label: "Casual English", text: thanglishResult.casual_english },
                        ].map((v) => (
                          <div key={v.label} className="rounded-lg border border-border p-2.5 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-semibold uppercase text-muted-foreground">
                                {v.label}
                              </span>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2 text-[11px]"
                                onClick={() => insertTextIntoEditor(v.text)}
                              >
                                Insert
                              </Button>
                            </div>
                            <p className="text-xs">{v.text}</p>
                          </div>
                        ))}
                        {thanglishResult.phrase_breakdown.length > 0 && (
                          <div className="rounded-lg border border-border bg-muted/30 p-2.5 space-y-1">
                            <p className="text-[11px] font-semibold">Phrase Breakdown</p>
                            {thanglishResult.phrase_breakdown.map((p, i) => (
                              <p key={i} className="text-[11px] text-muted-foreground">
                                <span className="font-medium text-foreground">{p.thanglish_phrase}</span>{" "}
                                → {p.english_meaning} ({p.explanation})
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="assistant" className="flex-1 flex flex-col overflow-hidden gap-2">
            <ScrollArea className="flex-1 pr-2">
              <div className="space-y-3 pb-2">
                {chatMessages.length === 0 && (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Ask Kishore-Mouli AI Assist to improve a paragraph, adjust tone, or explain an English rule.
                  </p>
                )}
                {chatMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg p-3 text-xs space-y-1 ${
                      m.role === "user"
                        ? "bg-primary text-primary-foreground ml-6"
                        : "bg-muted mr-4"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>
                    {m.toolsUsed && m.toolsUsed.length > 0 && (
                      <p className="text-[10px] opacity-75">
                        Tools: {m.toolsUsed.join(", ")}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
            <div className="flex gap-2 pt-2 border-t border-border">
              <Input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSendAssistant()}
                placeholder="Ask Kishore-Mouli AI Assist..."
                className="text-xs"
              />
              <Button size="icon" onClick={handleSendAssistant} disabled={aiLoading || !chatInput.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </aside>
    </div>
  );
}
