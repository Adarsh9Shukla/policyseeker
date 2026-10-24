import { neon } from "@neondatabase/serverless";

interface DocumentStatusEnv {
  DB_URL: string;
}

type DocumentStatus =
  | "pending"
  | "uploaded"
  | "processing"
  | "ready"
  | "failed";

export async function updateDocumentStatus(
  env: DocumentStatusEnv,
  documentId: string,
  userId: string,
  status: DocumentStatus,
): Promise<void> {
  const sql = neon(env.DB_URL);

  const rows = await sql`
    UPDATE documents
    SET
      status = ${status},
      updated_at = NOW()
    WHERE id = ${documentId}
      AND user_id = ${userId}
    RETURNING id
  `;

  if (rows.length === 0) {
    throw new Error(
      "Document not found or document ownership mismatch.",
    );
  }
}