import { extractText, getDocumentProxy } from "unpdf";

const BUCKET = "policy-documents";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_PDF_PAGES = 500;

export interface Env {
  DOCUMENT_PROCESSING_QUEUE: Queue<DocumentProcessingJob>;
  DOCUMENT_EMBEDDINGS_QUEUE: Queue<DocumentEmbeddingJob>;

  QUEUE_API_SECRET: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
}

interface DocumentProcessingJob {
  type: "process-document";
  documentId: string;
  userId: string;
  storagePath: string;
  filetype: string;
}

interface DocumentEmbeddingJob {
  type: "embed-chunk";
  documentId: string;
  userId: string;
  chunkIndex: number;
  content: string;
}

function validateDocumentJob(
  value: unknown,
): value is DocumentProcessingJob {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const job = value as Record<string, unknown>;

  return (
    job.type === "process-document" &&
    typeof job.documentId === "string" &&
    job.documentId.length > 0 &&
    typeof job.userId === "string" &&
    job.userId.length > 0 &&
    typeof job.storagePath === "string" &&
    typeof job.filetype === "string"
  );
}

function chunkText(
  text: string,
  chunkSize = 1000,
  overlap = 150,
): string[] {
  const chunks: string[] = [];

  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    const content = text.slice(start, end).trim();

    if (content) {
      chunks.push(content);
    }

    if (end === text.length) {
      break;
    }

    start = end - overlap;
  }

  return chunks;
}

async function downloadPdf(
  job: DocumentProcessingJob,
  env: Env,
): Promise<Uint8Array> {
  // This initial implementation supports PDFs only.
  if (job.filetype !== "pdf") {
    throw new Error("Unsupported filetype: this worker currently supports PDFs only.");
  }

  // Match the storage path format used by your upload procedure:
  // userId/documentId/filename
  const expectedPrefix = `${job.userId}/${job.documentId}/`;

  if (
    !job.storagePath.startsWith(expectedPrefix) ||
    job.storagePath.includes("\\") ||
    job.storagePath.split("/").some(
      (segment) => !segment || segment === "." || segment === "..",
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

  const buffer = await response.arrayBuffer();

  if (buffer.byteLength === 0 || buffer.byteLength > MAX_FILE_SIZE) {
    throw new Error("PDF is empty or exceeds the 5 MiB limit.");
  }

  const bytes = new Uint8Array(buffer);
  const signature = new TextDecoder().decode(bytes.slice(0, 5));

  if (signature !== "%PDF-") {
    throw new Error("Downloaded file does not have a valid PDF signature.");
  }

  return bytes;
}

async function processDocument(
  job: DocumentProcessingJob,
  env: Env,
): Promise<void> {
  console.log("Downloading document:", job.documentId);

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

  if (typeof text !== "string" || !text.trim()) {
    throw new Error(
      "No extractable text found. Scanned PDFs may require OCR.",
    );
  }

  const chunks = chunkText(text);

  if (chunks.length === 0) {
    throw new Error("PDF produced no usable text chunks.");
  }

  // Don't log document contents or user data.
  console.log("PDF text extraction completed:", {
    documentId: job.documentId,
    totalPages,
    characterCount: text.length,
    chunkCount: chunks.length,
  });

  // Intentionally not enqueueing chunks yet.
  // The embedding consumer currently doesn't persist them.
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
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
      return new Response("Invalid job payload", { status: 400 });
    }

    try {
      await env.DOCUMENT_PROCESSING_QUEUE.send(body);

      return Response.json({ success: true });
    } catch (error) {
      console.error("Failed to enqueue document:", error);

      return Response.json(
        { success: false, error: "Failed to enqueue document." },
        { status: 500 },
      );
    }
  },

  async queue(
    batch: MessageBatch<DocumentProcessingJob | DocumentEmbeddingJob>,
    env: Env,
  ): Promise<void> {
    if (batch.queue !== "document-processing") {
      // Embedding jobs must not be acknowledged until the embedding
      // consumer has been implemented.
      console.error("Unexpected queue:", batch.queue);

      for (const message of batch.messages) {
        message.retry();
      }

      return;
    }

    for (const message of batch.messages) {
      try {
        const job: unknown = message.body;

        if (!validateDocumentJob(job)) {
          console.error("Invalid document-processing job.");
          message.ack();
          continue;
        }

        await processDocument(job, env);

        message.ack();
      } catch (error) {
        console.error("Document processing failed:", error);
        message.retry();
      }
    }
  },
};