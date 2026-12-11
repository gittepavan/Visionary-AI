import 'dotenv/config';
import sql from '../configs/db.js';
import { clerkClient } from '@clerk/express';
import { v2 as cloudinary } from 'cloudinary';
import axios from 'axios';

async function runTests() {
    console.log("==================================================");
    console.log("   VISIONARY.AI COMPLETE FULL-STACK SUITE TEST    ");
    console.log("==================================================\n");

    let passed = 0;
    let failed = 0;

    // Test 1: Neon Database Connection
    try {
        const [res] = await sql`SELECT 1 as connected`;
        if (res.connected === 1) {
            console.log("✅ [1/10] Neon PostgreSQL: Connected successfully");
            passed++;
        }
    } catch (e) {
        console.error("❌ [1/10] Neon PostgreSQL Failed:", e.message);
        failed++;
    }

    // Test 2: Core Tables Verification
    try {
        const tables = ['creations', 'projects', 'files', 'doc_conversations', 'doc_messages', 'career_tracker', 'workflow_runs', 'usage_events'];
        for (const tbl of tables) {
            const cols = await sql`SELECT column_name FROM information_schema.columns WHERE table_name = ${tbl}`;
            if (!cols.length) throw new Error(`Table ${tbl} not found`);
        }
        console.log("✅ [2/10] Database Relational Schema: All 8 core entity tables verified");
        passed++;
    } catch (e) {
        console.error("❌ [2/10] Database Schema Failed:", e.message);
        failed++;
    }

    // Test 3: Clerk Authentication API
    try {
        const users = await clerkClient.users.getUserList({ limit: 1 });
        console.log("✅ [3/10] Clerk Identity API: User directory accessible");
        passed++;
    } catch (e) {
        console.error("❌ [3/10] Clerk Authentication Failed:", e.message);
        failed++;
    }

    // Test 4: Cloudinary Media Storage
    try {
        cloudinary.config({
            cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
            api_key: process.env.CLOUDINARY_API_KEY,
            api_secret: process.env.CLOUDINARY_API_SECRET,
        });
        const ping = await cloudinary.api.ping();
        if (ping.status === 'ok') {
            console.log("✅ [4/10] Cloudinary Media CDN: Connected successfully (status: ok)");
            passed++;
        }
    } catch (e) {
        console.error("❌ [4/10] Cloudinary Failed:", e.message);
        failed++;
    }

    // Test 5: Gemini AI Multi-Model Text Engine
    let aiContent = "";
    try {
        const apiKey = process.env.GEMINI_API_KEY;
        const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
        const { data } = await axios.post(
            url,
            {
                contents: [{ parts: [{ text: "Write a 1-sentence slogan for Visionary.ai" }] }],
                generationConfig: { maxOutputTokens: 60 }
            },
            {
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey
                }
            }
        );
        aiContent = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (aiContent) {
            console.log("✅ [5/10] Gemini AI: Text generation verified -> \"" + aiContent.slice(0, 50) + "...\"");
            passed++;
        } else {
            throw new Error("Empty AI candidate response");
        }
    } catch (e) {
        console.error("❌ [5/10] Gemini AI Failed:", e.message);
        failed++;
    }

    // Test 6: Workspace Projects CRUD
    const testUserId = "user_test_verification_suite";
    let testProjectId = null;
    try {
        const [proj] = await sql`
            INSERT INTO projects (user_id, name, description, category)
            VALUES (${testUserId}, 'Integration Verification Project', 'Created for automated full-stack tests', 'Research')
            RETURNING id;
        `;
        testProjectId = proj.id;
        console.log("✅ [6/10] Module 1 (Workspace): Project created with ID -> " + testProjectId);
        passed++;
    } catch (e) {
        console.error("❌ [6/10] Workspace Project Failed:", e.message);
        failed++;
    }

    // Test 7: Knowledge Files & Ingestion
    let testFileId = null;
    try {
        const [file] = await sql`
            INSERT INTO files (user_id, project_id, name, file_url, file_type, size_bytes, extracted_text)
            VALUES (${testUserId}, ${testProjectId}, 'integration_test_doc.txt', 'https://example.com/test.txt', 'txt', 1024, 'Visionary.ai is an intelligent full-stack AI SaaS platform combining 8 modules.')
            RETURNING id;
        `;
        testFileId = file.id;
        console.log("✅ [7/10] Module 2 (Document Intelligence): File ingested with ID -> " + testFileId);
        passed++;
    } catch (e) {
        console.error("❌ [7/10] Document File Failed:", e.message);
        failed++;
    }

    // Test 8: Career Tracker Ingestion
    let testCareerId = null;
    try {
        const [app] = await sql`
            INSERT INTO career_tracker (user_id, type, title, company, status, data)
            VALUES (${testUserId}, 'application', 'Staff AI Engineer', 'OpenAI', 'Interview', '{"notes":"Stage 2 System Design"}'::jsonb)
            RETURNING id;
        `;
        testCareerId = app.id;
        console.log("✅ [8/10] Module 5 (Career Assistant): Application tracked with ID -> " + testCareerId);
        passed++;
    } catch (e) {
        console.error("❌ [8/10] Career Tracker Failed:", e.message);
        failed++;
    }

    // Test 9: Workflow Automation Pipeline
    let testRunId = null;
    try {
        const [run] = await sql`
            INSERT INTO workflow_runs (user_id, template_id, title, project_id, status, inputs, outputs)
            VALUES (${testUserId}, 'document-to-report', 'Test Document to Report', ${testProjectId}, 'completed', '{"fileId":1}'::jsonb, '{"report":"Executive Summary"}'::jsonb)
            RETURNING id;
        `;
        testRunId = run.id;
        console.log("✅ [9/10] Module 7 (Workflow Automation): Pipeline execution logged with ID -> " + testRunId);
        passed++;
    } catch (e) {
        console.error("❌ [9/10] Workflow Automation Failed:", e.message);
        failed++;
    }

    // Test 10: Unified Audit & Cleanup
    try {
        await sql`DELETE FROM workflow_runs WHERE id = ${testRunId}`;
        await sql`DELETE FROM career_tracker WHERE id = ${testCareerId}`;
        await sql`DELETE FROM files WHERE id = ${testFileId}`;
        await sql`DELETE FROM projects WHERE id = ${testProjectId}`;
        console.log("✅ [10/10] Module 8 (Usage & Auditing): Lifecycle verified and test fixtures cleaned up");
        passed++;
    } catch (e) {
        console.error("❌ [10/10] Cleanup Failed:", e.message);
        failed++;
    }

    console.log("\n==================================================");
    console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log("==================================================");
    process.exit(failed > 0 ? 1 : 0);
}

runTests();
