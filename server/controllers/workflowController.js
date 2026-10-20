import sql from "../configs/db.js";
import { callGeminiAI } from "./aiController.js";
import axios from "axios";
import { v2 as cloudinary } from "cloudinary";
import { deductUserCredits } from "../middlewares/auth.js";

export const getWorkflowRuns = async (req, res) => {
    try {
        const { userId } = req.auth();
        const runs = await sql`
            SELECT r.*, p.name as project_name
            FROM workflow_runs r
            LEFT JOIN projects p ON p.id = r.project_id
            WHERE r.user_id = ${userId}
            ORDER BY r.created_at DESC
            LIMIT 50;
        `;
        res.json({ success: true, runs });
    } catch (error) {
        console.error("getWorkflowRuns error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const runWorkflow = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { templateId, title, projectId, inputs = {} } = req.body;

        if (!templateId) {
            return res.json({ success: false, message: "Template ID is required" });
        }

        const runTitle = title || `Workflow: ${templateId}`;

        // Create run record in 'running' state
        const [run] = await sql`
            INSERT INTO workflow_runs (user_id, template_id, title, project_id, status, inputs, outputs)
            VALUES (${userId}, ${templateId}, ${runTitle}, ${projectId ? parseInt(projectId) : null}, 'running', ${JSON.stringify(inputs)}::jsonb, '{}'::jsonb)
            RETURNING *;
        `;

        const stepsExecuted = [];

        try {
            let outputs = {};

            // ---------------------------------------------------------------
            // WORKFLOW A: Document to Report
            // ---------------------------------------------------------------
            if (templateId === 'document-to-report') {
                const { fileId, reportType = 'Executive' } = inputs;
                if (!fileId) throw new Error("Document file is required for Document to Report workflow");

                const [file] = await sql`SELECT id, name, extracted_text FROM files WHERE id = ${fileId} AND user_id = ${userId}`;
                if (!file || !file.extracted_text) throw new Error("Document text could not be found");

                stepsExecuted.push({ step: 1, name: "Document Text Ingestion", status: "completed" });

                // Step 2: Summary
                const summaryPrompt = `Provide a concise executive summary (3 paragraphs) of the following document:\n\n${file.extracted_text.slice(0, 7000)}`;
                const summary = await callGeminiAI({ prompt: summaryPrompt, temperature: 0.3, maxTokens: 800 });
                stepsExecuted.push({ step: 2, name: "Executive Summarization", status: "completed" });

                // Step 3: Structured Report
                const reportPrompt = `System: You are a Principal Research Analyst.
Generate an extensive ${reportType} Report based on the following document excerpts and summary.
Structure:
# ${file.name} — ${reportType} Analytical Report
## 1. Problem Statement & Background
## 2. Methodology & Findings
## 3. Critical Risks & Strategic Opportunities
## 4. Key Recommendations & Action Plan

Document Summary:
${summary}

Document Excerpt:
${file.extracted_text.slice(0, 6000)}`;

                const report = await callGeminiAI({ prompt: reportPrompt, temperature: 0.4, maxTokens: 1600 });
                stepsExecuted.push({ step: 3, name: "Structured Report Synthesis", status: "completed" });

                // Step 4: Save to creations
                const [creation] = await sql`
                    INSERT INTO creations (user_id, project_id, prompt, content, type, title)
                    VALUES (${userId}, ${projectId ? parseInt(projectId) : null}, ${`Workflow Report from "${file.name}"`}, ${report}, 'article', ${`Report: ${file.name}`})
                    RETURNING id;
                `;
                stepsExecuted.push({ step: 4, name: "Workspace Archival", status: "completed", creationId: creation.id });

                outputs = {
                    summary,
                    report,
                    creationId: creation.id,
                    steps: stepsExecuted
                };
            }

            // ---------------------------------------------------------------
            // WORKFLOW B: Resume to Learning Plan
            // ---------------------------------------------------------------
            else if (templateId === 'resume-to-learning-plan') {
                const { resumeText, jobDescription, targetRole } = inputs;
                if (!resumeText || !jobDescription) throw new Error("Resume text and Job Description are required");

                stepsExecuted.push({ step: 1, name: "Resume & JD Parsing", status: "completed" });

                // Step 2: Skill Gap Analysis
                const gapPrompt = `Identify the top 5 missing skills between this resume and this job description:
Resume: ${resumeText.slice(0, 5000)}
Job Description: ${jobDescription.slice(0, 5000)}
Return a bullet list of gaps and an overall readiness evaluation.`;

                const gaps = await callGeminiAI({ prompt: gapPrompt, temperature: 0.2, maxTokens: 800 });
                stepsExecuted.push({ step: 2, name: "ATS Gap Analysis", status: "completed" });

                // Step 3: Learning Plan
                const planPrompt = `System: You are an engineering mentor.
Based on the following identified skill gaps for a "${targetRole || 'Target Role'}", build an 8-week accelerated mastery roadmap.
Skill Gaps:
${gaps}

Include weekly objectives, hands-on project milestones, and a self-assessment checklist.`;

                const roadmap = await callGeminiAI({ prompt: planPrompt, temperature: 0.3, maxTokens: 1400 });
                stepsExecuted.push({ step: 3, name: "Accelerated Roadmap Generation", status: "completed" });

                // Step 4: Save to career tracker
                const [saved] = await sql`
                    INSERT INTO career_tracker (user_id, type, title, status, data)
                    VALUES (${userId}, 'roadmap', ${`Workflow Roadmap: ${targetRole || 'Target Role'}`}, 'active', ${JSON.stringify({ gaps, roadmap, targetRole })}::jsonb)
                    RETURNING id;
                `;
                stepsExecuted.push({ step: 4, name: "Career Tracker Save", status: "completed", trackerId: saved.id });

                outputs = { gaps, roadmap, trackerId: saved.id, steps: stepsExecuted };
            }

            // ---------------------------------------------------------------
            // WORKFLOW C: Code Review to Tests
            // ---------------------------------------------------------------
            else if (templateId === 'code-review-to-tests') {
                const { code, language = 'JavaScript' } = inputs;
                if (!code) throw new Error("Source code is required");

                stepsExecuted.push({ step: 1, name: "Code Ingestion & Syntax Check", status: "completed" });

                // Step 2: Code Review & Bug Analysis
                const reviewPrompt = `System: You are a Principal Software Architect.
Perform a thorough code review of the following ${language} code:
${code.slice(0, 5000)}

Cover:
1. Architectural quality & best practices
2. Potential bugs, edge cases, and security vulnerabilities
3. Time & space complexity
4. Recommended refactored code`;

                const review = await callGeminiAI({ prompt: reviewPrompt, temperature: 0.2, maxTokens: 1200 });
                stepsExecuted.push({ step: 2, name: "Architecture & Security Review", status: "completed" });

                // Step 3: Generate Unit Tests
                const testPrompt = `System: You are an expert automated testing engineer.
Write a comprehensive unit test suite (using popular framework for ${language}) for the following code and edge cases:
Original Code:
${code.slice(0, 4000)}

Review Findings:
${review.slice(0, 2000)}

Provide clean, runnable test cases with clear assertions.`;

                const unitTests = await callGeminiAI({ prompt: testPrompt, temperature: 0.2, maxTokens: 1200 });
                stepsExecuted.push({ step: 3, name: "Unit Test Suite Synthesis", status: "completed" });

                const combinedOutput = `## Code Review & Security Analysis\n\n${review}\n\n---\n\n## Automated Unit Test Suite\n\n${unitTests}`;
                const [creation] = await sql`
                    INSERT INTO creations (user_id, project_id, prompt, content, type, title)
                    VALUES (${userId}, ${projectId ? parseInt(projectId) : null}, ${`Code Review & Tests (${language})`}, ${combinedOutput}, 'quick-code', ${`Code Review: ${language}`})
                    RETURNING id;
                `;
                stepsExecuted.push({ step: 4, name: "Workspace Save", status: "completed", creationId: creation.id });

                outputs = { review, unitTests, creationId: creation.id, steps: stepsExecuted };
            }

            // ---------------------------------------------------------------
            // WORKFLOW D: Research to Visual Content
            // ---------------------------------------------------------------
            else if (templateId === 'research-to-visual-content') {
                const { topic, audience = 'General Tech' } = inputs;
                if (!topic) throw new Error("Research topic or notes are required");

                stepsExecuted.push({ step: 1, name: "Research Topic Synthesis", status: "completed" });

                // Step 2: Article Draft
                const articlePrompt = `Write a compelling, structured tech article on "${topic}" for an audience of "${audience}". Include catchy subheadings, key industry statistics, and future trends.`;
                const article = await callGeminiAI({ prompt: articlePrompt, temperature: 0.6, maxTokens: 1000 });
                stepsExecuted.push({ step: 2, name: "Article Draft Synthesis", status: "completed" });

                // Step 3: Synthesize Visual Prompt
                const visualPromptGen = `Based on the following article about "${topic}", create a concise, visually rich 1-sentence prompt for an AI image generator (e.g. photorealistic, 8k, vibrant lighting, modern editorial style):\n\n${article.slice(0, 1500)}`;
                const imagePrompt = (await callGeminiAI({ prompt: visualPromptGen, temperature: 0.7, maxTokens: 150 })).replace(/["\n]/g, '').trim();
                stepsExecuted.push({ step: 3, name: "Visual Asset Prompt Engineering", status: "completed", prompt: imagePrompt });

                // Step 4: Generate Image Asset
                let imageUrl = "";
                try {
                    const seed = Math.floor(Math.random() * 1000000);
                    const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(imagePrompt)}?width=1024&height=576&nologo=true&seed=${seed}`;
                    const uploadRes = await cloudinary.uploader.upload(pollinationsUrl, { folder: 'quickai_creations' });
                    imageUrl = uploadRes.secure_url;
                } catch (e) {
                    imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(imagePrompt)}?width=1024&height=576&nologo=true`;
                }
                stepsExecuted.push({ step: 4, name: "AI Visual Asset Generation", status: "completed", imageUrl });

                // Step 5: Save outputs
                const [creation] = await sql`
                    INSERT INTO creations (user_id, project_id, prompt, content, type, title)
                    VALUES (${userId}, ${projectId ? parseInt(projectId) : null}, ${topic}, ${article}, 'article', ${`Article: ${topic.slice(0, 50)}`})
                    RETURNING id;
                `;
                const [imgCreation] = await sql`
                    INSERT INTO creations (user_id, project_id, prompt, content, type, title)
                    VALUES (${userId}, ${projectId ? parseInt(projectId) : null}, ${imagePrompt}, ${imageUrl}, 'image', ${`Visual: ${topic.slice(0, 50)}`})
                    RETURNING id;
                `;
                stepsExecuted.push({ step: 5, name: "Workspace Save", status: "completed" });

                outputs = { article, imagePrompt, imageUrl, articleId: creation.id, imageId: imgCreation.id, steps: stepsExecuted };
            } else {
                throw new Error(`Unsupported workflow template: ${templateId}`);
            }

            // Mark Run as Completed
            const [completedRun] = await sql`
                UPDATE workflow_runs
                SET status = 'completed',
                    outputs = ${JSON.stringify(outputs)}::jsonb,
                    completed_at = CURRENT_TIMESTAMP
                WHERE id = ${run.id}
                RETURNING *;
            `;

            await sql`
                INSERT INTO usage_events (user_id, module, operation, metadata)
                VALUES (${userId}, 'workflow_automation', 'run_workflow', ${JSON.stringify({ templateId, runId: run.id })})
            `;

            const remainingCredits = await deductUserCredits(userId, 3);

            res.json({ success: true, run: completedRun, outputs, credits: remainingCredits });
        } catch (err) {
            console.error("Workflow execution error:", err.message);
            await sql`
                UPDATE workflow_runs
                SET status = 'failed',
                    error_message = ${err.message},
                    completed_at = CURRENT_TIMESTAMP
                WHERE id = ${run.id};
            `;
            res.json({ success: false, message: err.message, runId: run.id });
        }
    } catch (error) {
        console.error("runWorkflow error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const cancelWorkflowRun = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { id } = req.params;

        const [cancelled] = await sql`
            UPDATE workflow_runs
            SET status = 'cancelled',
                completed_at = CURRENT_TIMESTAMP
            WHERE id = ${id} AND user_id = ${userId} AND status = 'running'
            RETURNING *;
        `;

        if (!cancelled) {
            return res.json({ success: false, message: "Run not found, not owned by user, or not in running state" });
        }

        res.json({ success: true, message: "Workflow run cancelled" });
    } catch (error) {
        console.error("cancelWorkflowRun error:", error);
        res.json({ success: false, message: error.message });
    }
};
