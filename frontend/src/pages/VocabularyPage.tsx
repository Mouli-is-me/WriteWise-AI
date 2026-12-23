import { useEffect, useState, type FormEvent } from "react";
import { BookOpen, Plus, RotateCw, Search, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/api";

interface VocabularyItem {
  id: string;
  word: string;
  definition: string;
  example: string;
  synonyms: string[];
  mastery_level: number;
  created_at: string;
}

export function VocabularyPage() {
  const [items, setItems] = useState<VocabularyItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [openAdd, setOpenAdd] = useState(false);

  const [word, setWord] = useState("");
  const [definition, setDefinition] = useState("");
  const [example, setExample] = useState("");
  const [synonymsInput, setSynonymsInput] = useState("");

  // Review mode
  const [reviewing, setReviewing] = useState(false);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  async function loadVocabulary(q = "") {
    setLoading(true);
    try {
      const url = q ? `/api/vocabulary?q=${encodeURIComponent(q)}` : "/api/vocabulary";
      const data = await apiRequest<VocabularyItem[]>(url);
      setItems(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadVocabulary();
  }, []);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const created = await apiRequest<VocabularyItem>("/api/vocabulary", {
      method: "POST",
      body: JSON.stringify({
        word,
        definition,
        example,
        synonyms: synonymsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    setItems((prev) => [created, ...prev]);
    setWord("");
    setDefinition("");
    setExample("");
    setSynonymsInput("");
    setOpenAdd(false);
  }

  async function handleDelete(id: string) {
    await apiRequest(`/api/vocabulary/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleUpdateMastery(item: VocabularyItem, delta: number) {
    const nextLevel = Math.min(5, Math.max(1, item.mastery_level + delta));
    const updated = await apiRequest<VocabularyItem>(`/api/vocabulary/${item.id}`, {
      method: "PATCH",
      body: JSON.stringify({ mastery_level: nextLevel }),
    });
    setItems((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
    setRevealed(false);
    setReviewIdx((idx) => (idx + 1) % items.length);
  }

  const currentReviewItem = items[reviewIdx];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Personal Vocabulary Bank</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Save unfamiliar words, definitions, examples, and review them to build active mastery.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <Button variant="outline" onClick={() => { setReviewing((v) => !v); setRevealed(false); setReviewIdx(0); }}>
              <RotateCw className="h-4 w-4" />
              {reviewing ? "Exit Review" : "Review Mode"}
            </Button>
          )}
          <Dialog open={openAdd} onOpenChange={setOpenAdd}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Add Word
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Save New Word</DialogTitle>
                <DialogDescription>Add a word or phrase to your personal vocabulary bank.</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAdd} className="space-y-3">
                <Input
                  required
                  placeholder="Word or phrase (e.g., articulate)"
                  value={word}
                  onChange={(e) => setWord(e.target.value)}
                />
                <Textarea
                  required
                  placeholder="Definition"
                  value={definition}
                  onChange={(e) => setDefinition(e.target.value)}
                />
                <Textarea
                  placeholder="Example sentence"
                  value={example}
                  onChange={(e) => setExample(e.target.value)}
                />
                <Input
                  placeholder="Synonyms (comma-separated, e.g., eloquent, clear, fluent)"
                  value={synonymsInput}
                  onChange={(e) => setSynonymsInput(e.target.value)}
                />
                <Button type="submit" className="w-full">
                  Save to Bank
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {reviewing && currentReviewItem ? (
        <Card className="max-w-xl mx-auto">
          <CardHeader>
            <div className="flex items-center justify-between">
              <Badge variant="outline">
                Card {reviewIdx + 1} of {items.length}
              </Badge>
              <Badge variant="accent">Mastery {currentReviewItem.mastery_level}/5</Badge>
            </div>
            <CardTitle className="text-2xl pt-4">{currentReviewItem.word}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {revealed ? (
              <div className="space-y-3">
                <p className="text-sm">{currentReviewItem.definition}</p>
                {currentReviewItem.example && (
                  <p className="text-xs italic text-muted-foreground">
                    &ldquo;{currentReviewItem.example}&rdquo;
                  </p>
                )}
                {currentReviewItem.synonyms.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {currentReviewItem.synonyms.map((s) => (
                      <Badge key={s} variant="secondary">
                        {s}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => handleUpdateMastery(currentReviewItem, -1)}
                  >
                    Needs Practice
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={() => handleUpdateMastery(currentReviewItem, 1)}
                  >
                    Got It (+1)
                  </Button>
                </div>
              </div>
            ) : (
              <Button className="w-full" onClick={() => setRevealed(true)}>
                Reveal Meaning & Example
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search saved words or definitions..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  loadVocabulary(e.target.value);
                }}
              />
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-muted-foreground">Loading vocabulary...</p>
          ) : items.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <BookOpen className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm font-medium">No saved words yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Click &ldquo;Add Word&rdquo; to start building your vocabulary bank.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((item) => (
                <Card key={item.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-lg">{item.word}</CardTitle>
                        <CardDescription className="mt-1">{item.definition}</CardDescription>
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge variant="outline">Level {item.mastery_level}/5</Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(item.id)}
                          title="Delete word"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {item.example && (
                      <p className="text-xs italic text-muted-foreground">
                        &ldquo;{item.example}&rdquo;
                      </p>
                    )}
                    {item.synonyms.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {item.synonyms.map((s) => (
                          <Badge key={s} variant="secondary">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
