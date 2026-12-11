import fs from "fs";
import axios from "axios";
import pdf from "pdf-parse/lib/pdf-parse.js";
import mammoth from "mammoth";
import sql from "../configs/db.js";

export const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;
export const DEFAULT_SIMILARITY_THRESHOLD = Number(process.env.RAG_SIMILARITY_THRESHOLD) || 0.56;

const sanitizeProviderError = (err) => {
    const raw =
        err?.response?.data?.error?.message ||
        (typeof err?.response?.data === "string" ? err.response.data : null) ||
        err?.message ||
        "Embedding provider error";

    return String(raw)
        .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]")
        .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
        .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]")
        .slice(0, 300);
};

export const normalizeVector = (values) => {
    if (!Array.isArray(values) || values.length === 0) {
        throw new Error("Embedding vector cannot be empty");
    }
    let normSq = 0;
    for (let i = 0; i < values.length; i++) {
        normSq += values[i] * values[i];
    }
    const norm = Math.sqrt(normSq);
    if (norm === 0) {
        throw new Error("Zero-magnitude embedding vector encountered");
    }
    return values.map((v) => v / norm);
};

export const cosineSimilarity = (vecA, vecB) => {
    if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length || vecA.length === 0) {
        return 0;
    }
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dot += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
};

export const toVectorLiteral = (vec) => {
    return `[${vec.map((n) => Number(n).toFixed(7)).join(",")}]`;
};

/**
 * Extract structured text (and per-page text for PDFs) from uploaded PDF, DOCX, or text files.
 */
export const extractDocumentContent = async (filePath, ext) => {
    const normalizedExt = (ext || "").toLowerCase().replace(/^\./, "");

    if (normalizedExt === "pdf") {
        const dataBuffer = fs.readFileSync(filePath);
        const pages = [];
        const pdfData = await pdf(dataBuffer, {
            pagerender: async (pageData) => {
                const textContent = await pageData.getTextContent();
                let lastY;
                let pageText = "";
                for (const item of textContent.items) {
                    if (lastY === item.transform[5] || lastY === undefined) {
                        pageText += item.str;
                    } else {
                        pageText += "\n" + item.str;
                    }
                    lastY = item.transform[5];
                }
                const cleaned = pageText.replace(/[ \t]+\n/g, "\n").trim();
                pages.push({
                    pageNumber: pages.length + 1,
                    text: cleaned
                });
                return cleaned;
            }
        });

        const nonEmptyPages = pages.filter((p) => p.text && p.text.length > 0);
        const combinedText = nonEmptyPages.length > 0
            ? nonEmptyPages.map((p) => p.text).join("\n\n")
            : (pdfData.text || "").trim();

        return {
            text: combinedText,
            pages: nonEmptyPages,
            pageCount: pdfData.numpages || pages.length || null
        };
    }

    if (normalizedExt === "docx") {
        const result = await mammoth.extractRawText({ path: filePath });
        const text = (result?.value || "").replace(/\r\n/g, "\n").trim();
        return {
            text,
            pages: [],
            pageCount: null
        };
    }

    if (["txt", "md", "json", "csv"].includes(normalizedExt)) {
        const text = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n").trim();
        return {
            text,
            pages: [],
            pageCount: null
        };
    }

    throw new Error(`Unsupported document format: .${normalizedExt}`);
};

const splitLongParagraph = (paragraph, chunkSize, overlap) => {
    if (paragraph.length <= chunkSize) return [paragraph];
    const sentences = paragraph.split(/(?<=[.!?])\s+/);
    const parts = [];
    let current = "";

    for (const sentence of sentences) {
        if (sentence.length > chunkSize) {
            if (current.trim()) {
                parts.push(current.trim());
                current = "";
            }
            let start = 0;
            while (start < sentence.length) {
                const slice = sentence.slice(start, start + chunkSize).trim();
                if (slice) parts.push(slice);
                start += Math.max(1, chunkSize - overlap);
            }
            continue;
        }

        const candidate = current ? `${current} ${sentence}` : sentence;
        if (candidate.length > chunkSize && current.length > 0) {
            parts.push(current.trim());
            const tail = overlap > 0 ? current.slice(-overlap).trim() : "";
            current = tail ? `${tail} ${sentence}` : sentence;
        } else {
            current = candidate;
        }
    }

    if (current.trim()) {
        parts.push(current.trim());
    }
    return parts;
};

