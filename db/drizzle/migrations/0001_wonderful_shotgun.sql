ALTER TABLE "chunks" ADD COLUMN "search_vector" "tsvector";--> statement-breakpoint
CREATE INDEX "chunks_search_vector_idx" ON "chunks" USING gin ("search_vector");