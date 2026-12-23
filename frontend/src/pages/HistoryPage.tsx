import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, MessageSquare, Search, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest } from "@/lib/api";

interface HistoryItem {
  id: string;
  kind: "document" | "analysis" | "conversation";
  title: string;
  preview: string;
  timestamp: string;
  meta: Record<string, unknown>;
}

export function HistoryPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    params.set("kind", kind);
    apiRequest<HistoryItem[]>(`/api/history?${params.toString()}`)
      .then(setItems)
      .finally(() => setLoading(false));
  }, [search, kind]);

  function handleOpen(item: HistoryItem) {
    if (item.kind === "document") {
      navigate(`/workspace?doc=${item.id}`);
    } else if (item.kind === "conversation") {
      navigate(`/coach?conv=${item.id}`);
    } else if (item.kind === "analysis" && item.meta.document_id) {
      navigate(`/workspace?doc=${item.meta.document_id}`);
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">History</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Search and reopen previous documents, writing analyses, and AI Coach conversations.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search by title or content..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Activity</SelectItem>
            <SelectItem value="document">Documents</SelectItem>
            <SelectItem value="analysis">Writing Analyses</SelectItem>
            <SelectItem value="conversation">Conversations</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading history...</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No matching history found.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card
              key={`${item.kind}-${item.id}`}
              className="cursor-pointer hover:border-ring/60 transition-colors"
              onClick={() => handleOpen(item)}
            >
              <CardContent className="p-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 text-ring">
                    {item.kind === "document" ? (
                      <FileText className="h-4 w-4" />
                    ) : item.kind === "conversation" ? (
                      <MessageSquare className="h-4 w-4" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium truncate">{item.title}</p>
                      <Badge variant="outline" className="capitalize text-[10px]">
                        {item.kind}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {item.preview || "No preview"}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {new Date(item.timestamp).toLocaleString()}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