const chunkPlainText = (rawText, chunkSize = 1000, overlap = 160) => {
    if (!rawText || !rawText.trim()) return [];
    const paragraphs = rawText
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);

    const expandedUnits = [];
    for (const para of paragraphs) {
        expandedUnits.push(...splitLongParagraph(para, chunkSize, overlap));
    }

    const chunks = [];
    let current = "";

    for (const unit of expandedUnits) {
        const candidate = current ? `${current}\n\n${unit}` : unit;
        if (candidate.length > chunkSize && current.length > 0) {
            chunks.push(current.trim());
            const overlapTail = overlap > 0 ? current.slice(-overlap).trim() : "";
            current = overlapTail && overlapTail.length + unit.length + 2 <= chunkSize
                ? `${overlapTail}\n\n${unit}`
                : unit;
        } else {
            current = candidate;
        }
    }

    if (current.trim()) {
        chunks.push(current.trim());
    }

    return chunks;
};

/**
 * Split document into meaningful overlapping chunks while preserving PDF page references.
 */
export const chunkDocumentWithMetadata = ({
    text = "",
    pages = [],
    chunkSize = 1000,
    overlap = 160
}) => {
    const output = [];
    let chunkIndex = 0;

    if (Array.isArray(pages) && pages.length > 0) {
        for (const page of pages) {
            const pageChunks = chunkPlainText(page.text, chunkSize, overlap);
            for (const content of pageChunks) {
                if (content.length < 15 && pages.length > 1) continue;
                chunkIndex += 1;
                output.push({
                    chunkIndex,
                    pageNumber: page.pageNumber,
                    sectionLabel: `Page ${page.pageNumber} • Chunk ${chunkIndex}`,
                    content,
                    tokenEstimate: Math.max(1, Math.ceil(content.length / 4))
                });
            }
        }
    }

    if (output.length === 0 && text && text.trim()) {
        const plainChunks = chunkPlainText(text, chunkSize, overlap);
        for (const content of plainChunks) {
            if (content.length < 15 && plainChunks.length > 1) continue;
            chunkIndex += 1;
            output.push({
                chunkIndex,
                pageNumber: null,
                sectionLabel: `Section ${chunkIndex}`,
                content,
                tokenEstimate: Math.max(1, Math.ceil(content.length / 4))
            });
        }
    }

    return output;
};

/**
 * Generate genuine semantic embeddings using Google Gemini Embedding API (`gemini-embedding-001`).
 */
