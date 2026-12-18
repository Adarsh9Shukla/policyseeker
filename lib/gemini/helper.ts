// import "server-only";

import { auth } from "../auth/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { decryptApiKey } from "../utils/encrytion";
import { createGeminiClient } from "@/lib/gemini/client";
import type { EmbeddingTask } from "@/types/types";

const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;
const GEMINI_TIMEOUT = 60_000;

/**
 * Retrieves and decrypts the authenticated user's Gemini API key.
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

  if (!apiKey?.trim()) {
    throw new Error("Unable to decrypt your Gemini API key.");
  }

  return apiKey;
}

/**
 * Creates a Gemini client using an explicitly provided API key.
 */

/**
 * Generates an embedding using a user's Gemini API key.
 */
export async function generateEmbeddingWithApiKey(
  apiKey: string,
  text: string,
  taskType: EmbeddingTask = "RETRIEVAL_DOCUMENT",
): Promise<number[]> {
  if (!apiKey?.trim()) {
    throw new Error("A Gemini API key is required.");
  }

  if (!text?.trim()) {
    throw new Error("Text cannot be empty.");
  }

  const gemini = createGeminiClient(apiKey);

  const startTime = Date.now();

  const response = await gemini.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: text,
    config: {
      taskType,
      outputDimensionality: EMBEDDING_DIMENSIONS,
    },
  });

  console.log("Gemini embedding time:", Date.now() - startTime, "ms");

  const embedding = response.embeddings?.[0]?.values;

  if (
    !embedding ||
    embedding.length !== EMBEDDING_DIMENSIONS ||
    !embedding.every(Number.isFinite)
  ) {
    throw new Error(
      `Invalid embedding. Expected ${EMBEDDING_DIMENSIONS} finite values.`,
    );
  }

  return embedding;
}

/**
 * Generates an embedding using the authenticated user's API key.
 */
export async function generateEmbedding(
  text: string,
  taskType: EmbeddingTask = "RETRIEVAL_DOCUMENT",
): Promise<number[]> {
  if (!text?.trim()) {
    throw new Error("Text cannot be empty.");
  }

  const apiKey = await getApi();

  return generateEmbeddingWithApiKey(apiKey, text, taskType);
}
