import "server-only";

interface DocumentProcessingJob {
  type: "process-document";
  documentId: string;
  userId: string;
  storagePath: string;
  filetype: string;
}

export async function enqueueDocument(
  job: DocumentProcessingJob,
): Promise<void> {
  const workerUrl = process.env.QUEUE_WORKER_URL;
  const secret = process.env.QUEUE_API_SECRET;
console.log(workerUrl,secret);
  if (!workerUrl || !secret) {
    throw new Error("Queue worker configuration is missing");
  }

  const response = await fetch(
    `${workerUrl}/enqueue/document`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify(job),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Failed to enqueue document: HTTP ${response.status}`,
    );
  }
}