export const generateEmbeddings = async (texts, taskType = "RETRIEVAL_DOCUMENT") => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is required to generate semantic embeddings.");
    }

    const cleanedTexts = (texts || []).map((t) => String(t || "").trim()).filter(Boolean);
    if (cleanedTexts.length === 0) return [];

    const allVectors = [];
    const batchSize = 50;

    for (let i = 0; i < cleanedTexts.length; i += batchSize) {
        const batch = cleanedTexts.slice(i, i + batchSize);
        try {
            if (batch.length === 1) {
                const { data } = await axios.post(
                    `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:embedContent`,
                    {
                        model: `models/${EMBEDDING_MODEL}`,
                        content: { parts: [{ text: batch[0].slice(0, 8000) }] },
                        taskType,
                        outputDimensionality: EMBEDDING_DIMENSIONS
                    },
                    {
                        headers: {
                            "Content-Type": "application/json",
                            "x-goog-api-key": apiKey
                        },
                        timeout: 25000
                    }
                );
                const values = data?.embedding?.values;
                if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSIONS) {
                    throw new Error("Unexpected embedding dimension from Gemini Embedding API.");
                }
                allVectors.push(normalizeVector(values));
            } else {
                const { data } = await axios.post(
                    `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:batchEmbedContents`,
                    {
                        requests: batch.map((text) => ({
                            model: `models/${EMBEDDING_MODEL}`,
                            content: { parts: [{ text: text.slice(0, 8000) }] },
                            taskType,
                            outputDimensionality: EMBEDDING_DIMENSIONS
                        }))
                    },
                    {
                        headers: {
                            "Content-Type": "application/json",
                            "x-goog-api-key": apiKey
                        },
                        timeout: 30000
                    }
                );

                const embeddings = data?.embeddings || [];
                if (embeddings.length !== batch.length) {
                    throw new Error("Batch embedding count mismatch from Gemini Embedding API.");
                }

                for (const item of embeddings) {
                    if (!Array.isArray(item?.values) || item.values.length !== EMBEDDING_DIMENSIONS) {
                        throw new Error("Unexpected batch embedding dimension from Gemini Embedding API.");
                    }
                    allVectors.push(normalizeVector(item.values));
                }
            }
        } catch (err) {
            throw new Error(`Embedding generation failed: ${sanitizeProviderError(err)}`);
        }
    }

    return allVectors;
};

export const generateQueryEmbedding = async (query) => {
    const [vec] = await generateEmbeddings([query], "RETRIEVAL_QUERY");
    if (!vec) {
        throw new Error("Failed to generate query embedding.");
    }
    return vec;
};

/**
 * Chunk, embed, and persist document vectors into Neon pgvector `document_chunks` table.
 */
export const indexDocumentChunks = async ({ fileId, userId, text, pages = [], pageCount = null }) => {
    if (!fileId || !userId) {
        throw new Error("fileId and userId are required for document indexing.");
    }

    const chunks = chunkDocumentWithMetadata({ text, pages });
    if (chunks.length === 0) {
        await sql`
            UPDATE files
            SET chunk_count = 0,
                page_count = ${pageCount},
                embedding_model = NULL,
                indexed_at = NULL
            WHERE id = ${fileId} AND user_id = ${userId};
        `;
        return { chunkCount: 0, pageCount, embeddingModel: null };
    }

    const vectors = await generateEmbeddings(
        chunks.map((c) => c.content),
        "RETRIEVAL_DOCUMENT"
    );

    // Replace existing chunks for idempotent re-indexing
    await sql`
        DELETE FROM document_chunks
        WHERE file_id = ${fileId} AND user_id = ${userId};
    `;

    for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        const vecLiteral = toVectorLiteral(vectors[i]);
        await sql`
            INSERT INTO document_chunks (
                file_id,
                user_id,
                chunk_index,
                page_number,
                section_label,
                content,
                token_estimate,
                embedding,
                metadata
            ) VALUES (
                ${fileId},
                ${userId},
                ${chunk.chunkIndex},
                ${chunk.pageNumber},
                ${chunk.sectionLabel},
                ${chunk.content},
                ${chunk.tokenEstimate},
                ${vecLiteral}::vector,
                ${JSON.stringify({ embeddingModel: EMBEDDING_MODEL })}::jsonb
            );
        `;
    }

    await sql`
        UPDATE files
        SET chunk_count = ${chunks.length},
            page_count = COALESCE(${pageCount}, page_count),
            embedding_model = ${EMBEDDING_MODEL},
            indexed_at = NOW()
        WHERE id = ${fileId} AND user_id = ${userId};
    `;

    return {
        chunkCount: chunks.length,
        pageCount,
        embeddingModel: EMBEDDING_MODEL
    };
};

