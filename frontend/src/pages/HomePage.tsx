import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  FileEdit,
  FileText,
  MessageSquare,
  Plus,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest, type DocumentItem } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";

export function HomePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<DocumentItem[]>("/api/documents")
      .then(setDocuments)
      .catch(() => setDocuments([]))
      .finally(() => setLoading(false));
  }, []);

  async function handleNewDocument() {
    const doc = await apiRequest<DocumentItem>("/api/documents", {
      method: "POST",
      body: JSON.stringify({ title: "Untitled Document", content: "" }),
    });
    navigate(`/workspace?doc=${doc.id}`);
  }

  const totalWords = documents.reduce((acc, d) => acc + d.word_count, 0);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome back, {user?.name?.split(" ")[0] || "Writer"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Write Better. Speak Confidently. Communicate Intelligently.
          </p>
        </div>
        <Button onClick={handleNewDocument}>
          <Plus className="h-4 w-4" />
          New Document
        </Button>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card
          className="cursor-pointer hover:border-ring/60 transition-colors"
          onClick={() => navigate("/workspace")}
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <FileEdit className="h-5 w-5 text-ring" />
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="mt-2">Writing Workspace</CardTitle>
            <CardDescription>
              Draft, analyze grammar, adjust tone, and review AI suggestions.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card
          className="cursor-pointer hover:border-ring/60 transition-colors"
          onClick={() => navigate("/coach")}
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <MessageSquare className="h-5 w-5 text-ring" />
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="mt-2">AI Coach</CardTitle>
            <CardDescription>
              Ask English grammar questions, compare words, and practice expressions.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card
          className="cursor-pointer hover:border-ring/60 transition-colors"
          onClick={() => navigate("/vocabulary")}
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <BookOpen className="h-5 w-5 text-ring" />
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="mt-2">Vocabulary Bank</CardTitle>
            <CardDescription>
              Save unfamiliar words, example sentences, and review synonyms.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      {/* Real Database Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Saved Documents</CardDescription>
            <CardTitle className="text-2xl">{documents.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {totalWords} total words across your workspace
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Preferred Tone</CardDescription>
            <CardTitle className="text-2xl capitalize">
              {user?.preferences?.preferred_tone || "professional"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Level: <span className="capitalize">{user?.preferences?.english_level || "intermediate"}</span>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer hover:border-ring/60 transition-colors"
          onClick={() => navigate("/progress")}
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Learning Progress</CardDescription>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="text-base mt-1">View Activity & Trends</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Track recurring mistakes and vocabulary growth
          </CardContent>
        </Card>
      </div>

      {/* Recent Documents */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Documents</CardTitle>
          <CardDescription>Continue working on your drafts.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading documents...</p>
          ) : documents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <FileText className="h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-sm font-medium">No documents yet</p>
              <p className="text-xs text-muted-foreground mt-1 mb-4">
                Create your first document to start writing with Kishore-Mouli AI Assist.
              </p>
              <Button size="sm" onClick={handleNewDocument}>
                Create Document
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {documents.slice(0, 5).map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => navigate(`/workspace?doc=${doc.id}`)}
                  className="flex items-center justify-between py-3 px-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{doc.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {doc.plain_text || "Empty document"}
                    </p>
                  </div>
                  <div className="text-right shrink-0 ml-4">
                    <p className="text-xs font-medium">{doc.word_count} words</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(doc.updated_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
