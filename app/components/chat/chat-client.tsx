"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, Bot, ChevronDown, FileText, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { AIChatCard } from "@/components/spectrumui/ai-chat-card";
import ThemeToggle from "../utlis/themeToggle";
import { useTRPC } from "@/trpc/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { Message } from "@/types/types";



function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = reader.result;

      if (typeof result !== "string") {
        reject(new Error("Failed to read file"));
        return;
      }

      const base64 = result.split(",")[1];

      if (!base64) {
        reject(new Error("Failed to convert file to Base64"));
        return;
      }

      resolve(base64);
    };

    reader.onerror = () => reject(new Error("Failed to read file"));

    reader.readAsDataURL(file);
  });
}

const getFileKey = (file: File) =>
  `${file.name}-${file.size}-${file.lastModified}`;

export default function ChatClient() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState<string[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
  const [sessionTitle, setSessionTitle] = useState<string | null>(null);
  const [docsOpen, setDocsOpen] = useState(true);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [leftSidebarWidth, setLeftSidebarWidth] = useState(256);

  useEffect(() => {
    const handleSidebarResize = (event: Event) => {
      const customEvent = event as CustomEvent<{ width?: number }>;
      if (typeof customEvent.detail?.width === "number") {
        setLeftSidebarWidth(customEvent.detail.width);
      }
    };

    window.addEventListener("sidebar-width-change", handleSidebarResize);
    return () => {
      window.removeEventListener("sidebar-width-change", handleSidebarResize);
    };
  }, []);

  // Initialize tRPC client and mutations
  const trpc = useTRPC();
  const uploadMutation = useMutation(
    trpc.documents.upload.mutationOptions(),
  );
  const deleteDocumentMutation = useMutation(
    trpc.documents.delete.mutationOptions(),
  );
  const documentsQuery = useQuery(
    trpc.documents.list.queryOptions(undefined, {
      refetchInterval: (query) =>
        query.state.data?.some((document) =>
          ["uploaded", "processing"].includes(document.status),
        )
          ? 5000
          : false,
    }),
  );
  const generateAnswerMutation = useMutation(
    trpc.chat.generateAnswer.mutationOptions(),
  );

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files ?? []);

    if (files.length > 0) {
      setSelectedFiles((previousFiles) => {
        const newFiles = files.filter(
          (file) =>
            !previousFiles.some(
              (existingFile) =>
                getFileKey(existingFile) === getFileKey(file),
            ),
        );

        return [...previousFiles, ...newFiles];
      });
    }

    event.target.value = "";
  };

  const handleUploadFile = async (file: File) => {
    const fileKey = getFileKey(file);

    if (uploadingFiles.includes(fileKey)) return;

    setUploadingFiles((previous) => [...previous, fileKey]);
    setError("");

    try {
      const base64 = await fileToBase64(file);

      const result = await uploadMutation.mutateAsync({
        filename: file.name,
        base64,
      });
      await documentsQuery.refetch();

      setUploadedFiles((previous) => [...previous, fileKey]);

      setSelectedFiles((previous) =>
        previous.filter(
          (selectedFile) =>
            getFileKey(selectedFile) !== fileKey,
        ),
      );

      console.log("Document uploaded:", result.document.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to upload document.",
      );
    } finally {
      setUploadingFiles((previous) =>
        previous.filter((key) => key !== fileKey),
      );
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    setDeletingDocId(docId);
    setError("");

    try {
      await deleteDocumentMutation.mutateAsync({ id: docId });
      await documentsQuery.refetch();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete document.",
      );
    } finally {
      setDeletingDocId(null);
    }
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasStarted = messages.length > 0;

  const resetChat = useCallback(() => {
    setMessages([]);
    setInput("");
    setError("");
    setLoading(false);
    setSelectedFiles([]);
    setUploadingFiles([]);
    setUploadedFiles([]);
    setSessionTitle(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  useEffect(() => {
    window.addEventListener("new-chat", resetChat);
    return () => {
      window.removeEventListener("new-chat", resetChat);
    };
  }, [resetChat]);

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
      const activeTitle =
        sessionTitle ??
        (text.length > 60 ? `${text.slice(0, 57).trimEnd()}...` : text);

      if (!sessionTitle) {
        setSessionTitle(activeTitle);
      }

      // Call the tRPC generateAnswer mutation directly instead of /api/chat
      const data = await generateAnswerMutation.mutateAsync({
        query: text,
        topK: 5,
        title: activeTitle,
      });

      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content: data.answer,
          sources: data.sources ?? [],
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate an answer.",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  const rightSidebarWidth = docsOpen ? 288 : 56;
  const gapMargin = 24;

  return (
    <main
      style={{
        paddingLeft: `${leftSidebarWidth + gapMargin}px`,
        paddingRight: `${rightSidebarWidth + gapMargin}px`,
      }}
      className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950 transition-[padding] duration-300 dark:bg-neutral-950 dark:text-neutral-50"
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept=".pdf,.txt,.md,.html,.htm,.csv"
        multiple
      />
      <header className="h-6 m-7">
        <div
          style={{ right: `${rightSidebarWidth + 12}px` }}
          className="fixed top-3 z-40 flex h-8 items-center transition-[right] duration-300"
        >
          <ThemeToggle />
        </div>
      </header>

      <aside
        style={{ width: `${rightSidebarWidth}px` }}
        className="fixed inset-y-0 right-0 z-30 flex flex-col border-l border-neutral-200 bg-white transition-[width] duration-300 dark:border-neutral-800 dark:bg-neutral-950"
      >
        <div className="flex h-14 items-center justify-between border-b border-neutral-200 px-3 dark:border-neutral-800">
          {docsOpen ? (
            <>
              <span className="truncate text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Documents ({documentsQuery.data?.length ?? 0})
              </span>
              <button
                type="button"
                onClick={() => setDocsOpen(false)}
                className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
              >
                Hide
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setDocsOpen(true)}
              title="Show documents"
              aria-label="Show documents"
              className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-700 shadow-sm hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <FileText size={15} />
            </button>
          )}
        </div>

        {docsOpen && (
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {documentsQuery.data && documentsQuery.data.length > 0 ? (
              documentsQuery.data.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" title={doc.title}>
                      {doc.title}
                    </p>
                    <span
                      className={
                        doc.status === "ready"
                          ? "text-emerald-600"
                          : doc.status === "failed"
                            ? "text-red-500"
                            : "text-amber-600"
                      }
                    >
                      {doc.status === "ready"
                        ? "Ready"
                        : doc.status === "failed"
                          ? "Failed"
                          : "Indexing"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDeleteDocument(doc.id)}
                    disabled={deletingDocId === doc.id}
                    aria-label={`Delete ${doc.title}`}
                    title="Delete document"
                    className="rounded-lg p-1.5 text-neutral-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/40"
                  >
                    {deletingDocId === doc.id ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Trash2 size={14} />
                    )}
                  </button>
                </div>
              ))
            ) : (
              <p className="px-2 py-4 text-xs text-neutral-400">
                No documents uploaded yet.
              </p>
            )}
          </div>
        )}
      </aside>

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
                onAttach={() => fileInputRef.current?.click()}
                selectedFiles={selectedFiles}
                onRemoveFile={(index) => {
                  setSelectedFiles((files) =>
                    files.filter((_, i) => i !== index),
                  );
                }}
                onUploadFile={handleUploadFile}
                uploadingFileKeys={uploadingFiles}
                uploadedFileKeys={uploadedFiles}
                className="min-h-90"
              />
              <p className="mt-4 text-center text-xs text-neutral-400">
                AI can make mistakes. Check important information.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Messages Stream */}
            <div className="flex-1 space-y-8 py-8 sm:py-10">
              {messages.map((message, index) => (
                <div key={`${index}-${message.role}`} className="flex flex-col">
                  <div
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
                          ? "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-neutral-900 px-4 py-3 text-sm leading-7 text-white dark:bg-neutral-100 dark:text-neutral-950"
                          : "min-w-0 max-w-[90%] flex-1 whitespace-pre-wrap break-words pt-1 text-sm leading-7 text-neutral-800 dark:text-neutral-200"
                      }
                    >
                      {message.content}
                    </div>
                  </div>

                  {/* Sources list rendered underneath Assistant answer */}
                  {message.role === "assistant" &&
                    message.sources &&
                    message.sources.length > 0 && (
                      <div className="ml-11 mt-4 max-w-[90%] space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                          Sources ({message.sources.length})
                        </p>

                        <div className="space-y-2">
                          {message.sources.map((source, sourceIndex) => {
                            const sourceTitle =
                              source.document?.title ??
                              source.fileName ??
                              source.title ??
                              `Source ${sourceIndex + 1}`;

                            return (
                              <details
                                key={
                                  source.id ??
                                  `${sourceTitle}-${sourceIndex}`
                                }
                                className="group rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 overflow-hidden"
                              >
                                <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs transition hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <FileText size={14} className="shrink-0 text-neutral-500" />
                                    <span className="font-medium truncate text-neutral-800 dark:text-neutral-200">
                                      {sourceTitle}
                                    </span>
                                    {source.document?.filetype && (
                                      <span className="shrink-0 text-[10px] uppercase bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded text-neutral-500 font-semibold">
                                        {source.document.filetype}
                                      </span>
                                    )}
                                  </div>
                                  <ChevronDown size={14} className="shrink-0 text-neutral-400 transition-transform duration-200 group-open:rotate-180" />
                                </summary>

                                {source.content && (
                                  <div className="border-t border-neutral-100 bg-neutral-50/50 px-3.5 py-2.5 text-xs text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950/50 dark:text-neutral-300">
                                    <p className="leading-relaxed whitespace-pre-wrap">
                                      {source.content}
                                    </p>
                                  </div>
                                )}
                              </details>
                            );
                          })}
                        </div>
                      </div>
                    )}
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
            <div className="sticky bottom-0 bg-gradient-to-t from-neutral-50 via-neutral-50 to-transparent pb-4 pt-6 dark:from-neutral-950 dark:via-neutral-950">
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

                {selectedFiles.length > 0 && (
                  <div className="mb-3 space-y-2">
                    {selectedFiles.map((file) => {
                      const fileKey = getFileKey(file);
                      const isUploading = uploadingFiles.includes(fileKey);

                      return (
                        <div
                          key={fileKey}
                          className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-100 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-800"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span className="text-lg">📎</span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-neutral-800 dark:text-neutral-100">
                                {file.name}
                              </p>
                              <p className="text-xs text-neutral-500">
                                {(file.size / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleUploadFile(file)}
                              disabled={isUploading}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-3 py-2 text-xs font-medium text-white transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-neutral-950"
                            >
                              {isUploading ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Upload size={13} />
                              )}
                              {isUploading ? "Uploading..." : "Upload"}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFiles((previous) =>
                                  previous.filter(
                                    (selectedFile) =>
                                      getFileKey(selectedFile) !== fileKey,
                                  ),
                                );
                              }}
                              disabled={isUploading}
                              aria-label={`Cancel ${file.name}`}
                              title="Cancel"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-500 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-red-950"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Attach file"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    onClick={() => {
                      const input = fileInputRef.current;
                      if (input) {
                        input.click();
                      } else {
                        console.error("File input not found");
                      }
                    }}
                  >
                    <Plus size={16} />
                  </button>
                  <button
                    type="submit"
                    disabled={
                      !input.trim() ||
                      loading ||
                      generateAnswerMutation.isPending ||
                      uploadMutation.isPending
                    }
                    aria-label="Send message"
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-950 text-white hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-neutral-950"
                  >
                    {loading || generateAnswerMutation.isPending || uploadMutation.isPending ? (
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
