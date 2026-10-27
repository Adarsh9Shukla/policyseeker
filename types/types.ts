import { customType } from "drizzle-orm/gel-core";
import { pgEnum } from "drizzle-orm/pg-core";

export interface RankedResult {
  id: string;
  documentId: string;
  content: string;
}

export interface FusedResult<T extends RankedResult> {
  chunk: T;
  rrfScore: number;
  semanticRank: number | null;
  keywordRank: number | null;
}
export type EmbeddingTask =
  | "RETRIEVAL_DOCUMENT"
  | "RETRIEVAL_QUERY";

export interface RetrievedDocument {
  id: number;
  content: string;
  sourceId: string | null;
  similarity: number;
}

export const vector = customType<{
  data: number[];
  driverData: string;
}>({
  dataType() {
    return "vector(768)";
  },

  toDriver(value) {
    if (value.length !== 768) {
      throw new Error("Expected a 768-dimensional embedding");
    }

    return JSON.stringify(value);
  },

  fromDriver(value) {
    return typeof value === "string"
      ? JSON.parse(value)
      : (value as number[]);
  },
});

export const documentStatusEnum = pgEnum("document_status", [
  "pending",
  "uploaded",
  "processing",
  "ready",
  "failed",
]);

export const documentFiletypeEnum = pgEnum("document_filetype", [
  "pdf",
  "docx",
  "ppt",
  "odt",
  "txt",
  "html",
  "md",
  "csv",
]);

export const parserTypeEnum = pgEnum("parser_type", [
  "structured",
  "unstructured",
]);

export interface DocumentProcessing {
  parser: "structured" | "unstructured";
  parserVersion?: string;
  chunkerVersion?: string;
  embeddingModel?: string;
  embeddingDimension?: number;
  expectedChunks?: number;
  completedChunks?: number;
  processingGeneration?: string;
  errorMsg?: string;
}


export interface ChunkKeyword {
  keyword: string;
  normalized: string;
  score: number;
  ngramSize: number;
  occurrences: number;
  sentenceIds: number[];
}

export interface ChunkMetadata {
  heading: string[];
  pageNumber?: number;
  fileName: string;
  keywords: string[];
  keywordDetails?: ChunkKeyword[];
  characterCount?: number;
  wordCount?: number;
}

export type Source = {
  id?: string;
  documentId?: string;
  fileName?: string;
  title?: string;
  pageNumber?: number | null;
  heading?: string | string[];
  content?: string;
  rrfScore?: number;

  document?: {
    id: string;
    title: string;
    filetype: string;
    pageCount?: number | null;
  } | null;
};
export type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
};