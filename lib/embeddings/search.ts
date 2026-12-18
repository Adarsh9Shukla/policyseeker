import { db } from "@/db/drizzle";
import { chunks } from "@/db/drizzle/schema";
import { generateEmbeddingWithApiKey } from "../gemini/helper";
import { and, asc, cosineDistance, desc, eq, sql } from "drizzle-orm";

// ============================================
// Semantic Search
// ============================================

export const semanticSearch = async (
  api: string,
  query: string,
  userId: string,
  topK = 10,
) => {
  if (!query.trim()) {
    throw new Error("Query cannot be empty.");
  }

  if (!userId) {
    throw new Error("User ID is required.");
  }

  if (!Number.isInteger(topK) || topK < 1 || topK > 50) {
    throw new Error("topK must be between 1 and 50.");
  }

  // Generate query embedding.
  const embeddingStart = Date.now();

  const queryEmbedding = await generateEmbeddingWithApiKey(
    api,
    query,
    "RETRIEVAL_QUERY",
  );

  console.log("Query embedding time:", Date.now() - embeddingStart, "ms");

  // Validate embedding dimensions.
  if (queryEmbedding.length !== 768 || !queryEmbedding.every(Number.isFinite)) {
    throw new Error("Invalid query embedding. Expected 768 finite values.");
  }

  // Calculate cosine distance once.
  const distance = cosineDistance(chunks.embedding, queryEmbedding);

  const similarity = sql<number>`1 - (${distance})`;

  // Retrieve the closest chunks belonging to this user.
  const searchStart = Date.now();

  const results = await db
    .select({
      id: chunks.id,
      documentId: chunks.documentId,
      chunkIndex: chunks.chunkIndex,
      content: chunks.content,
      metadata: chunks.metadata,
      distance,
      similarity,
    })
    .from(chunks)
    .where(eq(chunks.userId, userId))
    .orderBy(asc(distance), asc(chunks.id))
    .limit(topK);

  console.log("Semantic database search time:", Date.now() - searchStart, "ms");

  return results;
};

// ============================================
// Keyword Search
// ============================================

export const keywordSearch = async (
  query: string,
  userId: string,
  topK = 10,
) => {
  if (!query.trim()) {
    throw new Error("Query cannot be empty.");
  }

  if (!userId) {
    throw new Error("User ID is required.");
  }

  if (!Number.isInteger(topK) || topK < 1 || topK > 50) {
    throw new Error("topK must be between 1 and 50.");
  }

  // Convert the user query into a PostgreSQL search query.
  const searchQuery = sql`
    websearch_to_tsquery('english', ${query})
  `;

  // Calculate keyword relevance.
  const score = sql<number>`
    ts_rank_cd(
      ${chunks.searchVector},
      ${searchQuery}
    )
  `;

  const searchStart = Date.now();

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
      and(
        eq(chunks.userId, userId),
        sql`${chunks.searchVector} @@ ${searchQuery}`,
      ),
    )
    .orderBy(desc(score), asc(chunks.id))
    .limit(topK);

  console.log("Keyword search time:", Date.now() - searchStart, "ms");

  return results;
};
