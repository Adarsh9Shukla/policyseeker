import { db } from "@/db/drizzle";
import { chunks, user } from "@/db/drizzle/schema";
import { decryptApiKey } from "../utils/encrytion";
import { generateEmbeddingWithApiKey } from "../gemini/helper";
import { cosineDistance, desc, eq, sql } from "drizzle-orm";

export const semanticSearch = async (
  api: string,
  query: string,
  userId: string,
  topK = 10,
) => {
  if (!query.trim()) {
    throw new Error("Query cannot be empty.");
  }

  if (!Number.isInteger(topK) || topK < 1 || topK > 50) {
    throw new Error("topK must be between 1 and 50.");
  }

  const queryEmbedding = await generateEmbeddingWithApiKey(
    api,
    query,
    "RETRIEVAL_QUERY",
  );

  const distance = cosineDistance(
    chunks.embedding,
    queryEmbedding,
  );

  const results = await db
    .select({
      id: chunks.id,
      documentId: chunks.documentId,
      content: chunks.content,
      distance,
      similarity: sql<number>`1 - (${distance})`,
    })
    .from(chunks)
    .where(eq(chunks.userId, userId))
    .orderBy(distance)
    .limit(topK);

  return results;
};
export const keywordSearch = async (
  query: string,
  userId: string,
  topK = 10,
) => {
  if (!query.trim()) {
    throw new Error("Query cannot be empty");
  }

  const safeTopK = Math.max(1, Math.min(topK, 50));

  // Search chunk content and metadata using PostgreSQL full-text search.
  const searchVector = sql`
    to_tsvector(
      'english',
      ${chunks.content} || ' ' || COALESCE(${chunks.metadata}::text, '')
    )
  `;

  const searchQuery = sql`
    websearch_to_tsquery('english', ${query})
  `;

  const score = sql<number>`
    ts_rank_cd(
      ${searchVector},
      ${searchQuery}
    )
  `;

  const results = await db
    .select({
      id: chunks.id,
      documentId: chunks.documentId,
      chunkIndex: chunks.chunkIndex,
      content: chunks.content,
      metadata: chunks.metadata,
      score,
    })
    .from(chunks)
    .where(
      sql`
        ${chunks.userId} = ${userId}
        AND ${searchVector} @@ ${searchQuery}
      `,
    )
    .orderBy(desc(score))
    .limit(safeTopK);

  return results;
};