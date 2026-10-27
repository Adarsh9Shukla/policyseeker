import "server-only";

import { GoogleGenAI } from "@google/genai";
import { auth } from "../auth/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { decryptApiKey } from "../utils/encrytion";
import { EmbeddingTask, RetrievedDocument } from "@/types/types";

const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;


/**
 * Retrieves and decrypts the current user's Gemini API key.
 * Only call this from a Next.js request context.
 */
async function getApi(): Promise<string> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const encryptedApiKey = session.user.apiEncrypted;

  if (!encryptedApiKey) {
    throw new Error("Please configure your Gemini API key first.");
  }

  const apiKey = decryptApiKey(encryptedApiKey);

  if (!apiKey) {
    throw new Error("Unable to decrypt your Gemini API key.");
  }

  return apiKey;
}

/**
 * Creates a Gemini client using an explicitly provided API key.
 *
 * Do not log the API key or the client configuration.
 */
export function createGeminiClient(apiKey: string): GoogleGenAI {
  if (!apiKey.trim()) {
    throw new Error("A Gemini API key is required.");
  }

  return new GoogleGenAI({ apiKey });
}


export async function generateEmbeddingWithApiKey(
  apiKey: string,
  text: string,
  taskType: EmbeddingTask = "RETRIEVAL_DOCUMENT",
): Promise<number[]> {
  if (!text.trim()) {
    throw new Error("Text cannot be empty.");
  }

  const gemini = createGeminiClient(apiKey);

  const response = await gemini.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: text,
    config: {
      taskType,
      outputDimensionality: EMBEDDING_DIMENSIONS,
    },
  });

  const embedding = response.embeddings?.[0]?.values;

  if (
    !embedding ||
    embedding.length !== EMBEDDING_DIMENSIONS ||
    !embedding.every(Number.isFinite)
  ) {
    throw new Error("Gemini returned an invalid embedding.");
  }

  return embedding;
}


export async function generateEmbedding(
  text: string,
  taskType: EmbeddingTask = "RETRIEVAL_DOCUMENT",
): Promise<number[]> {
  const apiKey = await getApi();

  return generateEmbeddingWithApiKey(
    apiKey,
    text,
    taskType,
  );
}

export async function retrieveDocuments(
  query: string,
  topK = 5,
): Promise<RetrievedDocument[]> {
  if (!query.trim()) {
    throw new Error("Query cannot be empty.");
  }

  if (!Number.isInteger(topK) || topK < 1 || topK > 20) {
    throw new Error("topK must be between 1 and 20.");
  }

  const queryEmbedding = await generateEmbedding(
    query,
    "RETRIEVAL_QUERY",
  );

  // TODO:
  // 1. Query your chunks table.
  // 2. Calculate cosine distance against queryEmbedding.
  // 3. Sort by ascending cosine distance.
  // 4. Return the topK results.

  console.log("Query embedding generated:", queryEmbedding.length);

  return [];
}