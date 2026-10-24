import { extractKeywords } from "yake-ts";

import type { ChunkKeyword } from "../../../db/drizzle/schema";

export interface ExtractedKeywords {
  keywords: string[];
  keywordDetails: ChunkKeyword[];
}

export function createKeywords(
  text: string,
  limit = 10,
): ExtractedKeywords {
  if (!text.trim()) {
    return {
      keywords: [],
      keywordDetails: [],
    };
  }

  const results = extractKeywords(text, {
    maxNgramSize: 3,
    limit: Math.max(1, Math.min(50, Math.floor(limit))),
  });

  const keywordDetails: ChunkKeyword[] = results.map((result) => ({
    keyword: result.keyword,
    normalized: result.normalized,
    score: result.score,
    ngramSize: result.ngramSize,
    occurrences: result.occurrences,
    sentenceIds: result.sentenceIds,
  }));

  return {
    keywords: keywordDetails.map((item) => item.normalized),
    keywordDetails,
  };
}