/**
 * Retrieve the most semantically relevant chunks for a user's question using pgvector cosine similarity.
 * Strictly enforces user ownership (`user_id = ${userId}`) and a relevance similarity threshold.
 */
export const retrieveRelevantChunksVector = async ({
    fileId,
    userId,
    query,
    topK = 5,
    similarityThreshold = DEFAULT_SIMILARITY_THRESHOLD
}) => {
    const parsedFileId = parseInt(fileId, 10);
    if (!Number.isInteger(parsedFileId) || parsedFileId <= 0) {
        throw new Error("Invalid document ID.");
    }

    const [file] = await sql`
        SELECT id, name, file_type, extracted_text, page_count, chunk_count, embedding_model
        FROM files
        WHERE id = ${parsedFileId} AND user_id = ${userId};
    `;

    if (!file) {
        const notFound = new Error("Document not found or unauthorized");
        notFound.statusCode = 404;
        throw notFound;
    }

    if (!file.extracted_text || !file.extracted_text.trim()) {
        const emptyErr = new Error("No readable text found in this document. Please ensure the file contains extractable text.");
        emptyErr.statusCode = 400;
        throw emptyErr;
    }

    // Backfill embeddings automatically if this is a legacy document uploaded before Phase 2
    const [existingCountRow] = await sql`
        SELECT COUNT(*)::int AS count
        FROM document_chunks
        WHERE file_id = ${parsedFileId} AND user_id = ${userId};
    `;

    if (!existingCountRow || existingCountRow.count === 0) {
        await indexDocumentChunks({
            fileId: parsedFileId,
            userId,
            text: file.extracted_text,
            pages: [],
            pageCount: file.page_count || null
        });
    }

    const queryVector = await generateQueryEmbedding(query);
    const queryVecLiteral = toVectorLiteral(queryVector);
    const candidateLimit = Math.max(topK * 2, 8);

    const candidates = await sql`
        SELECT
            dc.id,
            dc.file_id,
            dc.chunk_index,
            dc.page_number,
            dc.section_label,
            dc.content,
            (1 - (dc.embedding <=> ${queryVecLiteral}::vector))::float AS similarity
        FROM document_chunks dc
        WHERE dc.file_id = ${parsedFileId}
          AND dc.user_id = ${userId}
        ORDER BY dc.embedding <=> ${queryVecLiteral}::vector ASC
        LIMIT ${candidateLimit};
    `;

    if (!candidates.length) {
        return {
            file,
            hasRelevantContext: false,
            topSimilarity: 0,
            threshold: similarityThreshold,
            embeddingModel: EMBEDDING_MODEL,
            retrievalMethod: "pgvector-cosine",
            chunks: []
        };
    }

    const topSimilarity = Number(candidates[0].similarity) || 0;

    if (topSimilarity < similarityThreshold) {
        return {
            file,
            hasRelevantContext: false,
            topSimilarity: Number(topSimilarity.toFixed(4)),
            threshold: similarityThreshold,
            embeddingModel: EMBEDDING_MODEL,
            retrievalMethod: "pgvector-cosine",
            chunks: []
        };
    }

    const relativeCutoff = Math.max(similarityThreshold, topSimilarity - 0.16);
    const relevant = candidates
        .filter((row) => Number(row.similarity) >= relativeCutoff)
        .slice(0, topK)
        .map((row) => ({
            chunkId: row.id,
            fileId: row.file_id,
            documentName: file.name,
            section: row.chunk_index,
            pageNumber: row.page_number,
            sectionLabel: row.section_label,
            similarity: Number(Number(row.similarity).toFixed(4)),
            text: row.content
        }));

    return {
        file,
        hasRelevantContext: relevant.length > 0,
        topSimilarity: Number(topSimilarity.toFixed(4)),
        threshold: similarityThreshold,
        embeddingModel: EMBEDDING_MODEL,
        retrievalMethod: "pgvector-cosine",
        chunks: relevant
    };
};
