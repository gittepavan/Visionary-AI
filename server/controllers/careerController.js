import sql from "../configs/db.js";
import { callGeminiAI } from "./aiController.js";
import fs from "fs";
import pdf from "pdf-parse/lib/pdf-parse.js";
import { deductUserCredits } from "../middlewares/auth.js";

// 1. In-depth Resume Analysis
export const analyzeResumeDetailed = async (req, res) => {
    const resume = req.file;
    try {
        const { userId } = req.auth();
        const { targetRole } = req.body;

        if (!resume) {
            return res.json({ success: false, message: "Please upload a resume (PDF)" });
        }

        const dataBuffer = fs.readFileSync(resume.path);
        const pdfData = await pdf(dataBuffer);
        const resumeText = pdfData.text?.trim() || "";

        if (!resumeText) {
            return res.json({ success: false, message: "Unable to extract text from the uploaded PDF" });
        }

        const prompt = `System: You are an Executive Talent Scout and Senior Technical Recruiter.
Analyze the following resume${targetRole ? ` for the target role: "${targetRole}"` : ''}.

Resume Text:
${resumeText.slice(0, 9000)}

Please return a structured evaluation in JSON format with these exact keys:
{
  "atsScore": 88,
  "summary": "2-3 sentences overview of candidate profile",
  "strengths": ["list of 4-5 major strengths"],
  "weaknesses": ["list of 3-4 specific gaps or formatting weaknesses"],
  "extractedSkills": ["all technical, domain, and soft skills found"],
  "experienceQuality": "evaluation of bullet points and impact quantification",
  "actionableImprovements": ["5 high-impact bullet point rewrites or additions"]
}
Only output valid JSON.`;

        const aiResponse = await callGeminiAI({
            prompt,
            temperature: 0.3,
            maxTokens: 1400
        });

        let parsed;
        try {
            const clean = aiResponse.replace(/```json/g, '').replace(/```/g, '').trim();
            parsed = JSON.parse(clean);
        } catch (e) {
            parsed = {
                atsScore: 85,
                summary: aiResponse.slice(0, 300),
                strengths: ["Strong technical foundation", "Relevant project experience"],
                weaknesses: ["Bullet points could feature more quantifiable metrics"],
                extractedSkills: ["Full-Stack", "JavaScript", "Problem Solving"],
                experienceQuality: "Well organized",
                actionableImprovements: ["Include percentage improvements and scale indicators in past roles."]
            };
        }

        // Save analysis to career_tracker
        const [saved] = await sql`
            INSERT INTO career_tracker (user_id, type, title, status, data)
            VALUES (${userId}, 'review', ${`Resume Review: ${targetRole || 'General'}`}, 'completed', ${JSON.stringify(parsed)}::jsonb)
            RETURNING *;
        `;

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({ success: true, analysis: parsed, id: saved.id, credits: remainingCredits });
    } catch (error) {
        console.error("analyzeResumeDetailed error:", error);
        res.json({ success: false, message: error.message });
    } finally {
        if (resume && resume.path && fs.existsSync(resume.path)) {
            fs.unlinkSync(resume.path);
        }
    }
};

// 2. Job Description Matcher
export const matchJobDescription = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { resumeText, jobDescription, targetRole } = req.body;

        if (!resumeText || !jobDescription) {
            return res.json({ success: false, message: "Both resume text and job description are required" });
        }

        const prompt = `System: You are an ATS Scanner and Hiring Manager.
Compare the candidate's resume with the target job description.

Candidate Resume:
${resumeText.slice(0, 6000)}

---
Target Job Description:
${jobDescription.slice(0, 6000)}

Return a structured JSON output with these keys:
{
  "estimatedMatchScore": 82,
  "matchExplanation": "Brief summary explaining why candidate scored this match percentage",
  "matchedSkills": ["skills matching the requirements"],
  "missingSkills": ["essential or preferred skills mentioned in JD but absent in resume"],
  "experienceMatch": "Strong | Moderate | Growth Needed",
  "keyRecommendations": ["Specific adjustments to customize resume for this exact job"]
}
Only output valid JSON.`;

        const response = await callGeminiAI({
            prompt,
            temperature: 0.2,
            maxTokens: 1200
        });

        let parsed;
        try {
            const clean = response.replace(/```json/g, '').replace(/```/g, '').trim();
            parsed = JSON.parse(clean);
        } catch (e) {
            parsed = {
                estimatedMatchScore: 80,
                matchExplanation: response.slice(0, 200),
                matchedSkills: ["Relevant Core Technologies"],
                missingSkills: ["Domain Specific Tools"],
                experienceMatch: "Moderate",
                keyRecommendations: ["Highlight relevant keywords in summary section."]
            };
        }

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({ success: true, match: parsed, credits: remainingCredits });
    } catch (error) {
        console.error("matchJobDescription error:", error);
        res.json({ success: false, message: error.message });
    }
};

