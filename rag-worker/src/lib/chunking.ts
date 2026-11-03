import { neon } from '@neondatabase/serverless';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { extractKeywords } from 'yake-ts';

import type { ChunkMetadata, ChunkKeyword } from '../../../db/drizzle/schema/documents';

const textSplitter = new RecursiveCharacterTextSplitter({
	chunkSize: 1000,
	chunkOverlap: 150,
	separators: ['\n\n', '\n', '. ', ' ', ''],
});

export interface ProcessedChunk {
	chunkIndex: number;
	content: string;
	metadata: ChunkMetadata;
}

interface CreateChunksOptions {
	fileName: string;
	pageNumber?: number;
	heading?: string[];
}

export async function createChunks(text: string, options: CreateChunksOptions): Promise<ProcessedChunk[]> {
	const normalizedText = text.replace(/\r\n/g, '\n').trim();

	if (!normalizedText) {
		return [];
	}

	const splitTexts = await textSplitter.splitText(normalizedText);

	return splitTexts.map((content, chunkIndex) => {
		const keywordDetails: ChunkKeyword[] = extractKeywords(content, {
			limit: 10,
			maxNgramSize: 3,
		});

		return {
			chunkIndex,
			content,
			metadata: {
				heading: options.heading ?? [],
				...(options.pageNumber !== undefined ? { pageNumber: options.pageNumber } : {}),
				fileName: options.fileName,
				keywords: keywordDetails.map((item) => item.normalized),
				keywordDetails,
				characterCount: content.length,
				wordCount: content.split(/\s+/).filter(Boolean).length,
			},
		};
	});
}

interface SaveChunkInput {
	documentId: string;
	userId: string;
	chunkIndex: number;
	content: string;
	embedding: number[];
	metadata: ChunkMetadata;
}

export async function saveChunk(databaseUrl: string, chunk: SaveChunkInput): Promise<void> {
	if (chunk.embedding.length !== 768) {
		throw new Error('Expected a 768-dimensional embedding.');
	}

	if (!chunk.embedding.every(Number.isFinite)) {
		throw new Error('Embedding contains invalid numeric values.');
	}

	const sql = neon(databaseUrl);

	const searchableText = [chunk.content, chunk.metadata.fileName, ...(chunk.metadata.keywords ?? [])].filter(Boolean).join(' ');

	await sql`
    INSERT INTO chunks (
      document_id,
      user_id,
      chunk_index,
      content,
      embedding,
      metadata,
      search_vector
    )
    VALUES (
      ${chunk.documentId}::uuid,
      ${chunk.userId},
      ${chunk.chunkIndex},
      ${chunk.content},
      ${JSON.stringify(chunk.embedding)}::vector,
      ${JSON.stringify(chunk.metadata)}::jsonb,
      to_tsvector('english', ${searchableText})
    )
    ON CONFLICT (document_id, chunk_index)
    DO UPDATE SET
      content = EXCLUDED.content,
      embedding = EXCLUDED.embedding,
      metadata = EXCLUDED.metadata,
      search_vector = EXCLUDED.search_vector,
      updated_at = NOW()
    WHERE chunks.user_id = EXCLUDED.user_id
  `;

	const rows = await sql`
    SELECT user_id
    FROM chunks
    WHERE document_id = ${chunk.documentId}::uuid
      AND chunk_index = ${chunk.chunkIndex}
    LIMIT 1
  `;

	if (!rows.length || rows[0].user_id !== chunk.userId) {
		throw new Error('Chunk persistence failed or ownership did not match.');
	}
}
