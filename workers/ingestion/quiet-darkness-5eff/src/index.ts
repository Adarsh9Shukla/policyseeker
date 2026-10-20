interface IngestionJob {
  type: "document.ingest";
  documentId: string;
  text: string;
  createdAt: string;
}

interface Env {}

interface Chunk {
  documentId: string;
  chunkIndex: number;
  text: string;
}

function isIngestionJob(value: unknown): value is IngestionJob {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const job = value as Record<string, unknown>;

  return (
    job.type === "document.ingest" &&
    typeof job.documentId === "string" &&
    job.documentId.length > 0 &&
    typeof job.text === "string" &&
    job.text.trim().length > 0 &&
    job.text.length <= 100_000 &&
    typeof job.createdAt === "string"
  );
}

function chunkText(
  text: string,
  chunkSize = 1000,
  overlap = 150
): string[] {
  if (
    chunkSize <= 0 ||
    overlap < 0 ||
    overlap >= chunkSize
  ) {
    throw new Error("Invalid chunking settings");
  }

  const chunks: string[] = [];
  const step = chunkSize - overlap;

  for (let start = 0; start < text.length; start += step) {
    const part = text.slice(start, start + chunkSize);

    if (part.trim()) {
      chunks.push(part);
    }
  }

  return chunks;
}

export default {
  async queue(
    batch: MessageBatch<unknown>,
    _env: Env
  ): Promise<void> {
    for (const message of batch.messages) {
      const body: unknown = message.body;

      if (!isIngestionJob(body)) {
        console.error("Invalid ingestion job; discarding message");
        message.ack();
        continue;
      }

      try {
        const chunks: Chunk[] = chunkText(body.text).map(
          (text, chunkIndex) => ({
            documentId: body.documentId,
            chunkIndex,
            text
          })
        );

        console.log("Document chunked", {
          documentId: body.documentId,
          chunkCount: chunks.length
        });

        // TODO: Generate embeddings and persist chunks.
        // Acknowledge only after processing succeeds.
        message.ack();
      } catch (error) {
        console.error("Ingestion failed", {
          documentId: body.documentId,
          error:
            error instanceof Error
              ? error.message
              : String(error)
        });

        message.retry({ delaySeconds: 30 });
      }
    }
  }
} satisfies ExportedHandler<Env>;