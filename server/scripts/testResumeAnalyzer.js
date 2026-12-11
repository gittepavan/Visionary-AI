import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { jsPDF } from '../../client/node_modules/jspdf/dist/jspdf.node.min.js';
import sql from '../configs/db.js';
import {
    computeExplainableAtsScore,
    computeDeterministicJobMatch,
    extractCanonicalSkills
} from '../services/resumeAnalysisService.js';
import {
    analyzeResumeDetailed,
    getResumeAnalyses,
    matchJobDescription
} from '../controllers/careerController.js';
import { resumeReview } from '../controllers/aiController.js';

function createPdfBuffer(lines) {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text(lines, 40, 60);
    return Buffer.from(doc.output('arraybuffer'));
}

const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
});

async function runTests() {
    console.log("==================================================");
    console.log("   VISIONARY.AI PHASE 4 RESUME ANALYZER TEST      ");
    console.log("==================================================\n");

    const testUser = `phase4_test_user_${Date.now()}`;
    const tmpFiles = [];

    try {
        await sql`
            INSERT INTO user_credits (user_id, credits_balance, total_purchased)
            VALUES (${testUser}, 20, 500)
            ON CONFLICT (user_id) DO NOTHING;
        `;

        // 1. Deterministic ATS & JD math checks
        const richResume = `
            Jane Doe | jane.doe@example.com | github.com/janedoe
            Summary: Senior Java Backend Developer with 5 years building distributed APIs.
            Skills: Java, Spring Boot, REST API, PostgreSQL, Hibernate, Maven, JUnit, Docker, Git.
            Experience:
            - Architected billing microservices handling 15k requests per minute with 99.95% uptime.
            - Optimized PostgreSQL queries reducing P95 latency by 45%.
            Projects:
            - Built multi-tenant payment gateway in Spring Boot and Docker.
            Education: B.Tech in Computer Science, 2021.
        `;
        const weakResume = "Just a short note without sections or metrics.";

        const richAts = computeExplainableAtsScore({
            resumeText: richResume,
            extractedProfile: {
                skills: extractCanonicalSkills(richResume),
                education: [{ degree: 'B.Tech' }],
                experience: [{ role: 'Backend Dev' }],
                projects: [{ name: 'Payment Gateway' }]
            },
            targetRole: 'Java Backend Developer'
        });
        const weakAts = computeExplainableAtsScore({
            resumeText: weakResume,
            extractedProfile: { skills: [], education: [], experience: [], projects: [] }
        });

        assert.equal(richAts.pillars.length, 5);
        assert.equal(richAts.atsScore, richAts.pillars.reduce((acc, p) => acc + p.score, 0));
        assert.ok(richAts.atsScore > weakAts.atsScore + 35, `Expected rich (${richAts.atsScore}) >> weak (${weakAts.atsScore})`);

        const jdMatch = computeDeterministicJobMatch({
            resumeText: richResume,
            jobDescription: "Seeking Java Backend Developer skilled in Java, Spring Boot, PostgreSQL, Docker, Kafka, and Kubernetes."
        });
        assert.ok(jdMatch.matchedSkills.includes('Java'));
        assert.ok(jdMatch.matchedSkills.includes('Spring Boot'));
        assert.ok(jdMatch.missingSkills.includes('Kafka'));
        assert.ok(jdMatch.missingSkills.includes('Kubernetes'));
        assert.ok(jdMatch.scoreFormula.includes('65% Skill Match'));
        console.log(`✅ [1/4] Deterministic ATS rubric (${richAts.atsScore}/100 vs ${weakAts.atsScore}/100) & JD Match (${jdMatch.matchScore}%) verified`);

        // 2. Full upload-to-analysis via analyzeResumeDetailed (with JD + ML integration)
        const pdfPath = path.join(os.tmpdir(), `phase4_resume_${Date.now()}.pdf`);
        tmpFiles.push(pdfPath);
        fs.writeFileSync(pdfPath, createPdfBuffer(richResume.trim().split('\n').map(l => l.trim())));

        const analyzeRes = makeRes();
        await analyzeResumeDetailed(
            {
                auth: () => ({ userId: testUser }),
                body: {
                    targetRole: 'Java Backend Developer',
                    jobDescription: 'Looking for Java, Spring Boot, PostgreSQL, Docker, Kafka, Kubernetes backend engineer.'
                },
                file: { originalname: 'Jane_Backend_Resume.pdf', path: pdfPath, size: fs.statSync(pdfPath).size }
            },
            analyzeRes
        );

        assert.equal(analyzeRes.body.success, true, `analyzeResumeDetailed failed: ${analyzeRes.body.message}`);
        assert.equal(analyzeRes.body.analysis.atsScore, analyzeRes.body.analysis.atsBreakdown.pillars.reduce((a, b) => a + b.score, 0));
        assert.ok(analyzeRes.body.analysis.sectionQuality.length >= 4);
        assert.ok(analyzeRes.body.analysis.extractedProfile.skills.includes('Spring Boot'));
        assert.ok(analyzeRes.body.analysis.extractedProfile.education.length >= 1);
        assert.ok(analyzeRes.body.analysis.extractedProfile.experience.length >= 1);
        assert.ok(analyzeRes.body.jdMatch.missingSkills.includes('Kafka'));
        assert.equal(analyzeRes.body.mlPrediction.predictedRole, 'Java Backend Developer');
        assert.equal(analyzeRes.body.credits, 18);
        console.log(`✅ [2/4] Full PDF analyzeResumeDetailed verified (ATS=${analyzeRes.body.analysis.atsScore}/100, JD=${analyzeRes.body.jdMatch.matchScore}%, ML=${analyzeRes.body.mlPrediction.predictedRole} ${analyzeRes.body.mlPrediction.topPredictions[0].confidencePct}%)`);

        // 3. /api/ai/resume-review + /api/career/match-job + saved history
        const pdfPath2 = path.join(os.tmpdir(), `phase4_review_${Date.now()}.pdf`);
        tmpFiles.push(pdfPath2);
        fs.writeFileSync(pdfPath2, createPdfBuffer(richResume.trim().split('\n').map(l => l.trim())));

        const reviewRes = makeRes();
        await resumeReview(
            {
                auth: () => ({ userId: testUser }),
                body: { targetRole: 'Java Backend Developer' },
                file: { originalname: 'Jane_Review.pdf', path: pdfPath2, size: fs.statSync(pdfPath2).size }
            },
            reviewRes
        );
        assert.equal(reviewRes.body.success, true, `resumeReview failed: ${reviewRes.body.message}`);
        assert.ok(reviewRes.body.analysis.atsBreakdown.pillars.length === 5);
        assert.equal(reviewRes.body.credits, 16);

        const matchRes = makeRes();
        await matchJobDescription(
            {
                auth: () => ({ userId: testUser }),
                body: {
                    resumeText: richResume,
                    jobDescription: 'Require Java, Spring Boot, PostgreSQL, Redis, Kafka.'
                }
            },
            matchRes
        );
        assert.equal(matchRes.body.success, true);
        assert.ok(matchRes.body.match.missingSkills.includes('Kafka'));
        assert.equal(matchRes.body.credits, 14);
        console.log(`✅ [3/4] Unified resumeReview & deterministic matchJobDescription (${matchRes.body.match.matchScore}%) verified`);

        // 4. Saved resume analysis history in PostgreSQL
        const histRes = makeRes();
        await getResumeAnalyses({ auth: () => ({ userId: testUser }) }, histRes);
        assert.equal(histRes.body.success, true);
        assert.equal(histRes.body.reviews.length, 2);
        console.log(`✅ [4/4] Saved resume analysis history (${histRes.body.reviews.length} records) verified`);

        console.log("\nALL_PHASE4_RESUME_ANALYZER_TESTS_PASSED");
    } finally {
        for (const p of tmpFiles) {
            if (fs.existsSync(p)) fs.unlinkSync(p);
        }
        await sql`DELETE FROM career_predictions WHERE user_id = ${testUser}`.catch(() => {});
        await sql`DELETE FROM career_tracker WHERE user_id = ${testUser}`.catch(() => {});
        await sql`DELETE FROM creations WHERE user_id = ${testUser}`.catch(() => {});
        await sql`DELETE FROM usage_events WHERE user_id = ${testUser}`.catch(() => {});
        await sql`DELETE FROM user_credits WHERE user_id = ${testUser}`.catch(() => {});
    }
}

runTests()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error("❌ Phase 4 test failed:", err);
        process.exit(1);
    });
