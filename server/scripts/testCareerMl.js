import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { jsPDF } from '../../client/node_modules/jspdf/dist/jspdf.node.min.js';
import sql from '../configs/db.js';
import {
    predictCareerRole,
    getCareerPredictions,
    getCareerModelMetricsEndpoint,
    analyzeResumeDetailed
} from '../controllers/careerController.js';

function createPdfBuffer(lines) {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.text(lines, 40, 60);
    return Buffer.from(doc.output('arraybuffer'));
}

function createDocxBuffer(paragraphs) {
    const bodyXml = paragraphs
        .map((p) => `<w:p><w:r><w:t>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</w:t></w:r></w:p>`)
        .join('');
    const entries = [
        {
            name: '[Content_Types].xml',
            data: Buffer.from(
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
                '<Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>' +
                '<Default Extension="xml" ContentType="application/xml"/>' +
                '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
                '</Types>', 'utf8'
            )
        },
        {
            name: '_rels/.rels',
            data: Buffer.from(
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
                '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
                '</Relationships>', 'utf8'
            )
        },
        {
            name: 'word/document.xml',
            data: Buffer.from(
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
                `<w:body>${bodyXml}</w:body></w:document>`, 'utf8'
            )
        }
    ];
    const crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        crcTable[n] = c >>> 0;
    }
    const crc32 = (buf) => {
        let crc = 0xffffffff;
        for (let i = 0; i < buf.length; i++) crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
        return (crc ^ 0xffffffff) >>> 0;
    };
    const localParts = [], centralParts = [];
    let offset = 0;
    for (const entry of entries) {
        const nameBuf = Buffer.from(entry.name, 'utf8');
        const crc = crc32(entry.data);
        const compressed = zlib.deflateRawSync(entry.data);
        const lh = Buffer.alloc(30);
        lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8);
        lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(compressed.length, 18);
        lh.writeUInt32LE(entry.data.length, 22); lh.writeUInt16LE(nameBuf.length, 26);
        localParts.push(lh, nameBuf, compressed);
        const ch = Buffer.alloc(46);
        ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6);
        ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(compressed.length, 20);
        ch.writeUInt32LE(entry.data.length, 24); ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt32LE(offset, 42);
        centralParts.push(ch, nameBuf);
        offset += lh.length + nameBuf.length + compressed.length;
    }
    const centralDir = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10); eocd.writeUInt32LE(centralDir.length, 12); eocd.writeUInt32LE(offset, 16);
    return Buffer.concat([...localParts, centralDir, eocd]);
}

const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
});

