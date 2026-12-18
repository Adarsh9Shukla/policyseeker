import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  customType,
} from "drizzle-orm/pg-core";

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
    return typeof value === "string" ? JSON.parse(value) : (value as number[]);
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
export const tsvector = customType<{
  data: string;
}>({
  dataType() {
    return "tsvector";
  },
});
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
export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    userId: text("user_id").notNull(),

    title: text("title").notNull(),

    // Documents may contain much more than 100 characters.
    content: text("content"),

    status: documentStatusEnum("status").notNull().default("pending"),

    processing: jsonb("processing")
      .$type<DocumentProcessing>()
      .notNull()
      .default({
        parser: "unstructured",
      }),
    storagePath: text("storage_path"),
    pageCount: integer("page_count"),

    filetype: documentFiletypeEnum("filetype").notNull(),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("documents_user_id_idx").on(table.userId),
    index("documents_status_idx").on(table.status),
    index("documents_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const chunks = pgTable(
  "chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, {
        onDelete: "cascade",
      }),

    userId: text("user_id").notNull(),

    chunkIndex: integer("chunk_index").notNull(),

    content: text("content").notNull(),

    embedding: vector("embedding").notNull(),
    searchVector: tsvector("search_vector"),
    metadata: jsonb("metadata").$type<ChunkMetadata>().notNull().default({
      heading: [],
      fileName: "",
      keywords: [],
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("chunks_document_chunk_unique").on(
      table.documentId,
      table.chunkIndex,
    ),
    index("chunks_embedding_hnsw_idx").using(
      "hnsw",
      table.embedding.op("vector_cosine_ops"),
    ),
    index("chunks_document_id_idx").on(table.documentId),

    index("chunks_user_document_idx").on(table.userId, table.documentId),

    index("chunks_keywords_idx").using("gin", table.metadata),

    index("chunks_search_vector_idx").using("gin", table.searchVector),
  ],
);
