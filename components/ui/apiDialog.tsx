import { useEffect, useState } from "react";
import { Button } from "./button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./card";
import { Check, CopyIcon, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface ApiKeyCardProps {
  onSuccess?: () => void;
}

export function ApiKeyCard({ onSuccess }: ApiKeyCardProps) {
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKeyInput.trim()) {
      toast.warning("Please enter a valid API key");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/save-api-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: apiKeyInput }),
      });

      if (!response.ok) throw new Error("Failed to save API key");

      setSavedKey(apiKeyInput);
      setApiKeyInput("");

      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to save API key");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full rounded-xl border-0 mx-auto shadow-none">
      <CardHeader className="p-0 pb-4">
        <CardTitle className="text-base mx-auto">API Key</CardTitle>
        <CardDescription className="mx-auto">
          Enter your secret key and save it to the database.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0 mx-3 space-y-4">
        {!savedKey ? (
          <form onSubmit={handleSave} noValidate className="flex gap-2">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="sk_live_..."
              className="flex-1 rounded-lg border bg-transparent px-3 py-2 text-sm outline-none"
              required
            />
            
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </form>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-2">
            <code className="min-w-0 flex-1 truncate font-mono text-xs">
              {revealed ? savedKey : "•".repeat(savedKey.length)}
            </code>
            <Button
              variant="ghost"
              size="sm"
              className="size-7 shrink-0 p-0"
              onClick={() => setRevealed((value) => !value)}
              aria-label={revealed ? "Hide API key" : "Reveal API key"}
            >
              {revealed ? (
                <EyeOff className="size-3.5" />
              ) : (
                <Eye className="size-3.5" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="size-7 shrink-0 p-0"
              onClick={() => {
                navigator.clipboard.writeText(savedKey);
                setCopied(true);
              }}
              aria-label="Copy API key"
            >
              {copied ? (
                <Check className="size-3.5" />
              ) : (
                <CopyIcon className="size-3.5" />
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}