import sql from "../configs/db.js";
import { callGeminiAI } from "./aiController.js";
import { deductUserCredits } from "../middlewares/auth.js";
import {
    indexDocumentChunks,
    retrieveRelevantChunksVector
} from "../services/ragService.js";

// 1. Semantic RAG Document Chat
export const chatWithDocument = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { fileId, question, conversationId } = req.body;

        if (!fileId || !question || typeof question !== 'string' || !question.trim()) {
            return res.status(400).json({ success: false, message: "File ID and question are required" });
        }

        const trimmedQuestion = question.trim();
        if (trimmedQuestion.length > 2000) {
            return res.status(400).json({ success: false, message: "Question must be under 2000 characters" });
        }

        // Semantic retrieval via pgvector cosine similarity (strictly scoped by userId + fileId)
        let retrieval;
        try {
            retrieval = await retrieveRelevantChunksVector({
                fileId,
                userId,
                query: trimmedQuestion,
                topK: 5
            });
        } catch (retErr) {
            const status = retErr.statusCode || 400;
            return res.status(status === 404 ? 404 : 200).json({
                success: false,
                message: retErr.message
            });
        }

        const { file, hasRelevantContext, topSimilarity, threshold, embeddingModel, retrievalMethod, chunks } = retrieval;

        let answer = "";
        let sourcesData = [];

        if (!hasRelevantContext || chunks.length === 0) {
            // Abstain responsibly without passing or presenting unrelated document content as evidence
            answer = `I could not find relevant information regarding this question in **"${file.name}"**.\n\n- **Relevance Check:** Top semantic match score (${(topSimilarity * 100).toFixed(1)}%) was below the grounding threshold (${(threshold * 100).toFixed(0)}%).\n- **Next Step:** Try rephrasing your question using concepts covered in this document, or upload a document that addresses this topic.`;
        } else {
            const contextText = chunks
                .map((c, i) => {
                    const locationLabel = c.pageNumber
                        ? `Page ${c.pageNumber}, Chunk ${c.section}`
                        : `Section ${c.section}`;
                    return `[Source Excerpt #${i + 1} | Document: "${c.documentName}" | ${locationLabel} | Cosine Similarity: ${(c.similarity * 100).toFixed(1)}%]:\n${c.text}`;
                })
                .join("\n\n---\n\n");

            const prompt = `System: You are Visionary.ai Document Intelligence Assistant. You answer questions strictly, clearly, and accurately based ONLY on the retrieved document excerpts below.
Rules:
1. Only answer based on the provided excerpts. Do not use external knowledge or extrapolate unverified claims.
2. If the provided excerpts do not contain enough information to answer the question completely, clearly state what is missing and say: "I could not find sufficient information regarding this question in the provided document."
3. Cite exact source excerpts and page numbers when available (e.g., [Excerpt #1, Page 2] or [Excerpt #1]).
4. Never fabricate facts, citations, or page numbers.

Formatting & Readability Instructions:
- Format the response in clean Markdown with clear visual hierarchy.
- Begin with a direct, high-level summary paragraph.
- Use bold lead-in tags for key concepts (e.g., **Key Concept:** Description).
- Use structured bullet points for multi-part details.

Document Name: "${file.name}"

Retrieved Semantic Context:
${contextText}

User Question: ${trimmedQuestion}

Provide a grounded, clearly structured answer:`;

            answer = await callGeminiAI({
                prompt,
                temperature: 0.2,
                maxTokens: 1100,
                allowPublicFallback: false
            });

            sourcesData = chunks.map((c) => ({
                chunkId: c.chunkId,
                fileId: c.fileId,
                documentName: c.documentName,
                section: c.section,
                pageNumber: c.pageNumber,
                sectionLabel: c.sectionLabel,
                similarity: c.similarity,
                snippet: c.text.slice(0, 260) + (c.text.length > 260 ? "..." : "")
            }));
        }

        const ragMetadata = {
            hasRelevantContext,
            topSimilarity,
            threshold,
            chunksRetrieved: sourcesData.length,
            embeddingModel,
            retrievalMethod,
            documentName: file.name
        };

        // Manage Conversation (validate ownership if existing conversationId provided)
        let convId = null;
        if (conversationId) {
            const parsedConvId = parseInt(conversationId, 10);
            if (Number.isInteger(parsedConvId) && parsedConvId > 0) {
                const [existingConv] = await sql`
                    SELECT id FROM doc_conversations
                    WHERE id = ${parsedConvId} AND file_id = ${file.id} AND user_id = ${userId};
                `;
                if (existingConv) convId = existingConv.id;
            }
        }

        if (!convId) {
            const [conv] = await sql`
                INSERT INTO doc_conversations (user_id, file_id, title)
                VALUES (${userId}, ${file.id}, ${trimmedQuestion.slice(0, 60)})
                RETURNING id;
            `;
            convId = conv.id;
        } else {
            await sql`
                UPDATE doc_conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ${convId};
            `;
        }

        // Store messages with rich RAG citations and metadata
        await sql`
            INSERT INTO doc_messages (conversation_id, role, content, sources, rag_metadata)
            VALUES (${convId}, 'user', ${trimmedQuestion}, '[]'::jsonb, '{}'::jsonb);
        `;

        const [assistantMsg] = await sql`
            INSERT INTO doc_messages (conversation_id, role, content, sources, rag_metadata)
            VALUES (${convId}, 'assistant', ${answer}, ${JSON.stringify(sourcesData)}::jsonb, ${JSON.stringify(ragMetadata)}::jsonb)
            RETURNING id;
        `;

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'document_intelligence', 'doc_chat', ${JSON.stringify({
                fileId: file.id,
                questionLength: trimmedQuestion.length,
                ragGrounded: hasRelevantContext,
                topSimilarity,
                chunksRetrieved: sourcesData.length
            })})
        `;

        const remainingCredits = await deductUserCredits(userId, 1);

        res.json({
            success: true,
            conversationId: convId,
            messageId: assistantMsg?.id,
            answer,
            sources: sourcesData,
            ragContext: ragMetadata,
            credits: remainingCredits
        });
    } catch (error) {
        console.error("chatWithDocument error:", error.message);
        res.json({ success: false, message: error.message });
    }
};

// 2. Get Conversation History
export const getDocumentConversation = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { fileId } = req.params;

        const [conv] = await sql`
            SELECT id, title, created_at FROM doc_conversations
            WHERE file_id = ${fileId} AND user_id = ${userId}
            ORDER BY updated_at DESC LIMIT 1;
        `;

        if (!conv) {
            return res.json({ success: true, conversation: null, messages: [] });
        }

        const messages = await sql`
            SELECT * FROM doc_messages WHERE conversation_id = ${conv.id} ORDER BY created_at ASC;
        `;

        res.json({ success: true, conversation: conv, messages });
    } catch (error) {
        console.error("getDocumentConversation error:", error);
        res.json({ success: false, message: error.message });
    }
};

// 3. Document Summarizer
export const summarizeDocument = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { fileIds, length = 'medium', format = 'structured' } = req.body;

        if (!Array.isArray(fileIds) || !fileIds.length) {
            return res.json({ success: false, message: "Please select at least one document" });
        }

        const parsedIds = fileIds.map((id) => parseInt(id, 10)).filter((id) => Number.isInteger(id) && id > 0);
        if (!parsedIds.length) {
            return res.json({ success: false, message: "Invalid document IDs provided" });
        }

        const files = await sql`
            SELECT id, name, extracted_text FROM files WHERE id = ANY(${parsedIds}::int[]) AND user_id = ${userId}
        `;

        if (!files.length) {
            return res.json({ success: false, message: "No authorized documents found" });
        }

        const combinedText = files.map(f => `--- Document: ${f.name} ---\n${f.extracted_text?.slice(0, 8000) || ''}`).join("\n\n");

        const prompt = `System: You are an expert Document Intelligence Analyst.
