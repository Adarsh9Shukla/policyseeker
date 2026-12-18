export type RagSource = {
  id?: string;
  content: string;
  documentId?: string;
};

export type RagResult = {
  answer: string;
  sources: RagSource[];
};

export type EvalCase = {
  id: string;
  question: string;
  expectedFacts: string[];
  expectedSourceTerms: string[];
  shouldAbstain?: boolean;
};

export type EvalResult = {
  id: string;
  question: string;
  score: number;
  factScore: number;
  sourceScore: number;
  citationScore: number;
  abstentionScore: number;
  passed: boolean;
  answer: string;
};

export const evalCases: EvalCase[] = [
  {
    id: "factual-answer",
    question: "What is the main subject of the document?",
    expectedFacts: [],
    expectedSourceTerms: [],
  },
  {
    id: "specific-detail",
    question: "What important details does the document mention?",
    expectedFacts: [],
    expectedSourceTerms: [],
  },
  {
    id: "data-collection",
    question: "What information does the document collect?",
    expectedFacts: [],
    expectedSourceTerms: [],
  },
  {
    id: "data-sharing",
    question: "Does the document explain how information is shared?",
    expectedFacts: [],
    expectedSourceTerms: [],
  },
  {
    id: "unsupported-question",
    question: "What exact refund period does the document guarantee?",
    expectedFacts: [],
    expectedSourceTerms: [],
    shouldAbstain: true,
  },
];

function normalize(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
}

function calculateFactScore(answer: string, expectedFacts: string[]) {
  if (expectedFacts.length === 0) return 1;

  const normalized = normalize(answer);

  const matched = expectedFacts.filter((fact) =>
    normalized.includes(normalize(fact)),
  );

  return matched.length / expectedFacts.length;
}

function calculateSourceScore(sources: RagSource[], expectedTerms: string[]) {
  if (expectedTerms.length === 0) {
    return sources.length > 0 ? 1 : 0;
  }

  if (!sources.length) return 0;

  const content = normalize(sources.map((source) => source.content).join(" "));

  const matched = expectedTerms.filter((term) =>
    content.includes(normalize(term)),
  );

  return matched.length / expectedTerms.length;
}

function calculateCitationScore(answer: string, sources: RagSource[]) {
  const citations = [...answer.matchAll(/\[Source\s+(\d+)\]/gi)];

  if (!citations.length) return 0;
  if (!sources.length) return 0;

  const valid = citations.filter((match) => {
    const index = Number(match[1]) - 1;
    return index >= 0 && index < sources.length;
  });

  return valid.length / citations.length;
}

function calculateAbstentionScore(answer: string, shouldAbstain?: boolean) {
  if (!shouldAbstain) return 1;

  const normalized = normalize(answer);

  const abstentionPhrases = [
    "not specified",
    "not mentioned",
    "cannot determine",
    "does not mention",
    "not available",
    "insufficient information",
    "cannot find",
  ];

  return abstentionPhrases.some((phrase) => normalized.includes(phrase))
    ? 1
    : 0;
}

export function scoreCase(test: EvalCase, result: RagResult): EvalResult {
  const factScore = calculateFactScore(result.answer, test.expectedFacts);

  const sourceScore = calculateSourceScore(
    result.sources,
    test.expectedSourceTerms,
  );

  const citationScore = calculateCitationScore(result.answer, result.sources);

  const abstentionScore = calculateAbstentionScore(
    result.answer,
    test.shouldAbstain,
  );

  const score =
    factScore * 50 +
    sourceScore * 25 +
    citationScore * 15 +
    abstentionScore * 10;

  return {
    id: test.id,
    question: test.question,
    score: Math.round(score),
    factScore: Math.round(factScore * 100),
    sourceScore: Math.round(sourceScore * 100),
    citationScore: Math.round(citationScore * 100),
    abstentionScore: Math.round(abstentionScore * 100),
    passed: score >= 80,
    answer: result.answer,
  };
}

export async function runRagEvals(
  ask: (question: string) => Promise<RagResult>,
) {
  const results: EvalResult[] = [];

  console.log("\n🚀 Starting RAG evaluations...\n");

  for (const test of evalCases) {
    console.log(`Testing: ${test.id}`);

    try {
      const response = await ask(test.question);
      const result = scoreCase(test, response);

      results.push(result);

      console.log(
        `${result.passed ? "✅" : "❌"} ${result.id}: ${result.score}/100`,
      );
    } catch (error) {
      console.error(`Failed: ${test.id}`, error);
    }
  }

  const averageScore = results.length
    ? results.reduce((sum, result) => sum + result.score, 0) / results.length
    : 0;

  const summary = {
    totalTests: evalCases.length,
    completedTests: results.length,
    passed: results.filter((result) => result.passed).length,
    failed: results.filter((result) => !result.passed).length,
    averageScore: Math.round(averageScore),
  };

  console.log("\n========== EVALUATION SUMMARY ==========");
  console.table(results);
  console.log(summary);

  return { summary, results };
}
