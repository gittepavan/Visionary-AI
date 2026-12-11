import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import sql from '../configs/db.js';
import {
    extractDocumentContent,
    indexDocumentChunks,
    retrieveRelevantChunksVector,
    cosineSimilarity,
    DEFAULT_SIMILARITY_THRESHOLD
} from '../services/ragService.js';
import { chatWithDocument } from '../controllers/docController.js';
import { uploadKnowledgeFile, deleteFile } from '../controllers/workspaceController.js';

// Build a minimal valid .docx archive (ZIP store mode) in memory for real mammoth testing
function createMinimalDocxBuffer(paragraphs) {
    const bodyXml = paragraphs
        .map((p) => `<w:p><w:r><w:t>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</w:t></w:r></w:p>`)
        .join('');

    const entries = [
        {
            name: '[Content_Types].xml',
            data: Buffer.from(
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
                '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
                '<Default Extension="xml" ContentType="application/xml"/>' +
                '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
                '</Types>',
                'utf8'
            )
        },
        {
            name: '_rels/.rels',
            data: Buffer.from(
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
                '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
                '</Relationships>',
                'utf8'
            )
        },
        {
            name: 'word/document.xml',
            data: Buffer.from(
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
                `<w:body>${bodyXml}</w:body>` +
                '</w:document>',
                'utf8'
            )
        }
    ];

    const crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        crcTable[n] = c >>> 0;
    }
    const crc32 = (buf) => {
        let crc = 0xffffffff;
        for (let i = 0; i < buf.length; i++) {
            crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
        }
        return (crc ^ 0xffffffff) >>> 0;
    };

    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
        const nameBuf = Buffer.from(entry.name, 'utf8');
        const crc = crc32(entry.data);
        const compressed = zlib.deflateRawSync(entry.data);

        const localHeader = Buffer.alloc(30);
        localHeader.writeUInt32LE(0x04034b50, 0);
        localHeader.writeUInt16LE(20, 4);
        localHeader.writeUInt16LE(0, 6);
        localHeader.writeUInt16LE(8, 8); // deflate
        localHeader.writeUInt16LE(0, 10);
        localHeader.writeUInt16LE(0, 12);
        localHeader.writeUInt32LE(crc, 14);
        localHeader.writeUInt32LE(compressed.length, 18);
        localHeader.writeUInt32LE(entry.data.length, 22);
        localHeader.writeUInt16LE(nameBuf.length, 26);
        localHeader.writeUInt16LE(0, 28);

        localParts.push(localHeader, nameBuf, compressed);

        const centralHeader = Buffer.alloc(46);
        centralHeader.writeUInt32LE(0x02014b50, 0);
        centralHeader.writeUInt16LE(20, 4);
        centralHeader.writeUInt16LE(20, 6);
        centralHeader.writeUInt16LE(0, 8);
        centralHeader.writeUInt16LE(8, 10);
        centralHeader.writeUInt16LE(0, 12);
        centralHeader.writeUInt16LE(0, 14);
        centralHeader.writeUInt32LE(crc, 16);
        centralHeader.writeUInt32LE(compressed.length, 20);
        centralHeader.writeUInt32LE(entry.data.length, 24);
        centralHeader.writeUInt16LE(nameBuf.length, 28);
        centralHeader.writeUInt16LE(0, 30);
        centralHeader.writeUInt16LE(0, 32);
        centralHeader.writeUInt16LE(0, 34);
        centralHeader.writeUInt16LE(0, 36);
        centralHeader.writeUInt32LE(0, 38);
        centralHeader.writeUInt32LE(offset, 42);

        centralParts.push(centralHeader, nameBuf);
        offset += localHeader.length + nameBuf.length + compressed.length;
    }

    const centralDir = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(centralDir.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);

    return Buffer.concat([...localParts, centralDir, eocd]);
}

