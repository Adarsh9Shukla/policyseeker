import { FusedResult, RankedResult } from "@/types/types";

export function reciprocalRankFusion<
  T extends RankedResult,
>(
  semanticResults: T[],
  keywordResults: T[],
  topK = 10,
  k = 60,
): FusedResult<T>[] {
  const results = new Map<
    string,
    FusedResult<T>
  >();

  function addResults(
    chunks: T[],
    source: "semantic" | "keyword",
  ) {
    chunks.forEach((chunk, index) => {
      const rank = index + 1;

      const existing = results.get(chunk.id);

      if (existing) {
        existing.rrfScore += 1 / (k + rank);

        if (source === "semantic") {
          existing.semanticRank = rank;
        } else {
          existing.keywordRank = rank;
        }
      } else {
        results.set(chunk.id, {
          chunk,
          rrfScore: 1 / (k + rank),
          semanticRank:
            source === "semantic" ? rank : null,
          keywordRank:
            source === "keyword" ? rank : null,
        });
      }
    });
  }

  addResults(semanticResults, "semantic");
  addResults(keywordResults, "keyword");

  return Array.from(results.values())
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .slice(0, Math.max(1, Math.min(topK, 50)));
}