Task: Generate a ${length} ${format} summary of the following document(s).
Structure:
- Executive Summary (2-3 sentences)
- Core Themes & Findings
- Key Data Points & Deadlines (if any)
- Actionable Takeaways & Next Steps

Documents:
${combinedText}`;

        const summary = await callGeminiAI({
            prompt,
            temperature: 0.4,
            maxTokens: 1200
        });

        // Save to creations
        const [creation] = await sql`
            INSERT INTO creations (user_id, prompt, content, type, title)
            VALUES (${userId}, ${`Summarize documents: ${files.map(f => f.name).join(', ')}`}, ${summary}, 'summary', ${`Summary: ${files[0].name}`})
            RETURNING *;
        `;

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'document_intelligence', 'doc_summarize', ${JSON.stringify({ fileIds: parsedIds, length })})
        `.catch(() => {});

        const remainingCredits = await deductUserCredits(userId, 1);

        res.json({ success: true, summary, creationId: creation.id, credits: remainingCredits });
    } catch (error) {
        console.error("summarizeDocument error:", error);
        res.json({ success: false, message: error.message });
    }
};

// 4. Compare Two Documents
export const compareDocuments = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { fileId1, fileId2 } = req.body;

        if (!fileId1 || !fileId2) {
            return res.json({ success: false, message: "Two document IDs are required for comparison" });
        }
        if (String(fileId1) === String(fileId2)) {
            return res.json({ success: false, message: "Please select two different documents to compare" });
        }

        const [doc1] = await sql`SELECT id, name, extracted_text FROM files WHERE id = ${fileId1} AND user_id = ${userId}`;
        const [doc2] = await sql`SELECT id, name, extracted_text FROM files WHERE id = ${fileId2} AND user_id = ${userId}`;

        if (!doc1 || !doc2) {
            return res.json({ success: false, message: "One or both documents could not be found" });
        }

        const prompt = `System: You are an AI Document Comparison Specialist.
Task: Perform an in-depth comparative analysis between the following two documents.

Document A: "${doc1.name}"
${doc1.extracted_text?.slice(0, 6000) || 'No text extracted'}

---

Document B: "${doc2.name}"
${doc2.extracted_text?.slice(0, 6000) || 'No text extracted'}

Please structure the comparative analysis into:
1. High-Level Overview & Scope Comparison
2. Key Similarities & Common Points
3. Key Differences, Contradictions, or Discrepancies
4. Comparative Matrix / Takeaway Table
5. Synthesis & Final Recommendation`;

        const comparison = await callGeminiAI({
            prompt,
            temperature: 0.3,
            maxTokens: 1400
        });

        // Save to creations
        const [creation] = await sql`
            INSERT INTO creations (user_id, prompt, content, type, title)
            VALUES (${userId}, ${`Compare "${doc1.name}" and "${doc2.name}"`}, ${comparison}, 'article', ${`Comparison: ${doc1.name} vs ${doc2.name}`})
            RETURNING *;
        `;

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'document_intelligence', 'doc_compare', ${JSON.stringify({ fileId1, fileId2 })})
        `.catch(() => {});

        const remainingCredits = await deductUserCredits(userId, 1);

        res.json({ success: true, comparison, creationId: creation.id, credits: remainingCredits });
    } catch (error) {
        console.error("compareDocuments error:", error);
        res.json({ success: false, message: error.message });
    }
};

// 5. Extract Insights (Key Points, Dates, Action Items, FAQ)
export const extractInsights = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { fileId, insightType = 'keypoints' } = req.body;

        if (!fileId) {
            return res.json({ success: false, message: "Document ID is required" });
        }

        const [file] = await sql`SELECT id, name, extracted_text FROM files WHERE id = ${fileId} AND user_id = ${userId}`;
        if (!file) {
            return res.json({ success: false, message: "Document not found" });
        }

        const prompts = {
            keypoints: `Extract the top 10 most critical key points and takeaways from "${file.name}". Format with bullet points and bold concepts:\n\n${file.extracted_text?.slice(0, 8000)}`,
            dates_deadlines: `Extract all dates, milestones, timeframes, and deadlines mentioned in "${file.name}". Group chronologically:\n\n${file.extracted_text?.slice(0, 8000)}`,
            action_items: `Extract all actionable tasks, checklist items, and responsibilities outlined in "${file.name}". Organize by priority:\n\n${file.extracted_text?.slice(0, 8000)}`,
            faq: `Generate an extensive 8-question FAQ with clear, accurate answers directly derived from "${file.name}":\n\n${file.extracted_text?.slice(0, 8000)}`
        };

        const resolvedType = prompts[insightType] ? insightType : 'keypoints';
        const targetPrompt = prompts[resolvedType];
        const result = await callGeminiAI({
            prompt: targetPrompt,
            temperature: 0.3,
            maxTokens: 1000
        });

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'document_intelligence', 'doc_insights', ${JSON.stringify({ fileId, insightType: resolvedType })})
        `.catch(() => {});

        const remainingCredits = await deductUserCredits(userId, 1);

        res.json({ success: true, result, insightType: resolvedType, credits: remainingCredits });
    } catch (error) {
        console.error("extractInsights error:", error);
        res.json({ success: false, message: error.message });
    }
};

