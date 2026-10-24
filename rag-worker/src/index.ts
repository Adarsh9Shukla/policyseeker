import {
  generateDocumentEmbedding,
  getDocumentApiKey,
  verifyDocumentOwnership,
} from "./lib/byok";
import { createChunks, saveChunk } from "./lib/chunking";
import { updateDocumentStatus } from "./lib/document-status";
import {
  setExpectedChunkCount,
  updateCompletionStatus,
} from "./lib/document-progress";
import { createKeywords } from "./lib/keywords";
import { withGeminiRetry } from "./lib/rate-limit";
import {
  DocumentEmbeddingJob,
  DocumentProcessingJob,
  validateDocumentJob,
  validateEmbeddingJob,
} from "./types/job";
import { extractText, getDocumentProxy } from "unpdf";

const BUCKET = "policy-documents";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_PDF_PAGES = 500;
const QUEUE_BATCH_SIZE = 100;

export interface Env {
  DOCUMENT_PROCESSING_QUEUE: Queue<DocumentProcessingJob>;
  DOCUMENT_EMBEDDINGS_QUEUE: Queue<DocumentEmbeddingJob>;

  QUEUE_API_SECRET: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;

  DB_URL: string;
  API_ENCRYPTION_KEY: string;
}

async function downloadPdf(
  job: DocumentProcessingJob,
  env: Env,
): Promise<Uint8Array> {
  console.log("📥 [downloadPdf] Starting download for document:", {
    documentId: job.documentId,
    storagePath: job.storagePath,
  });

  if (job.filetype !== "pdf") {
    throw new Error("This worker currently supports PDFs only.");
  }

  const expectedPrefix = `${job.userId}/${job.documentId}/`;

  if (
    !job.storagePath.startsWith(expectedPrefix) ||
    job.storagePath.includes("\\") ||
    job.storagePath
      .split("/")
      .some(
        (segment) =>
          !segment || segment === "." || segment === "..",
      )
  ) {
    throw new Error("Invalid storage path.");
  }

  const baseUrl = env.SUPABASE_URL.replace(/\/+$/, "");

  const encodedPath = job.storagePath
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  const url =
    `${baseUrl}/storage/v1/object/${BUCKET}/${encodedPath}`;

  const response = await fetch(url, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  });

  if (!response.ok) {
    throw new Error(
      `Supabase download failed with HTTP ${response.status}`,
    );
  }

  const contentLength = Number(response.headers.get("content-length"));

  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_FILE_SIZE
  ) {
    throw new Error("PDF exceeds the 5 MiB limit.");
  }

  const buffer = await response.arrayBuffer();

  if (
    buffer.byteLength === 0 ||
    buffer.byteLength > MAX_FILE_SIZE
  ) {
    throw new Error("PDF is empty or exceeds the 5 MiB limit.");
  }

  const bytes = new Uint8Array(buffer);
  const signature = new TextDecoder().decode(bytes.slice(0, 5));

  if (signature !== "%PDF-") {
    throw new Error("Downloaded file does not have a valid PDF signature.");
  }

  console.log("✅ [downloadPdf] PDF downloaded successfully, bytes:", bytes.byteLength);
  return bytes;
}

async function processDocument(
  job: DocumentProcessingJob,
  env: Env,
): Promise<void> {
  console.log("📄 [processDocument] Document processing started:", {
    documentId: job.documentId,
    userId: job.userId,
    storagePath: job.storagePath,
  });

  // 1. Verify document ownership.
  const document = await verifyDocumentOwnership(job, env);

  if (job.storagePath !== document.storagePath) {
    throw new Error("Document storage path mismatch.");
  }

  // 2. Mark the document as processing.
  await updateDocumentStatus(
    env,
    job.documentId,
    job.userId,
    "processing",
  );

  // 3. Download and extract the PDF.
  const bytes = await downloadPdf(job, env);
  const pdf = await getDocumentProxy(bytes);

  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new Error(
      `PDF exceeds the ${MAX_PDF_PAGES}-page processing limit.`,
    );
  }

  const { text, totalPages } = await extractText(pdf, {
    mergePages: true,
  });

  console.log("📃 [processDocument] PDF text extracted:", {
    documentId: job.documentId,
    totalPages,
    textLength: text?.length ?? 0,
  });

  if (typeof text !== "string" || !text.trim()) {
    throw new Error(
      "No extractable text found. Scanned PDFs may require OCR.",
    );
  }

  // 4. Split the extracted text into chunks.
  const fileName = job.storagePath.split("/").pop() ?? "unknown";

  const chunks = await createChunks(text, { fileName });

  if (chunks.length === 0) {
    throw new Error("Chunking produced no chunks.");
  }

  console.log("✂️ [processDocument] Document chunking completed:", {
    documentId: job.documentId,
    totalPages,
    chunkCount: chunks.length,
  });

  const processingGeneration = crypto.randomUUID();

  // 5. Store the expected count BEFORE publishing any chunk jobs.
  await setExpectedChunkCount(
    env.DB_URL,
    job.documentId,
    job.userId,
    chunks.length,
    processingGeneration
  );

  // 6. Publish chunks in batches and await every send.
  for (let i = 0; i < chunks.length; i += 100) {
    const batch = chunks.slice(i, i + 100);

    await env.DOCUMENT_EMBEDDINGS_QUEUE.sendBatch(
      batch.map((chunk) => ({
        body: {
          type: "embed-chunk" as const,
          documentId: job.documentId,
          userId: job.userId,
          chunkIndex: chunk.chunkIndex,
          content: chunk.content,
          metadata: chunk.metadata,
          processingGeneration,
        },
      })),
    );
  }

  console.log("📤 [processDocument] Embedding jobs queued:", {
    documentId: job.documentId,
    chunkCount: chunks.length,
    processingGeneration,
  });
}

