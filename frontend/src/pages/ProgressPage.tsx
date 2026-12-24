import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";

interface ProgressOverview {
  total_documents: number;
  total_words: number;
  total_analyses: number;
  accepted_suggestions: number;
  total_vocabulary: number;
  mastered_vocabulary: number;
  total_conversations: number;
  common_mistakes: { category: string; count: number }[];
  activity_trend: { date: string; count: number }[];
  recommendations: string[];
}

export function ProgressPage() {
  const [data, setData] = useState<ProgressOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<ProgressOverview>("/api/progress/overview")
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading progress analytics...</div>;
  }

  if (!data) {
    return <div className="p-6 text-sm text-destructive">Failed to load progress data.</div>;
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Learning Progress & Analytics</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Real activity metrics, recurring writing patterns, and personalized next steps.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Documents & Words</CardDescription>
            <CardTitle className="text-2xl">{data.total_documents}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data.total_words} total words written
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Writing Analyses</CardDescription>
            <CardTitle className="text-2xl">{data.total_analyses}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data.accepted_suggestions} suggestions applied
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Vocabulary Bank</CardDescription>
            <CardTitle className="text-2xl">{data.total_vocabulary}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data.mastered_vocabulary} mastered (level 4+)
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Coach Conversations</CardDescription>
            <CardTitle className="text-2xl">{data.total_conversations}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Interactive learning sessions
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Common Issue Categories</CardTitle>
            <CardDescription>Most frequent areas highlighted across your analyses.</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {data.common_mistakes.length === 0 ? (
              <p className="text-xs text-muted-foreground pt-8 text-center">
                No writing analyses yet. Analyze a draft in the Writing Workspace to see patterns.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.common_mistakes}>
                  <CartesianGrid strokeDasharray="1 5" strokeLinecap="round" opacity={0.35} />
                  <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="var(--ring)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activity Trend (Last 14 Active Days)</CardTitle>
            <CardDescription>Daily writing analyses, coach chats, and vocabulary reviews.</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {data.activity_trend.length === 0 ? (
              <p className="text-xs text-muted-foreground pt-8 text-center">
                Activity will appear here as you write, analyze, and review vocabulary.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.activity_trend}>
                  <CartesianGrid strokeDasharray="1 5" strokeLinecap="round" opacity={0.35} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Personalized Recommendations</CardTitle>
          <CardDescription>Generated from your actual workspace and learning activity.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="list-disc pl-5 space-y-2 text-sm">
            {data.recommendations.map((rec, i) => (
              <li key={i}>{rec}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
