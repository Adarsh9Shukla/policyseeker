"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, Bot, Loader2, Plus } from "lucide-react";

import { AIChatCard } from "@/components/spectrumui/ai-chat-card";
import ThemeToggle from "../utlis/themeToggle";

type Message = {
  role: "user" | "assistant";
  content: string;
};

export default function ChatClient() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const hasStarted = messages.length > 0;

  const resetChat = useCallback(() => {
    setMessages([]);
    setInput("");
    setError("");
    setLoading(false);
  }, []);

  // Listen for New Chat from the global sidebar.
  useEffect(() => {
    window.addEventListener("new-chat", resetChat);

    return () => {
      window.removeEventListener("new-chat", resetChat);
    };
  }, [resetChat]);

  // Scroll to the latest message.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, loading]);

  async function sendMessage(content: string) {
    const text = content.trim();

    if (!text || loading) return;

    const nextMessages: Message[] = [
      ...messages,
      { role: "user", content: text },
    ];

    setMessages(nextMessages);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
      }

      setMessages([
        ...nextMessages,
        { role: "assistant", content: data.reply },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the AI.",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  return (
    <main className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      {/* Header */}
     <header className="h-6 m-7">
    <div className="absolute top-3 right-4 h-8 w-8 ">
        <ThemeToggle/>
        </div>
     </header>
      {/* Chat content */}
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 sm:px-6">
        {!hasStarted ? (
          <div className="flex flex-1 items-center justify-center py-12">
            <div className="w-full max-w-xl">
              <AIChatCard
                title="AI Assistant"
                subtitle="Start a new conversation"
                greeting="What can I help you with?"
                prompt="Ask a question, explore an idea, or get help with your next project."
                placeholder="Message your AI assistant..."
                autoType
                onSend={sendMessage}
                onReset={resetChat}
                onAttach={() => {}}
                className="min-h-90"
              />

              <p className="mt-4 text-center text-xs text-neutral-400">
                AI can make mistakes. Check important information.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Messages */}
            <div className="flex-1 space-y-8 py-8 sm:py-10">
              {messages.map((message, index) => (
                <div
                  key={`${index}-${message.role}`}
                  className={
                    message.role === "user"
                      ? "flex justify-end"
                      : "flex items-start gap-3"
                  }
                >
                  {message.role === "assistant" && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
                      <Bot size={16} />
                    </div>
                  )}

                  <div
                    className={
                      message.role === "user"
                        ? "max-w-[85%] whitespace-pre-wrap wrap-break-word rounded-2xl rounded-br-md bg-neutral-900 px-4 py-3 text-sm leading-7 text-white dark:bg-neutral-100 dark:text-neutral-950"
                        : "min-w-0 max-w-[90%] flex-1 whitespace-pre-wrap wrap-break-word pt-1 text-sm leading-7 text-neutral-800 dark:text-neutral-200"
                    }
                  >
                    {message.content}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-3 text-sm text-neutral-500">
                  <Bot size={20} />
                  <Loader2 size={16} className="animate-spin" />
                  Thinking...
                </div>
              )}

              {error && (
                <div className="ml-11 space-y-2">
                  <p className="text-sm text-red-500">{error}</p>

                  <button
                    type="button"
                    onClick={() => {
                      const lastMessage = messages[messages.length - 1];

                      if (lastMessage?.role === "user" && !loading) {
                        setMessages((previous) => previous.slice(0, -1));
                        void sendMessage(lastMessage.content);
                      }
                    }}
                    className="text-sm font-medium underline underline-offset-4"
                  >
                    Try again
                  </button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Message composer */}
            <div className="sticky bottom-0 bg-linear-to-t from-neutral-50 via-neutral-50 to-transparent pb-4 pt-6 dark:from-neutral-950 dark:via-neutral-950">
              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm focus-within:shadow-md dark:border-neutral-800 dark:bg-neutral-900"
              >
                <textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Message your AI assistant..."
                  rows={2}
                  disabled={loading}
                  className="max-h-48 min-h-12 w-full resize-y bg-transparent px-1 py-2 text-sm leading-6 outline-none placeholder:text-neutral-400 disabled:opacity-50"
                />

                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Attach file"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    onClick={() => {}}
                  >
                    <Plus size={16} />
                  </button>

                  <button
                    type="submit"
                    disabled={!input.trim() || loading}
                    aria-label="Send message"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-950 text-white hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-neutral-950"
                  >
                    {loading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <ArrowUp size={16} />
                    )}
                  </button>
                </div>
              </form>

              <p className="mt-3 text-center text-xs text-neutral-400">
                AI can make mistakes. Verify important information.
              </p>
            </div>
          </>
        )}
      </section>
    </main>
  );
}