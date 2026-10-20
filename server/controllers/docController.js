import sql from "../configs/db.js";
import { callGeminiAI } from "./aiController.js";
import { deductUserCredits } from "../middlewares/auth.js";

// Helper: Chunk text into paragraphs/sections
function chunkDocument(text, chunkSize = 1500) {
    if (!text) return [];
    const paragraphs = text.split(/\n\s*\n/);
    const chunks = [];
    let currentChunk = "";

    for (const p of paragraphs) {
        if ((currentChunk + "\n" + p).length > chunkSize && currentChunk.length > 0) {
            chunks.push(currentChunk.trim());
            currentChunk = p;
        } else {
            currentChunk = currentChunk ? currentChunk + "\n\n" + p : p;
        }
    }
    if (currentChunk.trim()) {
        chunks.push(currentChunk.trim());
    }
    return chunks;
}

// Find top matching chunks based on query terms
function retrieveRelevantChunks(chunks, query, topK = 3) {
    if (!chunks.length) return [];
    const keywords = query.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 2);
    
    const scored = chunks.map((chunk, index) => {
        const lower = chunk.toLowerCase();
        let score = 0;
        for (const kw of keywords) {
            const matches = (lower.match(new RegExp(kw, 'g')) || []).length;
            score += matches;
        }
        return { chunk, score, index };
    });

    scored.sort((a, b) => b.score - a.score);
    const selected = scored.slice(0, topK);
    return selected.map(s => ({
        text: s.chunk,
        sectionIndex: s.index + 1,
        matchScore: s.score
    }));
}

// 1. Document Chat
export const chatWithDocument = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { fileId, question, conversationId } = req.body;

        if (!fileId || !question) {
            return res.json({ success: false, message: "File ID and question are required" });
        }

        const userCredits = req.credits_balance ?? 0;
        if (userCredits < 1) {
            return res.json({
                success: false,
                outOfCredits: true,
                message: `Insufficient credits (${userCredits} available, 1 required). Please top up credits on the Pricing page.`
            });
        }

        const [file] = await sql`
            SELECT id, name, extracted_text FROM files WHERE id = ${fileId} AND user_id = ${userId}
        `;

        if (!file) {
            return res.json({ success: false, message: "Document not found or unauthorized" });
        }

        if (!file.extracted_text || file.extracted_text.trim().length === 0) {
            return res.json({
                success: false,
                message: "No readable text found in this document. Please ensure the file contains extractable text."
            });
        }

        // Chunk & Retrieve
        const chunks = chunkDocument(file.extracted_text);
        const relevant = retrieveRelevantChunks(chunks, question, 4);
        const contextText = relevant.map((r, i) => `[Source Excerpt #${i + 1} - Section ${r.sectionIndex}]:\n${r.text}`).join("\n\n---\n\n");

        const prompt = `System: You are Visionary.ai Document Intelligence Assistant. You answer questions strictly, clearly, and accurately based on the provided document excerpts.
Rules:
1. Only answer based on the provided excerpts.
2. If the answer cannot be found in the excerpts, clearly and politely respond: "I could not find information regarding this question in the provided document."
3. Cite the relevant source excerpts when providing details (e.g., [Excerpt #1]).
4. Never hallucinate facts, citations, or page numbers.

Formatting & Readability Instructions:
- Format the response in clean, beautiful Markdown with clear visual hierarchy.
- Begin with a direct, high-level summary paragraph.
- Use bold lead-in tags for key concepts (e.g., **Key Concept:** Description).
- Use structured bullet points for multi-part definitions, mechanisms, or features so it is effortless to read.
- Keep text well-spaced and readable.

Document Name: "${file.name}"

Relevant Document Excerpts:
${contextText}

User Question: ${question}

Provide a comprehensive, beautifully structured answer:`;

        const answer = await callGeminiAI({
            prompt,
            temperature: 0.3,
            maxTokens: 1000
        });

        // Manage Conversation
        let convId = conversationId;
        if (!convId) {
            const [conv] = await sql`
                INSERT INTO doc_conversations (user_id, file_id, title)
                VALUES (${userId}, ${fileId}, ${question.slice(0, 60)})
                RETURNING id;
            `;
            convId = conv.id;
        }

        // Store messages
        await sql`
            INSERT INTO doc_messages (conversation_id, role, content, sources)
            VALUES (${convId}, 'user', ${question}, '[]'::jsonb);
        `;

        const sourcesData = relevant.map(r => ({
            section: r.sectionIndex,
            snippet: r.text.slice(0, 200) + "..."
        }));

        await sql`
            INSERT INTO doc_messages (conversation_id, role, content, sources)
            VALUES (${convId}, 'assistant', ${answer}, ${JSON.stringify(sourcesData)}::jsonb);
        `;

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'document_intelligence', 'doc_chat', ${JSON.stringify({ fileId, questionLength: question.length })})
        `;

        const remainingCredits = await deductUserCredits(userId, 1);

        res.json({
            success: true,
            conversationId: convId,
            answer,
            sources: sourcesData,
            credits: remainingCredits
        });
    } catch (error) {
        console.error("chatWithDocument error:", error);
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

        if (!fileIds || !fileIds.length) {
            return res.json({ success: false, message: "Please select at least one document" });
        }

        const files = await sql`
            SELECT id, name, extracted_text FROM files WHERE id = ANY(${fileIds}::int[]) AND user_id = ${userId}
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

        res.json({ success: true, summary, creationId: creation.id });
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

        res.json({ success: true, comparison, creationId: creation.id });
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

        const targetPrompt = prompts[insightType] || prompts.keypoints;
        const result = await callGeminiAI({
            prompt: targetPrompt,
            temperature: 0.3,
            maxTokens: 1000
        });

        res.json({ success: true, result, insightType });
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

        const [file] = await sql`
            INSERT INTO files (user_id, name, file_url, file_type, size_bytes, extracted_text)
            VALUES (${userId}, ${docName}, '', 'txt', ${Buffer.byteLength(docText, 'utf8')}, ${docText})
            RETURNING *;
        `;

        res.json({
            success: true,
            file,
            message: `Sample document "${docName}" loaded successfully!`
        });
    } catch (error) {
        console.error("loadSampleDocument error:", error);
        res.json({ success: false, message: error.message });
    }
};