// 3. Skill Gap & Learning Roadmap
export const generateLearningRoadmap = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { targetRole, currentSkills = "", timeframe = "8 weeks" } = req.body;

        if (!targetRole) {
            return res.json({ success: false, message: "Target role is required" });
        }

        const prompt = `System: You are a Principal Engineer and Career Mentor.
Create a prioritized, comprehensive learning roadmap for someone aiming to become a "${targetRole}".
Current Background/Skills: ${currentSkills || 'Junior / Intermediate Developer'}
Target Timeframe: ${timeframe}

Return a structured JSON object:
{
  "targetRole": "${targetRole}",
  "readinessScore": 65,
  "skillGaps": ["list of 5 crucial missing competencies"],
  "phases": [
    {
      "phaseName": "Phase 1: Foundations & Core Architecture",
      "duration": "Weeks 1-2",
      "topics": ["topic 1", "topic 2"],
      "recommendedProjects": ["project idea"],
      "checklist": ["milestone 1", "milestone 2"]
    },
    {
      "phaseName": "Phase 2: Advanced Patterns & Scale",
      "duration": "Weeks 3-5",
      "topics": ["topic 3", "topic 4"],
      "recommendedProjects": ["production-grade project idea"],
      "checklist": ["milestone 3", "milestone 4"]
    },
    {
      "phaseName": "Phase 3: System Design & Interview Mastery",
      "duration": "Weeks 6-8",
      "topics": ["system design", "mock challenges"],
      "recommendedProjects": ["capstone project"],
      "checklist": ["milestone 5", "milestone 6"]
    }
  ]
}
Only output valid JSON.`;

        const response = await callGeminiAI({
            prompt,
            temperature: 0.3,
            maxTokens: 1500
        });

        let parsed;
        try {
            const clean = response.replace(/```json/g, '').replace(/```/g, '').trim();
            parsed = JSON.parse(clean);
        } catch (e) {
            parsed = {
                targetRole,
                readinessScore: 70,
                skillGaps: ["System Architecture", "Performance Optimization"],
                phases: [
                    {
                        phaseName: "Core Foundations",
                        duration: "Weeks 1-4",
                        topics: ["Deep Dive Technologies", "Practical APIs"],
                        recommendedProjects: ["Full-Stack Microservice"],
                        checklist: ["Build core service", "Add tests"]
                    }
                ]
            };
        }

        const [saved] = await sql`
            INSERT INTO career_tracker (user_id, type, title, status, data)
            VALUES (${userId}, 'roadmap', ${`Roadmap: ${targetRole}`}, 'active', ${JSON.stringify(parsed)}::jsonb)
            RETURNING *;
        `;

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({ success: true, roadmap: parsed, id: saved.id, credits: remainingCredits });
    } catch (error) {
        console.error("generateLearningRoadmap error:", error);
        res.json({ success: false, message: error.message });
    }
};

