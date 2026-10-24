import { neon } from "@neondatabase/serverless";

export async function setExpectedChunkCount(
  databaseUrl: string,
  documentId: string,
  userId: string,
  expectedChunks: number,
  processingGeneration: string,
): Promise<void> {
  if (!Number.isInteger(expectedChunks) || expectedChunks < 0) {
    throw new Error("expectedChunks must be a non-negative integer");
  }

  const sql = neon(databaseUrl);

  const rows = await sql`
    UPDATE documents
    SET
      status = 'processing',
      processing =
        COALESCE(processing, '{}'::jsonb)
        || jsonb_build_object(
          'expectedChunks', ${expectedChunks}::integer,
          'completedChunks', 0,
          'processingGeneration', ${processingGeneration}::text,
          'errorMsg', NULL::text
        ),
      updated_at = NOW()
    WHERE id = ${documentId}::uuid
      AND user_id = ${userId}::text
    RETURNING id
  `;

  if (rows.length === 0) {
    throw new Error("Document not found or ownership mismatch");
  }

  console.log("[document-progress] Expected chunk count saved:", {
    documentId,
    expectedChunks,
    processingGeneration,
  });
}

export async function updateCompletionStatus(
  databaseUrl: string,
  documentId: string,
  userId: string,
  processingGeneration: string,
): Promise<{
  status: string;
  expected: number;
  saved: number;
}> {
  const sql = neon(databaseUrl);

  const rows = await sql`
    WITH progress AS (
      SELECT
        d.id,
        (d.processing->>'expectedChunks')::int AS expected,
        d.processing->>'processingGeneration' AS generation,
        COUNT(c.id)::int AS saved
      FROM documents d
      LEFT JOIN chunks c
        ON c.document_id = d.id
        AND c.user_id = d.user_id
      WHERE d.id = ${documentId}::uuid
        AND d.user_id = ${userId}
      GROUP BY d.id
    )
    UPDATE documents AS d
    SET
      status = CASE
        WHEN progress.generation = ${processingGeneration}
          AND progress.expected IS NOT NULL
          AND progress.saved = progress.expected
          THEN 'ready'::document_status
        ELSE 'processing'::document_status
      END,
      processing =
        COALESCE(d.processing, '{}'::jsonb)
        || jsonb_build_object(
          'completedChunks', progress.saved
        ),
      updated_at = NOW()
    FROM progress
    WHERE d.id = progress.id
      AND progress.generation = ${processingGeneration}
    RETURNING
      d.status,
      progress.expected,
      progress.saved
  `;

  if (rows.length === 0) {
    throw new Error(
      "Document missing or processing generation has changed",
    );
  }

  return {
    status: String(rows[0].status),
    expected: Number(rows[0].expected),
    saved: Number(rows[0].saved),
  };
}