import type { ChunkMetadata } from "../../../db/drizzle/schema/documents";

export interface DocumentProcessingJob {
  type: "process-document";
  documentId: string;
  userId: string;
  storagePath: string;
  filetype: string;
  processingGeneration?: string;
}

export interface DocumentEmbeddingJob {
  type: "embed-chunk";
  documentId: string;
  userId: string;
  chunkIndex: number;
  content: string;
  metadata: ChunkMetadata;
  processingGeneration: string;
}
export function validateDocumentJob(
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
    job.storagePath.length > 0 &&
    ["pdf", "txt", "html", "md", "csv"].includes(String(job.filetype))
  );
}

export function validateEmbeddingJob(
  value: unknown,
): value is DocumentEmbeddingJob {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const job = value as Record<string, unknown>;

  return (
    job.type === "embed-chunk" &&
    typeof job.documentId === "string" &&
    job.documentId.length > 0 &&
    typeof job.userId === "string" &&
    job.userId.length > 0 &&
    Number.isInteger(job.chunkIndex) &&
    (job.chunkIndex as number) >= 0 &&
    typeof job.content === "string" &&
    job.content.trim().length > 0 &&
    typeof job.metadata === "object" &&
    job.metadata !== null &&
    !Array.isArray(job.metadata)
  );
}
