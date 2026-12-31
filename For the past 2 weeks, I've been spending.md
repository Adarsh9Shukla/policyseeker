For the past 2 weeks, I've been spending a lot of time learning about RAG (Retrieval-Augmented Generation) and trying to understand what actually happens behind the scenes.

I started with a basic RAG implementation:

Document upload → Chunking → Embeddings → Vector Database → Retrieval → LLM response.

It worked, but I wanted to understand what happens between retrieval and answer generation, and how we can improve the quality of retrieved information.

So I started exploring the algorithms and concepts behind RAG, and decided to put what I learned into a project called **PolicySeekerAI**.

Here's what I've learned and implemented so far:

**1. Understanding Vector Databases**

I spent time understanding how vector databases perform similarity searches and how Approximate Nearest Neighbor (ANN) algorithms work.

Some concepts I explored:
- HNSW (Hierarchical Navigable Small World)
- IVF (Inverted File Index)
- Cosine Similarity and Cosine Distance

I also learned how pgvector uses HNSW indexing to make vector retrieval more efficient. PolicySeekerAI currently uses PostgreSQL with pgvector and an HNSW index.

**2. Exploring Hybrid Search**

One thing I learned is that semantic search alone may miss exact terms, identifiers, or specific phrases.

That's why I explored combining semantic search with keyword-based retrieval.

In my project:
- Gemini Embedding converts document chunks and user queries into vectors.
- YAKE extracts important keywords from document chunks.
- PostgreSQL Full-Text Search handles keyword-based retrieval using `websearch_to_tsquery()` and `ts_rank_cd()`.
- Semantic search uses cosine distance to find contextually relevant chunks.

**3. Reciprocal Rank Fusion (RRF)**

This was one of the concepts I found particularly interesting.

Semantic search and keyword search produce scores on different scales. Simply adding their scores wouldn't necessarily give meaningful results.

RRF solves this by combining the rankings from both retrieval methods.

In PolicySeekerAI, I use RRF with `k = 60` to combine the semantic and keyword search results, remove duplicate chunks, and produce a final ranked list.

**4. Building PolicySeekerAI**

I used these concepts to build a document intelligence platform where users can upload policy documents and ask questions about them.

The current architecture looks like this:

Document Upload → Text Extraction → Recursive Chunking → YAKE Keyword Extraction → Gemini Embeddings → PostgreSQL + pgvector → Hybrid Search → RRF → Context Construction → Gemini Answer Generation.

I also implemented asynchronous document processing using Cloudflare Workers and Queues, so document ingestion and embedding generation don't have to block the upload request.

The project uses Next.js, TypeScript, Neon PostgreSQL, pgvector, Supabase Storage, Cloudflare Workers, Gemini Embeddings and Gemini Flash.

**What I'm learning next:**

There are still many areas I want to explore, especially reranking, MMR, query expansion, RAPTOR, GraphRAG and RAG evaluation using metrics like Recall@K, MRR and nDCG.

I also want to understand how to evaluate retrieval quality instead of judging a RAG system only by whether its generated answers look correct.

Building PolicySeekerAI has helped me connect the theory with an actual implementation. I still have a lot to learn, but I'm enjoying the process of understanding how these systems work internally.

GitHub repository:https://github.com/Adarsh9Shukla/policyseeker
Live Link:https://policyseeker.adarshshukla.cc.cd
blog :https://adarshshukla.hashnode.dev/hybrid-rag-explained
#RAG #RetrievalAugmentedGeneration #GenerativeAI #LLM #VectorDatabase #HybridSearch #MachineLearning #AIEngineering #BuildInPublic