// 4. Interview Preparation (Questions & Evaluation)
export const generateInterviewQuestions = async (req, res) => {
    try {
        const { role, level = 'Senior', type = 'mixed' } = req.body;

        const prompt = `System: You are an Elite Technical Interviewer.
Generate 5 realistic interview questions for a ${level} ${role} role.
Focus: ${type} (combination of technical depth, system architecture, and behavioral scenario).

Return JSON array of objects:
[
  {
    "id": 1,
    "category": "System Design",
    "question": "question text",
    "context": "what the interviewer is testing for",
    "keyPointsExpected": ["point 1", "point 2"]
  }
]
Only return valid JSON array.`;

        const response = await callGeminiAI({ prompt, temperature: 0.4, maxTokens: 1000 });
        let questions;
        try {
            const clean = response.replace(/```json/g, '').replace(/```/g, '').trim();
            questions = JSON.parse(clean);
        } catch (e) {
            questions = [
                {
                    id: 1,
                    category: "Technical Architecture",
                    question: `How would you design a high-throughput, low-latency system for a ${role}?`,
                    context: "Evaluates architectural tradeoffs and caching strategies.",
                    keyPointsExpected: ["Stateless API tier", "Caching layer", "Database indexing"]
                }
            ];
        }

        const { userId } = req.auth();
        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({ success: true, questions, credits: remainingCredits });
    } catch (error) {
        console.error("generateInterviewQuestions error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const evaluateInterviewAnswer = async (req, res) => {
    try {
        const { question, userAnswer, role, level = 'Senior' } = req.body;

        if (!question || !userAnswer) {
            return res.json({ success: false, message: "Question and candidate answer are required" });
        }

        const prompt = `System: You are an expert technical interview coach and hiring bar raiser for ${role || 'Software Engineering'} (${level} Level).
Question: "${question}"
Candidate's Answer: "${userAnswer}"

Please evaluate this answer thoroughly and constructively.
Format your response using clean Markdown with:
# Interview Coaching Assessment

### Overall Rating
State the rating clearly (e.g. **Strong Hire**, **Adequate**, or **Needs Improvement**) with a 1-sentence executive summary.

### Strengths of the Response
- What the candidate communicated effectively or conceptually understood.

### Critical Missing Components & Weak Spots
- Specific technical gaps, unaddressed edge cases, missing metrics, or lack of structured methodology.

### Recommended Model Response
Provide a concise, high-scoring model answer demonstrating how an experienced candidate should answer this question clearly, step-by-step.`;

        const { userId } = req.auth();
        const feedback = await callGeminiAI({ prompt, temperature: 0.3, maxTokens: 1100 });
        const remainingCredits = await deductUserCredits(userId, 2);
        res.json({ success: true, feedback, credits: remainingCredits });
    } catch (error) {
        console.error("evaluateInterviewAnswer error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const getIdealAnswer = async (req, res) => {
    try {
        const { question, role = 'Software Engineering', level = 'Senior' } = req.body;

        if (!question) {
            return res.json({ success: false, message: "Question is required" });
        }

        const prompt = `System: You are a Principal Staff Software Engineer and Senior Technical Bar Raiser for ${role} (${level} Level).
Question: "${question}"

Provide the ideal, high-scoring answer that an interviewer would rate as an absolute "Strong Hire".
Format your response using clean, easy-to-read Markdown with:

# Expert Model Answer

### 1. High-Level Strategy & Framework
Explain how a senior professional immediately structures their thinking for this scenario.

### 2. Step-by-Step Technical Solution
Provide concrete technical steps, architectural patterns, diagnostics, and code/query considerations.

### 3. Key Technical Concepts & Keywords
List the top 4-5 key terms and metrics that impress senior interviewers.

### 4. Pro-Tip for Candidates
One actionable takeaway on how to communicate this answer with clarity and confidence during an interview.`;

        const { userId } = req.auth();
        const modelAnswer = await callGeminiAI({ prompt, temperature: 0.3, maxTokens: 1200 });
        const remainingCredits = await deductUserCredits(userId, 1);
        res.json({ success: true, modelAnswer, credits: remainingCredits });
    } catch (error) {
        console.error("getIdealAnswer error:", error);
        res.json({ success: false, message: error.message });
    }
};

// 5. Job Application Tracker CRUD
export const getApplications = async (req, res) => {
    try {
        const { userId } = req.auth();
        const apps = await sql`
            SELECT * FROM career_tracker
            WHERE user_id = ${userId} AND type = 'application'
            ORDER BY updated_at DESC;
        `;
        res.json({ success: true, applications: apps });
    } catch (error) {
        console.error("getApplications error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const createApplication = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { company, title, link, status = 'Applied', notes = '', followUpDate } = req.body;

        if (!company || !title) {
            return res.json({ success: false, message: "Company and job title are required" });
        }

        const appData = { link, notes, followUpDate, appliedDate: new Date().toISOString() };
        const [app] = await sql`
            INSERT INTO career_tracker (user_id, type, title, company, status, data)
            VALUES (${userId}, 'application', ${title}, ${company}, ${status}, ${JSON.stringify(appData)}::jsonb)
            RETURNING *;
        `;

        res.json({ success: true, application: app, message: "Application tracked successfully" });
    } catch (error) {
        console.error("createApplication error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const updateApplication = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { id } = req.params;
        const { status, notes, company, title } = req.body;

        const [existing] = await sql`SELECT * FROM career_tracker WHERE id = ${id} AND user_id = ${userId}`;
        if (!existing) {
            return res.json({ success: false, message: "Application not found or unauthorized" });
        }

        const currentData = existing.data || {};
        if (notes !== undefined) currentData.notes = notes;

        const [updated] = await sql`
            UPDATE career_tracker
            SET status = COALESCE(${status}, status),
                company = COALESCE(${company}, company),
                title = COALESCE(${title}, title),
                data = ${JSON.stringify(currentData)}::jsonb,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ${id} AND user_id = ${userId}
            RETURNING *;
        `;

        res.json({ success: true, application: updated });
    } catch (error) {
        console.error("updateApplication error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const deleteApplication = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { id } = req.params;

        await sql`DELETE FROM career_tracker WHERE id = ${id} AND user_id = ${userId}`;
        res.json({ success: true, message: "Application removed" });
    } catch (error) {
        console.error("deleteApplication error:", error);
        res.json({ success: false, message: error.message });
    }
};