async function processEmbedding(
  job: DocumentEmbeddingJob,
  env: Env,
): Promise<void> {
  console.log("🧠 [processEmbedding] Processing embedding chunk:", {
    documentId: job.documentId,
    chunkIndex: job.chunkIndex,
  });

  // 1. Confirm that the document still belongs to this user.
  await verifyDocumentOwnership(
    {
      documentId: job.documentId,
      userId: job.userId,
    },
    env,
  );

  // 2. Retrieve and decrypt the user's API key.
  const api = await getDocumentApiKey(job, env);

  // 3. Generate the embedding with rate limiting and retries.
  const embedding = await withGeminiRetry(() =>
    generateDocumentEmbedding(api.apiKey, job.content),
  );

  // 4. Generate keywords.
  const keywordData = createKeywords(job.content, 12);

  // 5. Build metadata, preserving chunking metadata.
  const metadata = {
    ...job.metadata,
    ...keywordData,
    characterCount: job.content.length,
    wordCount: job.content.trim().split(/\s+/).filter(Boolean).length,
  };

  // 6. Persist the chunk before updating progress.
  await saveChunk(env.DB_URL, {
    documentId: job.documentId,
    userId: job.userId,
    chunkIndex: job.chunkIndex,
    content: job.content,
    embedding,
    metadata,
  });

  // 7. Recount persisted chunks and mark ready only when all exist.
  await updateCompletionStatus(
    env.DB_URL,
    job.documentId,
    job.userId,
    job.processingGeneration,
  );

  console.log("💾 [processEmbedding] Chunk embedded and saved successfully:", {
    documentId: job.documentId,
    chunkIndex: job.chunkIndex,
  });
}

export default {
  async fetch(
    request: Request,
    env: Env,
  ): Promise<Response> {
    const url = new URL(request.url);

    if (
      request.method !== "POST" ||
      url.pathname !== "/enqueue/document"
    ) {
      return new Response("Not found", { status: 404 });
    }

    if (
      request.headers.get("Authorization") !==
      `Bearer ${env.QUEUE_API_SECRET}`
    ) {
      return new Response("Unauthorized", { status: 401 });
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }

    if (!validateDocumentJob(body)) {
      return Response.json(
        { error: "Invalid job payload" },
        { status: 400 },
      );
    }

    try {
      await env.DOCUMENT_PROCESSING_QUEUE.send(body);
      console.log("📥 [fetch] Successfully enqueued document job:", (body as DocumentProcessingJob).documentId);

      return Response.json({ success: true });
    } catch (error) {
      console.error("❌ [fetch] Failed to enqueue document:", error);

      return Response.json(
        { success: false, error: "Failed to enqueue document." },
        { status: 500 },
      );
    }
  },

  async queue(
    batch: MessageBatch<
      DocumentProcessingJob | DocumentEmbeddingJob
    >,
    env: Env,
  ): Promise<void> {
    console.log("📥 [queue] Queue batch received:", {
      queue: batch.queue,
      messages: batch.messages.length,
    });

    switch (batch.queue) {
      case "document-processing": {
        for (const message of batch.messages) {
          console.log("📨 [queue:document-processing] Processing message attempts:", message.attempts);
          try {
            const job: unknown = message.body;

            if (!validateDocumentJob(job)) {
              console.error("❌ [queue:document-processing] Invalid document-processing job");
              message.ack();
              continue;
            }

            await processDocument(job, env);
            message.ack();
          } catch (error) {
            console.error("❌ [queue:document-processing] Document processing failed:", error);
            message.retry();
          }
        }

        break;
      }

      case "document-embeddings": {
        for (const message of batch.messages) {
          console.log("📨 [queue:document-embeddings] Processing message attempts:", message.attempts);
          try {
            const job: unknown = message.body;

            if (!validateEmbeddingJob(job)) {
              console.error("❌ [queue:document-embeddings] Invalid embedding job");
              message.ack();
              continue;
            }

            await processEmbedding(job, env);

            message.ack();
          } catch (error) {
            console.error("❌ [queue:document-embeddings] Embedding processing failed:", error);
            message.retry();
          }
        }

        break;
      }

      default: {
        console.error("❌ [queue] Unexpected queue name:", batch.queue);

        for (const message of batch.messages) {
          message.retry();
        }
      }
    }
  },
};