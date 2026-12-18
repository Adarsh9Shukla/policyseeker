"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "./button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./card";
import {
  Check,
  CopyIcon,
  Eye,
  EyeOff,
  Key,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { useTRPC } from "@/trpc/client";

interface ApiKeyCardProps {
  isOpen: boolean;
  onSuccess?: () => void;
}

export function ApiKeyCard({
  isOpen,
  onSuccess,
}: ApiKeyCardProps) {
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showInputKey, setShowInputKey] = useState(false);
  const [revealed, setRevealed] = useState(false);

  // Use the client-side tRPC proxy.
  const trpc = useTRPC();

  // Configure the mutation using TanStack React Query.
  const saveApiKey = useMutation(
    trpc.user.save.mutationOptions({
      onSuccess: () => {
        setSavedKey(apiKeyInput.trim());
        setApiKeyInput("");
        setShowInputKey(false);
        setRevealed(false);

        toast.success("Gemini API key saved securely.");
        onSuccess?.();
      },

      onError: (error) => {
        console.error(
          "[ApiKeyCard] Failed to save API key:",
          error.message
        );

        toast.error(error.message || "Failed to save API key");
      },
    })
  );

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const apiKey = apiKeyInput.trim();

    if (!apiKey) {
      toast.warning("Please enter a valid API key");
      return;
    }

    await saveApiKey.mutateAsync({ apiKey });
  }

  useEffect(() => {
    if (!copied) return;

    const timer = setTimeout(() => setCopied(false), 1500);

    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    if (!savedKey) return;

    try {
      await navigator.clipboard.writeText(savedKey);
      setCopied(true);
      toast.success("API key copied to clipboard.");
    } catch {
      toast.error("Failed to copy API key.");
    }
  }

  if (!isOpen) {
    return null;
  }

  return (
    <Card className="w-full min-w-0 rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-900 shadow-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-white">
      <CardHeader className="p-3 pb-3">
        <CardTitle className="flex items-center gap-2 text-base text-neutral-900 dark:text-white">
          <Key size={16} className="text-blue-500 dark:text-blue-400" />
          API Key
        </CardTitle>

        <CardDescription className="text-xs text-neutral-500 dark:text-neutral-400">
          Save your secret key securely.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 px-3 pb-3">
        {!savedKey ? (
          <form
            onSubmit={handleSave}
            noValidate
            className="flex flex-col gap-2"
          >
            <div className="relative flex items-center">
              <input
                type={showInputKey ? "text" : "password"}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="Enter your Gemini API key"
                autoComplete="off"
                className="w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 py-2 pr-10 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:placeholder:text-neutral-600"
                required
              />

              <button
                type="button"
                onClick={() => setShowInputKey((value) => !value)}
                aria-label={
                  showInputKey ? "Hide API key input" : "Show API key input"
                }
                className="absolute right-2.5 text-neutral-400 transition-colors hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                {showInputKey ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>

            <Button
              type="submit"
              disabled={saveApiKey.isPending}
              className="w-full rounded-lg bg-blue-600 py-2 text-sm text-white transition-colors hover:bg-blue-700"
            >
              {saveApiKey.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {saveApiKey.isPending ? "Saving..." : "Save API Key"}
            </Button>
          </form>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-700 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300">
              <code className="min-w-0 flex-1 truncate font-mono">
                {revealed
                  ? savedKey
                  : "•".repeat(Math.min(savedKey.length, 16))}
              </code>

              <div className="ml-2 flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="size-7 p-0 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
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
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="size-7 p-0 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
                  onClick={handleCopy}
                  aria-label="Copy API key"
                >
                  {copied ? (
                    <Check className="size-3.5 text-green-600 dark:text-green-400" />
                  ) : (
                    <CopyIcon className="size-3.5" />
                  )}
                </Button>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSavedKey(null);
                setApiKeyInput("");
                setShowInputKey(false);
                setRevealed(false);
                setCopied(false);
              }}
              className="w-full border-neutral-300 text-xs text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Change Key
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}