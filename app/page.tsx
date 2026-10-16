"use client";

import * as React from "react";
import {
  ArrowUp,
  Bot,
  Loader2,
  Plus,
  Menu,
  X,
  MessageSquare,
  Compass,
  Settings,
  PanelLeftClose,
} from "lucide-react";

import { AIChatCard } from "@/components/spectrumui/ai-chat-card";

type Message = {
  role: "user" | "assistant";
  content: string;
};

export default function ChatPage() {
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [sidebarOpen, setSidebarOpen] = React.useState(true);

  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const hasStarted = messages.length > 0;

  React.useEffect(() => {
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
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: nextMessages,
        }),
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

  function resetChat() {
    setMessages([]);
    setInput("");
    setError("");
    setLoading(false);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  return (
    <div className="flex min-h-screen bg-neutral-50 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-20 bg-black/40 md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex flex-col border-r border-neutral-200 bg-white transition-all duration-300 dark:border-neutral-800 dark:bg-neutral-950 md:sticky md:top-0 md:h-screen ${
          sidebarOpen ? "w-64 translate-x-0" : "-translate-x-full md:w-[76px] md:translate-x-0"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-4 dark:border-neutral-800">
          {sidebarOpen && (
            <div className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-950 text-white dark:bg-white dark:text-neutral-950">
                <Bot className="h-4 w-4" />
              </span>
              My AI
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 dark:hover:bg-neutral-900 dark:hover:text-white"
          >
            {sidebarOpen ? <PanelLeftClose className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() => { resetChat(); setSidebarOpen(false); }}
            className={`flex w-full items-center gap-3 rounded-xl border border-neutral-200 px-3 py-2.5 text-sm font-medium transition-colors hover:bg-neutral-100 dark:border-neutral-800 dark:hover:bg-neutral-900 ${sidebarOpen ? "justify-start" : "justify-center"}`}
            title="New chat"
          >
            <Plus className="h-4 w-4 shrink-0" />
            {sidebarOpen && <span>New chat</span>}
          </button>
        </div>

        <nav className="space-y-1 px-3">
          <p className={`px-3 pb-2 text-xs font-medium uppercase tracking-wider text-neutral-400 ${sidebarOpen ? "" : "sr-only"}`}>Workspace</p>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            title="Chat"
            className={`flex w-full items-center gap-3 rounded-xl bg-neutral-100 px-3 py-2.5 text-sm text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100 ${sidebarOpen ? "justify-start" : "justify-center"}`}
          >
            <MessageSquare className="h-4 w-4 shrink-0" />
            {sidebarOpen && <span>Chat</span>}
          </button>
          <button
            type="button"
            title="Explore"
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-neutral-600 transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900 ${sidebarOpen ? "justify-start" : "justify-center"}`}
          >
            <Compass className="h-4 w-4 shrink-0" />
            {sidebarOpen && <span>Explore</span>}
          </button>
        </nav>

        {sidebarOpen && (
          <div className="flex-1 overflow-y-auto px-3 pt-7">
            <p className="px-3 pb-2 text-xs font-medium uppercase tracking-wider text-neutral-400">Recent</p>
            {messages.length > 0 ? (
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="w-full truncate rounded-xl px-3 py-2 text-left text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900"
                title={messages.find((message) => message.role === "user")?.content || "Current conversation"}
              >
                {messages.find((message) => message.role === "user")?.content || "Current conversation"}
              </button>
            ) : (
              <p className="px-3 py-2 text-sm text-neutral-400">Your chats will appear here.</p>
            )}
          </div>
        )}

        <div className="border-t border-neutral-200 p-3 dark:border-neutral-800">
          <button
            type="button"
            title="Settings"
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-neutral-600 transition-colors hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900 ${sidebarOpen ? "justify-start" : "justify-center"}`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            {sidebarOpen && <span>Settings</span>}
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col bg-neutral-50 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-neutral-200/70 bg-white/80 backdrop-blur-xl dark:border-neutral-800 dark:bg-neutral-950/80">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle sidebar"
              className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900 md:hidden"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-950 text-white dark:bg-white dark:text-neutral-950">
              <Bot className="h-5 w-5" />
            </div>

            <div>
              <h1 className="text-sm font-semibold tracking-tight">
                My AI
              </h1>
              <p className="text-xs text-neutral-500">
                Your intelligent assistant
              </p>
            </div>
          </div>

          {hasStarted && (
            <button
              type="button"
              onClick={resetChat}
              className="rounded-lg px-3 py-2 text-sm text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 dark:hover:bg-neutral-900 dark:hover:text-white"
            >
              New chat
            </button>
          )}
        </div>
      </header>

      {/* Main content */}
      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 sm:px-6">
        {!hasStarted ? (
          /* Welcome screen */
          <div className="flex flex-1 items-center justify-center py-12">
            <div className="w-full max-w-xl">
              <AIChatCard
                title="AI Assistant"
                subtitle="Start a new conversation"
                greeting="What can I help you with?"
                prompt="Ask a question, explore an idea, or get help with your next project."
                placeholder="Message your AI assistant..."
                autoType={true}
                onSend={sendMessage}
                onReset={resetChat}
                onAttach={() => {
                  // Add file-upload functionality here.
                }}
                className="min-h-[360px]"
              />

              <p className="mt-4 text-center text-xs text-neutral-400">
                AI can make mistakes. Check important information.
              </p>
            </div>
          </div>
        ) : (
          /* Conversation screen */
          <>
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
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={
                      message.role === "user"
                        ? "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-neutral-900 px-4 py-3 text-sm leading-7 text-white dark:bg-neutral-100 dark:text-neutral-950"
                        : "min-w-0 max-w-[90%] flex-1 whitespace-pre-wrap break-words pt-1 text-sm leading-7 text-neutral-800 dark:text-neutral-200"
                    }
                  >
                    {message.content}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
                    <Bot className="h-4 w-4" />
                  </div>

                  <div className="flex items-center gap-2 pt-2 text-sm text-neutral-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Thinking...
                  </div>
                </div>
              )}

              {error && (
                <div className="ml-11 space-y-2">
                  <p className="text-sm text-red-500">{error}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const lastMessage = messages[messages.length - 1];

                      if (lastMessage?.role === "user") {
                        setMessages(messages.slice(0, -1));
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

            {/* Conversation composer */}
            <div className="sticky bottom-0 bg-gradient-to-t from-neutral-50 via-neutral-50 to-transparent pb-4 pt-6 dark:from-neutral-950 dark:via-neutral-950">
              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm transition-shadow focus-within:shadow-md dark:border-neutral-800 dark:bg-neutral-900"
              >
                <textarea
                  ref={textareaRef}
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
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    onClick={() => {
                      // Add file-upload functionality here.
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </button>

                  <button
                    type="submit"
                    disabled={!input.trim() || loading}
                    aria-label="Send message"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-950 text-white transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-neutral-950"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowUp className="h-4 w-4" />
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
    </div>
  );
}