async function runRagTests() {
    console.log("==================================================");
    console.log("   VISIONARY.AI PHASE 2 RAG & VECTOR SUITE TEST   ");
    console.log("==================================================\n");

    const userA = `rag_test_user_a_${Date.now()}`;
    const userB = `rag_test_user_b_${Date.now()}`;
    let fileIdA = null;
    let uploadedFileId = null;
    let tmpDocxPath = null;
    let tmpPdfCopy = null;

    try {
        // 1. Schema & pgvector verification
        const ext = await sql`SELECT extname FROM pg_extension WHERE extname = 'vector'`;
        assert.equal(ext.length, 1, "pgvector extension must be installed");
        const idx = await sql`SELECT indexname FROM pg_indexes WHERE tablename = 'document_chunks' AND indexname = 'idx_doc_chunks_embedding_hnsw'`;
        assert.equal(idx.length, 1, "HNSW cosine index must exist on document_chunks");
        console.log("✅ [1/8] Neon pgvector extension & HNSW index verified");

        // 2. Cosine math sanity check
        assert.ok(Math.abs(cosineSimilarity([1, 0, 0], [1, 0, 0]) - 1) < 1e-6);
        assert.ok(Math.abs(cosineSimilarity([1, 0, 0], [0, 1, 0])) < 1e-6);
        console.log("✅ [2/8] Cosine similarity math verified");

        // 3. Real PDF page extraction
        const samplePdfPath = path.resolve("../client/Java_Test.pdf");
        const pdfExtracted = await extractDocumentContent(samplePdfPath, "pdf");
        assert.ok(pdfExtracted.text.length > 50, "PDF text must be extracted");
        assert.ok(pdfExtracted.pages.length >= 1, "PDF pages must be extracted");
        assert.equal(pdfExtracted.pages[0].pageNumber, 1);
        console.log(`✅ [3/8] Real PDF per-page extraction verified (${pdfExtracted.pageCount} page(s), ${pdfExtracted.text.length} chars)`);

        // 4. Real DOCX extraction via mammoth
        tmpDocxPath = path.join(os.tmpdir(), `visionary_rag_test_${Date.now()}.docx`);
        fs.writeFileSync(
            tmpDocxPath,
            createMinimalDocxBuffer([
                "Visionary.ai Enterprise RAG Specification",
                "All document embeddings are stored in Neon PostgreSQL using pgvector cosine distance."
            ])
        );
        const docxExtracted = await extractDocumentContent(tmpDocxPath, "docx");
        assert.ok(docxExtracted.text.includes("Neon PostgreSQL using pgvector cosine distance"), "DOCX extraction must preserve body text");
        assert.ok(!docxExtracted.text.includes("<w:t>"), "DOCX extraction must not contain raw XML tags");
        console.log("✅ [4/8] Real DOCX extraction via mammoth verified");

        // 5. Upload-to-index & semantic retrieval with page references
        const page1 = "Section 1: Platform Infrastructure. Visionary.ai uses Neon Serverless PostgreSQL with pgvector HNSW indexing and Clerk cryptographic authentication.";
        const page2 = "Section 2: Compliance & Release Schedule. The SOC2 Type II compliance audit is scheduled for October 31, 2026. Multi-tenant RBAC enforces strict user isolation.";
        const combined = `${page1}\n\n${page2}`;

        const [fileRow] = await sql`
            INSERT INTO files (user_id, name, file_url, file_type, size_bytes, extracted_text, page_count)
            VALUES (${userA}, 'Enterprise_RAG_Spec.pdf', '', 'pdf', ${Buffer.byteLength(combined)}, ${combined}, 2)
            RETURNING *;
        `;
        fileIdA = fileRow.id;

        await sql`
            INSERT INTO user_credits (user_id, credits_balance, total_purchased)
            VALUES (${userA}, 10, 0), (${userB}, 10, 0)
            ON CONFLICT (user_id) DO NOTHING;
        `;

        const indexed = await indexDocumentChunks({
            fileId: fileIdA,
            userId: userA,
            text: combined,
            pages: [
                { pageNumber: 1, text: page1 },
                { pageNumber: 2, text: page2 }
            ],
            pageCount: 2
        });
        assert.equal(indexed.chunkCount, 2);

        const makeMockRes = () => ({
            statusCode: 200,
            body: null,
            status(c) { this.statusCode = c; return this; },
            json(b) { this.body = b; return this; }
        });

        const relevantRes = makeMockRes();
        await chatWithDocument(
            {
                auth: () => ({ userId: userA }),
                body: { fileId: fileIdA, question: "When is the SOC2 Type II compliance audit scheduled?" }
            },
            relevantRes
        );

        assert.equal(relevantRes.body.success, true, `Chat failed: ${relevantRes.body.message}`);
        assert.equal(relevantRes.body.ragContext.hasRelevantContext, true);
        assert.ok(relevantRes.body.ragContext.topSimilarity >= DEFAULT_SIMILARITY_THRESHOLD);
        assert.ok(relevantRes.body.sources.length >= 1);
        assert.equal(relevantRes.body.sources[0].documentName, "Enterprise_RAG_Spec.pdf");
        assert.equal(relevantRes.body.sources[0].pageNumber, 2);
        assert.ok(relevantRes.body.answer.toLowerCase().includes("october 31") || relevantRes.body.answer.toLowerCase().includes("soc2"));
        console.log(`✅ [5/8] Grounded RAG answer & Page 2 citation verified (similarity=${relevantRes.body.ragContext.topSimilarity})`);

        // 6. Low-relevance / unrelated query abstention
        const unrelatedRes = makeMockRes();
        await chatWithDocument(
            {
                auth: () => ({ userId: userA }),
                body: {
                    fileId: fileIdA,
                    question: "How do you bake a chocolate fudge cake at 350 degrees?",
                    conversationId: relevantRes.body.conversationId
                }
            },
            unrelatedRes
        );

        assert.equal(unrelatedRes.body.success, true);
        assert.equal(unrelatedRes.body.ragContext.hasRelevantContext, false);
        assert.equal(unrelatedRes.body.sources.length, 0, "Unrelated chunks must NOT be returned as evidence");
        assert.ok(unrelatedRes.body.answer.toLowerCase().includes("could not find relevant information"));
        console.log(`✅ [6/8] Low-relevance abstention verified (topSimilarity=${unrelatedRes.body.ragContext.topSimilarity} < ${unrelatedRes.body.ragContext.threshold})`);

        // 7. Cross-user ownership isolation
        await assert.rejects(
            () => retrieveRelevantChunksVector({ fileId: fileIdA, userId: userB, query: "SOC2 compliance audit" }),
            /not found or unauthorized/i
        );
        const crossUserRes = makeMockRes();
        await chatWithDocument(
            {
                auth: () => ({ userId: userB }),
                body: { fileId: fileIdA, question: "SOC2 compliance audit" }
            },
            crossUserRes
        );
        assert.equal(crossUserRes.body.success, false);
        assert.equal(crossUserRes.statusCode, 404);
        console.log("✅ [7/8] Multi-tenant document & embedding ownership isolation verified");

        // 8. Complete uploadKnowledgeFile -> chatWithDocument -> deleteFile workflow
        tmpPdfCopy = path.join(os.tmpdir(), `java_test_upload_${Date.now()}.pdf`);
        fs.copyFileSync(samplePdfPath, tmpPdfCopy);
        const uploadRes = makeMockRes();
        await uploadKnowledgeFile(
            {
                auth: () => ({ userId: userA }),
                body: { name: 'Java_Test_Upload.pdf' },
                file: {
                    originalname: 'Java_Test_Upload.pdf',
                    filename: path.basename(tmpPdfCopy),
                    path: tmpPdfCopy,
                    size: fs.statSync(tmpPdfCopy).size
                }
            },
            uploadRes
        );

        assert.equal(uploadRes.body.success, true, `Upload failed: ${uploadRes.body.message}`);
        assert.equal(uploadRes.body.ragIndexed, true, "Uploaded PDF must be vector-indexed");
        assert.ok(uploadRes.body.chunkCount >= 1);
        assert.equal(uploadRes.body.pageCount, 1);
        uploadedFileId = uploadRes.body.file.id;

        const uploadChatRes = makeMockRes();
        await chatWithDocument(
            {
                auth: () => ({ userId: userA }),
                body: { fileId: uploadedFileId, question: "What does this document say about Java Renaissance?" }
            },
            uploadChatRes
        );

        assert.equal(uploadChatRes.body.success, true, `Upload-chat failed: ${uploadChatRes.body.message}`);
        assert.equal(uploadChatRes.body.ragContext.hasRelevantContext, true);
        assert.equal(uploadChatRes.body.sources[0].documentName, 'Java_Test_Upload.pdf');
        assert.equal(uploadChatRes.body.sources[0].pageNumber, 1);

        const delRes = makeMockRes();
        await deleteFile({ auth: () => ({ userId: userA }), params: { id: String(uploadedFileId) } }, delRes);
        assert.equal(delRes.body.success, true);
        uploadedFileId = null;
        console.log("✅ [8/8] Full uploadKnowledgeFile -> pgvector index -> grounded answer -> deleteFile workflow verified");

        console.log("\nALL_RAG_TESTS_PASSED");
    } finally {
        if (tmpDocxPath && fs.existsSync(tmpDocxPath)) {
            fs.unlinkSync(tmpDocxPath);
        }
        if (tmpPdfCopy && fs.existsSync(tmpPdfCopy)) {
            fs.unlinkSync(tmpPdfCopy);
        }
        if (uploadedFileId) {
            await sql`DELETE FROM doc_conversations WHERE file_id = ${uploadedFileId}`.catch(() => {});
            await sql`DELETE FROM document_chunks WHERE file_id = ${uploadedFileId}`.catch(() => {});
            await sql`DELETE FROM files WHERE id = ${uploadedFileId}`.catch(() => {});
        }
        if (fileIdA) {
            await sql`DELETE FROM doc_conversations WHERE file_id = ${fileIdA}`.catch(() => {});
            await sql`DELETE FROM document_chunks WHERE file_id = ${fileIdA}`.catch(() => {});
            await sql`DELETE FROM files WHERE id = ${fileIdA}`.catch(() => {});
        }
        await sql`DELETE FROM usage_events WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
        await sql`DELETE FROM user_credits WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    }
}

runRagTests()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error("❌ RAG test failed:", err);
        process.exit(1);
    });