async function runTests() {
    console.log("==================================================");
    console.log("   VISIONARY.AI PHASE 3 ML CAREER SUITE TEST      ");
    console.log("==================================================\n");

    const testUser = `ml_test_user_${Date.now()}`;
    const tmpFiles = [];

    try {
        await sql`
            INSERT INTO user_credits (user_id, credits_balance, total_purchased)
            VALUES (${testUser}, 20, 500)
            ON CONFLICT (user_id) DO NOTHING;
        `;

        // 1. Model metrics endpoint
        const metricsRes = makeRes();
        await getCareerModelMetricsEndpoint({}, metricsRes);
        assert.equal(metricsRes.body.success, true, `Metrics failed: ${metricsRes.body.message}`);
        assert.ok(metricsRes.body.metrics.testMetrics.accuracy > 0.8);
        console.log(`✅ [1/5] FastAPI ML model metrics verified (test accuracy=${metricsRes.body.metrics.testMetrics.accuracy})`);

        // 2. PDF resume upload -> ML prediction + Gemini roadmap + DB save + credit deduction
        const pdfPath = path.join(os.tmpdir(), `java_resume_${Date.now()}.pdf`);
        tmpFiles.push(pdfPath);
        fs.writeFileSync(
            pdfPath,
            createPdfBuffer([
                'Software Engineer - Backend Systems',
                'Skills: Java 17, Spring Boot, REST API, PostgreSQL, Hibernate, Maven, JUnit, Git.',
                'Experience: Built multi-tenant Java microservices and OAuth2 Spring Security endpoints.',
                'Optimized PostgreSQL queries and wrote automated JUnit 5 integration tests.'
            ])
        );

        const pdfPredRes = makeRes();
        await predictCareerRole(
            {
                auth: () => ({ userId: testUser }),
                body: { includeRoadmap: true },
                file: { originalname: 'Java_Resume.pdf', path: pdfPath, size: fs.statSync(pdfPath).size }
            },
            pdfPredRes
        );

        assert.equal(pdfPredRes.body.success, true, `PDF predict failed: ${pdfPredRes.body.message}`);
        assert.equal(pdfPredRes.body.prediction.predictedRole, 'Java Backend Developer');
        assert.equal(pdfPredRes.body.prediction.topPredictions.length, 3);
        assert.ok(pdfPredRes.body.prediction.matchedSkills.includes('Spring Boot'));
        assert.ok(pdfPredRes.body.roadmap?.phases?.length >= 2, 'Gemini personalized roadmap should contain phases');
        assert.equal(pdfPredRes.body.credits, 18);
        console.log(`✅ [2/5] PDF upload -> ML prediction (${pdfPredRes.body.prediction.predictedRole}, ${pdfPredRes.body.prediction.topPredictions[0].confidencePct}%) + Gemini roadmap + credit deduction verified`);

        // 3. DOCX resume upload -> ML prediction (Data Analyst)
        const docxPath = path.join(os.tmpdir(), `analyst_resume_${Date.now()}.docx`);
        tmpFiles.push(docxPath);
        fs.writeFileSync(
            docxPath,
            createDocxBuffer([
                'Business Intelligence & Data Analytics Specialist',
                'Technical Skills: SQL, Microsoft Excel, Python, Pandas, Tableau, Power BI, Statistics, A/B Testing.',
                'Built KPI executive dashboards in Power BI and Tableau and cleaned 5M+ row datasets in Pandas.'
            ])
        );

        const docxPredRes = makeRes();
        await predictCareerRole(
            {
                auth: () => ({ userId: testUser }),
                body: { includeRoadmap: false },
                file: { originalname: 'Analyst_Resume.docx', path: docxPath, size: fs.statSync(docxPath).size }
            },
            docxPredRes
        );

        assert.equal(docxPredRes.body.success, true, `DOCX predict failed: ${docxPredRes.body.message}`);
        assert.equal(docxPredRes.body.prediction.predictedRole, 'Data Analyst');
        assert.equal(docxPredRes.body.credits, 16);
        console.log(`✅ [3/5] DOCX upload -> ML prediction (${docxPredRes.body.prediction.predictedRole}, ${docxPredRes.body.prediction.topPredictions[0].confidencePct}%) verified`);

        // 4. Low-confidence / unknown input + prediction history retrieval
        const lowRes = makeRes();
        await predictCareerRole(
            {
                auth: () => ({ userId: testUser }),
                body: { resumeText: 'zxqwert asdfg banana pineapple unknown random words', includeRoadmap: false }
            },
            lowRes
        );
        assert.equal(lowRes.body.success, true);
        assert.equal(lowRes.body.prediction.isLowConfidence, true);
        assert.equal(lowRes.body.prediction.confidenceStatus, 'insufficient_signal');

        const histRes = makeRes();
        await getCareerPredictions({ auth: () => ({ userId: testUser }) }, histRes);
        assert.equal(histRes.body.success, true);
        assert.equal(histRes.body.predictions.length, 3);
        console.log(`✅ [4/5] Low-confidence handling & PostgreSQL prediction history (${histRes.body.predictions.length} records) verified`);

        // 5. Upgraded Resume Analyzer (analyzeResumeDetailed) with ML enrichment
        const atsPdfPath = path.join(os.tmpdir(), `ats_resume_${Date.now()}.pdf`);
        tmpFiles.push(atsPdfPath);
        fs.writeFileSync(
            atsPdfPath,
            createPdfBuffer([
                'QA Automation Engineer',
                'Skills: Selenium WebDriver, Playwright, Postman, API Testing, JIRA, Test Cases, SQL, Git.',
                'Automated 250+ regression test cases and validated REST API endpoints.'
            ])
        );
        const atsRes = makeRes();
        await analyzeResumeDetailed(
            {
                auth: () => ({ userId: testUser }),
                body: { targetRole: 'Software Tester' },
                file: { originalname: 'QA_Resume.pdf', path: atsPdfPath, size: fs.statSync(atsPdfPath).size }
            },
            atsRes
        );
        assert.equal(atsRes.body.success, true, `ATS analyze failed: ${atsRes.body.message}`);
        assert.ok(typeof atsRes.body.analysis.atsScore === 'number');
        assert.equal(atsRes.body.mlPrediction?.predictedRole, 'Software Tester');
        console.log(`✅ [5/5] Upgraded Resume Analyzer ATS (${atsRes.body.analysis.atsScore}/100) + ML prediction (${atsRes.body.mlPrediction.predictedRole}) verified`);

        console.log("\nALL_ML_CAREER_TESTS_PASSED");
    } finally {
        for (const p of tmpFiles) {
            if (fs.existsSync(p)) fs.unlinkSync(p);
        }
        await sql`DELETE FROM career_predictions WHERE user_id = ${testUser}`.catch(() => {});
        await sql`DELETE FROM career_tracker WHERE user_id = ${testUser}`.catch(() => {});
        await sql`DELETE FROM usage_events WHERE user_id = ${testUser}`.catch(() => {});
        await sql`DELETE FROM user_credits WHERE user_id = ${testUser}`.catch(() => {});
    }
}

runTests()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error("❌ ML Career test failed:", err);
        process.exit(1);
    });
