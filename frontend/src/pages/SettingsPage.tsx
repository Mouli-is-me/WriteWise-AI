import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useAuthStore } from "@/stores/authStore";
import { useThemeStore } from "@/stores/themeStore";

export function SettingsPage() {
  const { user, updatePreferences } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  const [tone, setTone] = useState(user?.preferences?.preferred_tone || "professional");
  const [level, setLevel] = useState(user?.preferences?.english_level || "intermediate");
  const [showExplanations, setShowExplanations] = useState(
    Boolean(user?.preferences?.writing_preferences?.show_explanations ?? true)
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await updatePreferences({
        preferred_tone: tone,
        english_level: level,
        writing_preferences: {
          ...(user?.preferences?.writing_preferences || {}),
          show_explanations: showExplanations,
        },
      });
      setSavedMsg("Preferences saved");
    } finally {
      setSaving(false);
      setTimeout(() => setSavedMsg(null), 2500);
    }
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Personalize your default tone, English proficiency level, and workspace theme.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Learning & Writing Preferences</CardTitle>
          <CardDescription>
            Kishore-Mouli AI Assist tailors explanations and suggestions to your preferences.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Preferred Default Tone</label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="formal">Formal</SelectItem>
                  <SelectItem value="natural">Natural</SelectItem>
                  <SelectItem value="academic">Academic</SelectItem>
                  <SelectItem value="concise">Concise</SelectItem>
                  <SelectItem value="friendly">Friendly</SelectItem>
                  <SelectItem value="persuasive">Persuasive</SelectItem>
                  <SelectItem value="casual">Casual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">English Proficiency Level</label>
              <Select value={level} onValueChange={setLevel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">Beginner</SelectItem>
                  <SelectItem value="intermediate">Intermediate</SelectItem>
                  <SelectItem value="upper-intermediate">Upper-Intermediate</SelectItem>
                  <SelectItem value="advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                <p className="text-sm font-medium">Always show learning explanations</p>
                <p className="text-xs text-muted-foreground">
                  Include grammar rules and takeaways with every correction.
                </p>
              </div>
              <Switch checked={showExplanations} onCheckedChange={setShowExplanations} />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Preferences"}
              </Button>
              {savedMsg && <span className="text-xs text-muted-foreground">{savedMsg}</span>}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Switch between light and dark workspace themes.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <span className="text-sm">Dark Mode</span>
          <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
        </CardContent>
      </Card>
    </div>
  );
}
