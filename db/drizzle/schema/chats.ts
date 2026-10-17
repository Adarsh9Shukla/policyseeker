
import {
  pgTable,
  uuid,
  text,
  integer,
  real,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export interface ChatSource {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  scoreSemantic?: number;
  scoreKeywords?: number;
  ranking: number;
  snippet?: string;
  metadata: {
    heading: string[];
    pageNumber?: number;
    fileName: string;
  };
}

export const chats = pgTable(
  "chats",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    userId: text("user_id").notNull(),

    title: text("title")
      .notNull()
      .default("New chat"),

    humanMessage: text("human_message").notNull(),

    aiMessage: text("ai_message").notNull(),

    sources: jsonb("sources")
      .$type<ChatSource[]>()
      .notNull()
      .default([]),

    model: text("model").notNull(),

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
    index("chats_user_id_idx").on(table.userId),

    index("chats_user_updated_idx").on(
      table.userId,
      table.updatedAt,
    ),
  ],
);

export type Chat = typeof chats.$inferSelect;
export type NewChat = typeof chats.$inferInsert;
