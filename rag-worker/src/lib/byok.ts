
import { neon } from "@neondatabase/serverless";
import { GoogleGenAI } from "@google/genai";

const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;

interface ByokEnv {
  DB_URL: string;
  API_ENCRYPTION_KEY: string;
}

interface DocumentJob {
  documentId: string;
  userId: string;
}

interface DocumentCredential {
  id: string;
  user_id: string;
  storage_path: string | null;
  api_encrypted: string | null;
}

interface DocumentOwnershipEnv {
  DB_URL: string;
}

interface DocumentOwnershipJob {
  documentId: string;
  userId: string;
}

export async function verifyDocumentOwnership(
  job: DocumentOwnershipJob,
  env: DocumentOwnershipEnv,
): Promise<{ storagePath: string }> {
  const sql = neon(env.DB_URL);

  const rows = await sql`
    SELECT
      id,
      user_id,
      storage_path
    FROM documents
    WHERE id = ${job.documentId}
      AND user_id = ${job.userId}
    LIMIT 1
  `;

  const document = rows[0];

  if (!document) {
    throw new Error(
      "Document not found or document ownership mismatch.",
    );
  }

  if (
    typeof document.storage_path !== "string" ||
    !document.storage_path.trim()
  ) {
    throw new Error("Document storage path is missing.");
  }

  return {
    storagePath: document.storage_path,
  };
}
function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}


export async function decryptApiKey(
  encryptedValue: string,
  encryptionKeyBase64: string,
): Promise<string> {
  const parts = encryptedValue.split(":");

  if (parts.length !== 3) {
    throw new Error("Invalid encrypted API key format.");
  }

  const [ivString, authTagString, ciphertextString] = parts;

  const iv = decodeBase64(ivString);
  const authTag = decodeBase64(authTagString);
  const ciphertext = decodeBase64(ciphertextString);
  const rawKey = decodeBase64(encryptionKeyBase64);

  if (
    iv.length !== 12 ||
    authTag.length !== 16 ||
    rawKey.length !== 32 ||
    ciphertext.length === 0
  ) {
    throw new Error("Invalid encryption data.");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(rawKey),
    { name: "AES-GCM" },
    false,
    ["decrypt"],
  );

  // Web Crypto expects the authentication tag appended
  // to the ciphertext.
  const combined = new Uint8Array(
    ciphertext.length + authTag.length,
  );

  combined.set(ciphertext, 0);
  combined.set(authTag, ciphertext.length);

  try {
    const plaintext = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: toArrayBuffer(iv),
        tagLength: 128,
      },
      key,
      toArrayBuffer(combined),
    );

    return new TextDecoder().decode(plaintext);
  } catch {
    throw new Error(
      "API key decryption failed. Check the encryption key configuration.",
    );
  }
}

/**
 * Retrieves the API key for the owner of the requested document.
 *
 * The document ID and user ID must both match the database.
 */
export async function getDocumentApiKey(
  job: DocumentJob,
  env: ByokEnv,
): Promise<{
  apiKey: string;
  storagePath: string;
}> {
  const sql = neon(env.DB_URL);

  const rows = await sql`
    SELECT
      d.id,
      d.user_id,
      d.storage_path,
      u.api_encrypted
    FROM documents AS d
    JOIN "user" AS u
      ON u.id = d.user_id
    WHERE d.id = ${job.documentId}
      AND d.user_id = ${job.userId}
    LIMIT 1
  ` as DocumentCredential[];

  const document = rows[0];

  if (!document) {
    throw new Error(
      "Document not found or document ownership mismatch.",
    );
  }

  if (!document.storage_path) {
    throw new Error("Document storage path is missing.");
  }

  if (!document.api_encrypted) {
    throw new Error(
      "Gemini API key is not configured for this user.",
    );
  }

  const apiKey = await decryptApiKey(
    document.api_encrypted,
    env.API_ENCRYPTION_KEY,
  );

  if (!apiKey.trim()) {
    throw new Error("Decrypted Gemini API key is empty.");
  }

  return {
    apiKey,
    storagePath: document.storage_path,
  };
}


export async function generateDocumentEmbedding(
  apiKey: string,
  content: string,
): Promise<number[]> {
  if (!content.trim()) {
    throw new Error("Cannot embed empty content.");
  }

  const gemini = new GoogleGenAI({ apiKey });

  const response = await gemini.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: content,
    config: {
      taskType: "RETRIEVAL_DOCUMENT",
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

