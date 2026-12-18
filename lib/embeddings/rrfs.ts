import type { FusedResult, RankedResult } from "@/types/types";

export function reciprocalRankFusion<T extends RankedResult>(
  semanticResults: T[],
  keywordResults: T[],
  topK = 10,
  k = 60,
): FusedResult<T>[] {
  if (!Number.isFinite(k) || k < 1) {
    throw new Error("RRF constant must be a positive number.");
  }

  const safeTopK = Number.isFinite(topK)
    ? Math.max(1, Math.min(Math.floor(topK), 50))
    : 10;

  const results = new Map<string, FusedResult<T>>();

  function addResults(chunks: T[], source: "semantic" | "keyword") {
    const seen = new Set<string>();

    chunks.forEach((chunk, index) => {
      if (seen.has(chunk.id)) {
        return;
      }

      seen.add(chunk.id);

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
          semanticRank: source === "semantic" ? rank : null,
          keywordRank: source === "keyword" ? rank : null,
        });
      }
    });
  }

  addResults(semanticResults, "semantic");
  addResults(keywordResults, "keyword");

  return Array.from(results.values())
    .sort((a, b) => {
      // Primary: highest RRF score.
      const scoreDifference = b.rrfScore - a.rrfScore;

      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      // Secondary: prefer chunks found by both methods.
      const aSources =
        Number(a.semanticRank !== null) + Number(a.keywordRank !== null);

      const bSources =
        Number(b.semanticRank !== null) + Number(b.keywordRank !== null);

      if (aSources !== bSources) {
        return bSources - aSources;
      }

      // Final: deterministic ordering.
      return a.chunk.id.localeCompare(b.chunk.id);
    })
    .slice(0, safeTopK);
}