// 6. Clear Document Conversation
export const clearDocumentConversation = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { fileId } = req.params;

        const [conv] = await sql`
            SELECT id FROM doc_conversations WHERE file_id = ${fileId} AND user_id = ${userId}
        `;
        if (conv) {
            await sql`DELETE FROM doc_messages WHERE conversation_id = ${conv.id}`;
            await sql`DELETE FROM doc_conversations WHERE id = ${conv.id}`;
        }
        res.json({ success: true, message: "Conversation history cleared successfully" });
    } catch (error) {
        console.error("clearDocumentConversation error:", error);
        res.json({ success: false, message: error.message });
    }
};

// 7. Load Sample Document for immediate demonstration
export const loadSampleDocument = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { type = 'whitepaper' } = req.body;

        const sampleWhitepaper = `Visionary.ai: Enterprise Multi-Modal AI Productivity & Workflow Automation Platform
Executive Architecture Specification v2.4 (October 2026)

1. Executive Summary
Visionary.ai is a unified full-stack artificial intelligence SaaS platform architected to streamline research, document intelligence, professional software engineering, creative assets synthesis, and career advancement. Unlike single-purpose AI wrappers, Visionary.ai integrates all intelligence modules via a centralized Knowledge Library, relational workspace contexts, and a deterministic Workflow Automation engine.

2. System Architecture & Core Stack
The platform operates on a robust micro-service architecture:
- Frontend Client: React 19, Vite 7, Tailwind CSS v4, Lucide React icon system.
- Backend API Gateway: Node.js, Express.js 5, Clerk server-side cryptographic token verification.
- Relational Persistence: Neon Serverless PostgreSQL with indexed foreign-key constraints.
- Multi-Model AI Engine: Google Gemini 2.5 Flash with fallback mechanisms to Gemini 2.5 Pro and Gemini 2.0 Flash.
- Asset Storage: Cloudinary Content Delivery Network for media files and knowledge documents.

3. Module Specifications & Operational Capabilities
- Document Intelligence: Provides retrieval-grounded Question Answering (RAG) over ingested PDF, DOCX, and TXT files, chunking data into semantic sections with exact citations.
- Research & Writing: Generates multi-tone reports, academic theses, project proposals, and technical documentation with export capabilities to Markdown and DOCX.
- Developer Assistant: Offers multi-language code generation, static vulnerability scanning, algorithm complexity auditing, and automated Jest/PyTest test generation.
- Career Assistant: Evaluates resumes against target role descriptions, computes ATS alignment heuristics, generates 4-week prioritized skill roadmaps, and provides interview coaching.
- Creative Studio: Directs image synthesis, Cloudinary AI-assisted background removal, and asset versioning.
- Workflow Automation: Coordinates multi-step pipelines (e.g., Document to Executive Report, Resume to 30-Day Learning Plan, Code Review to Test Suite).

4. Security & Compliance Safeguards
All database operations utilize parameterized SQL queries to prevent injection attacks. External API requests are rate-limited, and server-side authorization middleware guarantees multi-tenant data isolation. Administrative capabilities are gated by Clerk role assertions.

5. Critical Milestones, Deadlines & Release Schedule
- Milestone 1 (Q1 2026 - March 15): Core Document Intelligence and Developer Assistant release.
- Milestone 2 (Q2 2026 - June 30): Workflow Automation Engine v1.0 and Multi-tenant Project Collaboration.
- Milestone 3 (Q3 2026 - September 20): Enterprise Vector Indexing (pgvector) and Autonomous Workflow Triggers.
- Final Review (October 31, 2026): SOC2 Type II compliance audit and global enterprise rollout.

6. Action Items & Immediate Next Steps
- Action Item 1: Complete automated end-to-end integration test suite for all 8 modules.
- Action Item 2: Finalize Cloudinary background removal transformations for transparent PNG exports.
- Action Item 3: Deploy Neon PostgreSQL database backup and read-replica redundancy in us-east region.`;

        const sampleCompetitor = `Visionary.ai Competitor Benchmark & Strategic Differentiation Analysis
Market Intelligence & Competitor Assessment (October 2026)

1. Executive Overview & Scope
This report contrasts Visionary.ai against legacy single-purpose AI tools (ChatGPT Plus, Jasper AI, Copy.ai, and GitHub Copilot).

2. Core Differences & Advantages
- Unified Workspace vs Disjointed Subscriptions: Users save $120+/month by consolidating writing, coding, document analysis, and image generation into a single platform.
- Grounded Knowledge Library: Visionary.ai grounds all outputs in the user's specific uploaded files and workspace projects, eliminating hallucinations.
- Multi-Step Automation: Pre-configured pipelines (Document to Report, Code to Tests) chain distinct AI tasks autonomously.

3. Risks & Competitive Headwinds
- Incumbent pricing pressure from bundled office suites.
- Need for continuous model updates as Google Gemini models evolve.

4. Strategic Recommendations
- Prioritize developer test generation and career roadmap customization.
- Accelerate enterprise team sharing in upcoming releases.`;

        const isWhitepaper = type === 'whitepaper';
        const docName = isWhitepaper ? "Visionary_AI_Whitepaper_2026.txt" : "Visionary_AI_Competitor_Analysis.txt";
        const docText = isWhitepaper ? sampleWhitepaper : sampleCompetitor;

        const [insertedFile] = await sql`
            INSERT INTO files (user_id, name, file_url, file_type, size_bytes, extracted_text)
            VALUES (${userId}, ${docName}, '', 'txt', ${Buffer.byteLength(docText, 'utf8')}, ${docText})
            RETURNING *;
        `;

        try {
            await indexDocumentChunks({
                fileId: insertedFile.id,
                userId,
                text: docText,
                pages: [],
                pageCount: null
            });
        } catch (ragErr) {
            console.warn("Sample document RAG indexing warning:", ragErr.message);
        }

        const [file] = await sql`SELECT * FROM files WHERE id = ${insertedFile.id} AND user_id = ${userId}`;

        res.json({
            success: true,
            file,
            message: `Sample document "${docName}" loaded and indexed successfully!`
        });
    } catch (error) {
        console.error("loadSampleDocument error:", error);
        res.json({ success: false, message: error.message });
    }
};

