import sql from "../configs/db.js";
import { callGeminiAI } from "./aiController.js";
import fs from "fs";
import path from "path";
import { deductUserCredits } from "../middlewares/auth.js";
import { extractDocumentContent } from "../services/ragService.js";
import {
    predictCareerFromText,
    getCareerModelMetrics
} from "../services/mlCareerService.js";
import {
    extractCanonicalSkills,
    computeExplainableAtsScore,
    computeDeterministicJobMatch
} from "../services/resumeAnalysisService.js";

const parseAiJson = (rawText) => {
    const cleaned = String(rawText || "")
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();
    const startIdx = cleaned.indexOf("{");
    const endIdx = cleaned.lastIndexOf("}");
    const jsonSlice = startIdx !== -1 && endIdx > startIdx ? cleaned.slice(startIdx, endIdx + 1) : cleaned;
    return JSON.parse(jsonSlice);
};

const extractResumeInput = async (req) => {
    const resume = req.file;
    if (resume) {
        const ext = path.extname(resume.originalname || "").replace(".", "").toLowerCase() || "pdf";
        const extracted = await extractDocumentContent(resume.path, ext);
        const text = (extracted.text || "").trim();
        if (!text) {
            throw new Error("Unable to extract readable text from the uploaded resume file.");
        }
        return {
            resumeText: text,
            fileName: resume.originalname,
            sourceType: "resume_upload"
        };
    }

    const bodyText = typeof req.body?.resumeText === "string" ? req.body.resumeText.trim() : "";
    if (!bodyText) {
        throw new Error("Please upload a resume (PDF/DOCX) or provide resume text.");
    }
    if (bodyText.length > 50000) {
        throw new Error("Resume text exceeds maximum allowed length (50,000 characters).");
    }
    return {
        resumeText: bodyText,
        fileName: null,
        sourceType: "text"
    };
};

const generatePersonalizedRoadmapFromPrediction = async ({
    predictedRole,
    extractedSkills = [],
    missingSkills = [],
    missingRequiredSkills = [],
    isLowConfidence = false
}) => {
    const priorityGaps = (missingRequiredSkills.length ? missingRequiredSkills : missingSkills).slice(0, 6);
    const prompt = `System: You are a Principal Engineering Career Mentor.
Generate a personalized, practical 8-week learning roadmap for a candidate whose resume was classified by our ML Career Model.

Predicted Target Role: "${predictedRole}"
Prediction Confidence Status: ${isLowConfidence ? "Low Confidence (Broad/Generalist Profile)" : "Confident Match"}
Detected Skills on Resume: ${extractedSkills.length ? extractedSkills.join(", ") : "Limited explicit technical skills detected"}
Missing / Priority Gap Skills for ${predictedRole}: ${priorityGaps.length ? priorityGaps.join(", ") : "Advanced production architecture & system design"}

Return strictly valid JSON matching this schema:
{
  "targetRole": "${predictedRole}",
  "focusSummary": "1-2 sentence personalized strategy addressing the candidate's exact gaps",
  "skillGaps": ["top 4-6 missing competencies to prioritize"],
  "phases": [
    {
      "phaseName": "Phase 1: Core Gap Closure",
      "duration": "Weeks 1-2",
      "topics": ["topic 1", "topic 2"],
      "recommendedProjects": ["concrete hands-on project"],
      "checklist": ["measurable milestone 1", "measurable milestone 2"]
    },
    {
      "phaseName": "Phase 2: Production Engineering & Integration",
      "duration": "Weeks 3-5",
      "topics": ["topic 3", "topic 4"],
      "recommendedProjects": ["end-to-end portfolio project"],
      "checklist": ["measurable milestone 3", "measurable milestone 4"]
    },
    {
      "phaseName": "Phase 3: Testing, Scale & Interview Readiness",
      "duration": "Weeks 6-8",
      "topics": ["system design", "testing & deployment"],
      "recommendedProjects": ["production capstone project"],
      "checklist": ["measurable milestone 5", "measurable milestone 6"]
    }
  ]
}
Only output valid JSON.`;

    const response = await callGeminiAI({
        prompt,
        temperature: 0.3,
        maxTokens: 1500,
        allowPublicFallback: false
    });

    return parseAiJson(response);
};

// 0. ML Career Prediction + Personalized Gemini Roadmap
export const predictCareerRole = async (req, res) => {
    const resume = req.file;
    try {
        const { userId } = req.auth();
        const includeRoadmap = req.body?.includeRoadmap !== "false" && req.body?.includeRoadmap !== false;

        let input;
        try {
            input = await extractResumeInput(req);
        } catch (inputErr) {
            return res.status(400).json({ success: false, message: inputErr.message });
        }

        const prediction = await predictCareerFromText(input.resumeText, 3);

        let roadmap = null;
        let roadmapWarning = null;
        if (includeRoadmap && prediction.confidenceStatus !== "insufficient_signal") {
            try {
                roadmap = await generatePersonalizedRoadmapFromPrediction({
                    predictedRole: prediction.predictedRole,
                    extractedSkills: prediction.extractedSkills,
                    missingSkills: prediction.missingSkills,
                    missingRequiredSkills: prediction.missingRequiredSkills,
                    isLowConfidence: prediction.isLowConfidence
                });
            } catch (rmErr) {
                console.warn("Personalized roadmap generation warning:", rmErr.message);
                roadmapWarning = rmErr.message;
            }
        }

        const [saved] = await sql`
            INSERT INTO career_predictions (
                user_id,
                source_type,
                file_name,
                resume_excerpt,
                predicted_role,
                top_predictions,
                confidence_status,
                is_low_confidence,
                extracted_skills,
                matched_skills,
                missing_skills,
                explanation,
                roadmap,
                model_metrics
            ) VALUES (
                ${userId},
                ${input.sourceType},
                ${input.fileName},
                ${input.resumeText.slice(0, 600)},
                ${prediction.predictedRole},
                ${JSON.stringify(prediction.topPredictions || [])}::jsonb,
                ${prediction.confidenceStatus},
                ${Boolean(prediction.isLowConfidence)},
                ${JSON.stringify(prediction.extractedSkills || [])}::jsonb,
                ${JSON.stringify(prediction.matchedSkills || [])}::jsonb,
                ${JSON.stringify(prediction.missingSkills || [])}::jsonb,
                ${prediction.explanation || ""},
                ${roadmap ? JSON.stringify(roadmap) : null}::jsonb,
                ${JSON.stringify(prediction.modelEvaluationSummary || {})}::jsonb
            )
            RETURNING *;
        `;

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'career_ml', 'predict_role', ${JSON.stringify({
                predictionId: saved.id,
                predictedRole: prediction.predictedRole,
                confidenceScore: prediction.confidenceScore,
                isLowConfidence: prediction.isLowConfidence
            })})
        `.catch(() => {});

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({
            success: true,
            id: saved.id,
            prediction,
            roadmap,
            roadmapWarning,
            fileName: input.fileName,
            credits: remainingCredits
        });
    } catch (error) {
        console.error("predictCareerRole error:", error.message);
        res.status(502).json({ success: false, message: error.message });
    } finally {
        if (resume && resume.path && fs.existsSync(resume.path)) {
            fs.unlinkSync(resume.path);
        }
    }
};

export const getCareerPredictions = async (req, res) => {
    try {
        const { userId } = req.auth();
        const predictions = await sql`
            SELECT * FROM career_predictions
            WHERE user_id = ${userId}
            ORDER BY created_at DESC
            LIMIT 25;
        `;
        res.json({ success: true, predictions });
    } catch (error) {
        console.error("getCareerPredictions error:", error.message);
        res.json({ success: false, message: error.message });
    }
};

export const getCareerModelMetricsEndpoint = async (_req, res) => {
    try {
        const metrics = await getCareerModelMetrics();
        res.json({ success: true, metrics });
    } catch (error) {
        console.error("getCareerModelMetrics error:", error.message);
        res.status(503).json({ success: false, message: error.message });
    }
};

export const runComprehensiveResumeAnalysis = async ({
    userId,
    resumeText,
    fileName = null,
    targetRole = "",
    jobDescription = ""
}) => {
    const prompt = `System: You are an Executive Talent Scout, ATS Specialist, and Senior Technical Recruiter.
Extract structured resume entities and evaluate section-wise quality for the following resume${targetRole ? ` targeting the role "${targetRole}"` : ""}.

Resume Text:
${resumeText.slice(0, 10000)}

Return strictly valid JSON with these exact keys:
{
  "summary": "2-3 sentence recruiter overview of the candidate profile",
  "extractedProfile": {
    "skills": ["all technical, tool, framework, and domain skills detected"],
    "education": [
      { "degree": "Degree name", "institution": "University or college", "year": "Year or status", "details": "GPA/focus if mentioned" }
    ],
    "experience": [
      { "role": "Job or internship title", "organization": "Company name", "duration": "Dates or duration", "highlights": ["key achievement or responsibility"] }
    ],
    "projects": [
      { "name": "Project title", "techStack": ["tech 1", "tech 2"], "impactSummary": "1-sentence summary of what was built and impact" }
    ]
  },
  "sectionQuality": [
    { "section": "Summary & Contact", "rating": "Strong | Good | Needs Work | Missing", "score": 0-100, "feedback": "Specific critique" },
    { "section": "Technical Skills", "rating": "Strong | Good | Needs Work | Missing", "score": 0-100, "feedback": "Specific critique" },
    { "section": "Experience & Impact", "rating": "Strong | Good | Needs Work | Missing", "score": 0-100, "feedback": "Specific critique" },
    { "section": "Projects", "rating": "Strong | Good | Needs Work | Missing", "score": 0-100, "feedback": "Specific critique" },
    { "section": "Education", "rating": "Strong | Good | Needs Work | Missing", "score": 0-100, "feedback": "Specific critique" },
    { "section": "Formatting & Clarity", "rating": "Strong | Good | Needs Work | Missing", "score": 0-100, "feedback": "Specific critique" }
  ],
  "strengths": ["4-5 concrete strengths grounded in the resume"],
  "weaknesses": ["3-4 specific gaps, missing metrics, or formatting issues"],
  "experienceQuality": "1-2 sentence evaluation of bullet quantification and action verbs",
  "actionableImprovements": ["5 high-impact, specific bullet rewrites or additions tailored to this resume"]
}
Only output valid JSON.`;

    const aiResponse = await callGeminiAI({
        prompt,
        temperature: 0.25,
        maxTokens: 2000,
        allowPublicFallback: false
    });

    let aiStructured;
    try {
        aiStructured = parseAiJson(aiResponse);
    } catch {
        throw new Error("AI response could not be parsed as structured resume evaluation JSON.");
    }

    const extractedProfile = aiStructured.extractedProfile || {};
    const mergedSkills = Array.from(
        new Set([
            ...extractCanonicalSkills(resumeText),
            ...(Array.isArray(extractedProfile.skills) ? extractedProfile.skills : [])
        ])
    );

    const normalizedProfile = {
        skills: mergedSkills,
        education: Array.isArray(extractedProfile.education) ? extractedProfile.education : [],
        experience: Array.isArray(extractedProfile.experience) ? extractedProfile.experience : [],
        projects: Array.isArray(extractedProfile.projects) ? extractedProfile.projects : []
    };

    // Reuse existing trained Python ML service (kept separate from ATS score)
    let mlPrediction = null;
    let mlWarning = null;
    try {
        mlPrediction = await predictCareerFromText(resumeText, 3);
        await sql`
            INSERT INTO career_predictions (
                user_id, source_type, file_name, resume_excerpt,
                predicted_role, top_predictions, confidence_status, is_low_confidence,
                extracted_skills, matched_skills, missing_skills, explanation, model_metrics
            ) VALUES (
                ${userId}, 'resume_analysis', ${fileName}, ${resumeText.slice(0, 600)},
                ${mlPrediction.predictedRole}, ${JSON.stringify(mlPrediction.topPredictions || [])}::jsonb,
                ${mlPrediction.confidenceStatus}, ${Boolean(mlPrediction.isLowConfidence)},
                ${JSON.stringify(mlPrediction.extractedSkills || [])}::jsonb,
                ${JSON.stringify(mlPrediction.matchedSkills || [])}::jsonb,
                ${JSON.stringify(mlPrediction.missingSkills || [])}::jsonb,
                ${mlPrediction.explanation || ""},
                ${JSON.stringify(mlPrediction.modelEvaluationSummary || {})}::jsonb
            );
        `.catch(() => {});
    } catch (mlErr) {
        mlWarning = mlErr.message;
    }

    // Optional Resume vs. Job Description matching
    let jdMatch = null;
    if (jobDescription && typeof jobDescription === "string" && jobDescription.trim().length > 0) {
        const deterministic = computeDeterministicJobMatch({
            resumeText,
            jobDescription: jobDescription.trim()
        });
        let matchExplanation = `${deterministic.breakdown.matchedSkillCount} of ${deterministic.breakdown.totalJdSkillCount} tracked JD skills and ${deterministic.breakdown.matchedKeywordCount} of ${deterministic.breakdown.totalJdKeywordCount} JD keywords matched.`;
        let keyRecommendations = deterministic.missingSkills.length
            ? [`Add evidence or projects demonstrating: ${deterministic.missingSkills.slice(0, 6).join(", ")}.`]
            : ["Highlight your matched skills with measurable impact metrics in your experience bullets."];

        try {
            const matchAi = await callGeminiAI({
                prompt: `System: You are a Technical Recruiter comparing a resume to a Job Description.
Matched Skills: ${deterministic.matchedSkills.join(", ") || "None"}
Missing Skills: ${deterministic.missingSkills.join(", ") || "None"}
Deterministic Match Score: ${deterministic.matchScore}%

Resume Excerpt:
${resumeText.slice(0, 4500)}

Job Description:
${jobDescription.trim().slice(0, 4500)}

Return JSON only:
{
  "matchExplanation": "2-sentence explanation of alignment and gaps",
  "keyRecommendations": ["3-4 specific resume tailoring actions for this JD"]
}`,
                temperature: 0.2,
                maxTokens: 600,
                allowPublicFallback: false
            });
            const parsedMatchAi = parseAiJson(matchAi);
            if (parsedMatchAi.matchExplanation) matchExplanation = parsedMatchAi.matchExplanation;
            if (Array.isArray(parsedMatchAi.keyRecommendations) && parsedMatchAi.keyRecommendations.length) {
                keyRecommendations = parsedMatchAi.keyRecommendations;
            }
        } catch {
            // Retain deterministic explanation if qualitative AI call fails
        }

        jdMatch = {
            ...deterministic,
            matchExplanation,
            keyRecommendations
        };
    }

    // Compute deterministic explainable ATS score (completely separate from ML probability)
    const atsBreakdown = computeExplainableAtsScore({
        resumeText,
        extractedProfile: normalizedProfile,
        targetRole,
        jdMatch,
        mlPrediction
    });

    const analysis = {
        fileName,
        targetRole: targetRole || null,
        atsScore: atsBreakdown.atsScore,
        atsBreakdown,
        summary: aiStructured.summary || "",
        extractedProfile: normalizedProfile,
        extractedSkills: mergedSkills,
        sectionQuality: Array.isArray(aiStructured.sectionQuality) ? aiStructured.sectionQuality : [],
        strengths: Array.isArray(aiStructured.strengths) ? aiStructured.strengths : [],
        weaknesses: Array.isArray(aiStructured.weaknesses) ? aiStructured.weaknesses : [],
        experienceQuality: aiStructured.experienceQuality || "",
        actionableImprovements: Array.isArray(aiStructured.actionableImprovements)
            ? aiStructured.actionableImprovements
            : [],
        jdMatch
    };

    const [saved] = await sql`
        INSERT INTO career_tracker (user_id, type, title, status, data)
        VALUES (
            ${userId},
            'review',
            ${`Resume Review: ${fileName || targetRole || mlPrediction?.predictedRole || 'General'}`},
            'completed',
            ${JSON.stringify({ ...analysis, mlPrediction })}::jsonb
        )
        RETURNING *;
    `;

    await sql`
        INSERT INTO usage_events (user_id, module, operation, metadata)
        VALUES (${userId}, 'career', 'analyze_resume', ${JSON.stringify({
            reviewId: saved.id,
            fileName,
            atsScore: analysis.atsScore,
            hasJdMatch: Boolean(jdMatch),
            jdMatchScore: jdMatch?.matchScore ?? null,
            mlPredictedRole: mlPrediction?.predictedRole || null
        })})
    `.catch(() => {});

    return {
        id: saved.id,
        savedAt: saved.created_at,
        analysis,
        mlPrediction,
        mlWarning,
        jdMatch
    };
};

// 1. In-depth Explainable Resume Analysis (ATS + Entities + Section Quality + Optional JD Match + ML Role)
export const analyzeResumeDetailed = async (req, res) => {
    const resume = req.file;
    try {
        const { userId } = req.auth();
        const { targetRole = "", jobDescription = "" } = req.body;

        if (!resume && !req.body?.resumeText) {
            return res.status(400).json({ success: false, message: "Please upload a resume (PDF or DOCX)" });
        }

        const input = await extractResumeInput(req);
        const result = await runComprehensiveResumeAnalysis({
            userId,
            resumeText: input.resumeText,
            fileName: input.fileName,
            targetRole,
            jobDescription
        });

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({
            success: true,
            analysis: result.analysis,
            mlPrediction: result.mlPrediction,
            mlWarning: result.mlWarning,
            jdMatch: result.jdMatch,
            id: result.id,
            savedAt: result.savedAt,
            credits: remainingCredits
        });
    } catch (error) {
        console.error("analyzeResumeDetailed error:", error.message);
        res.json({ success: false, message: error.message });
    } finally {
        if (resume && resume.path && fs.existsSync(resume.path)) {
            fs.unlinkSync(resume.path);
        }
    }
};

export const getResumeAnalyses = async (req, res) => {
    try {
        const { userId } = req.auth();
        const reviews = await sql`
            SELECT id, title, status, data, created_at
            FROM career_tracker
            WHERE user_id = ${userId} AND type = 'review'
            ORDER BY created_at DESC
            LIMIT 20;
        `;
        res.json({ success: true, reviews });
    } catch (error) {
        console.error("getResumeAnalyses error:", error.message);
        res.json({ success: false, message: error.message });
    }
};

// 2. Deterministic + AI Job Description Matcher (supports file upload or text)
export const matchJobDescription = async (req, res) => {
    const resume = req.file;
    try {
        const { userId } = req.auth();
        const { jobDescription } = req.body;

        if (!jobDescription || typeof jobDescription !== "string" || !jobDescription.trim()) {
            return res.status(400).json({ success: false, message: "Target job description is required" });
        }

        let input;
        try {
            input = await extractResumeInput(req);
        } catch (inputErr) {
            return res.status(400).json({ success: false, message: inputErr.message });
        }

        const deterministic = computeDeterministicJobMatch({
            resumeText: input.resumeText,
            jobDescription: jobDescription.trim()
        });

        let matchExplanation = `${deterministic.breakdown.matchedSkillCount} of ${deterministic.breakdown.totalJdSkillCount} tracked skills and ${deterministic.breakdown.matchedKeywordCount} of ${deterministic.breakdown.totalJdKeywordCount} JD keywords matched.`;
        let keyRecommendations = deterministic.missingSkills.length
            ? [`Develop and highlight: ${deterministic.missingSkills.slice(0, 6).join(", ")}.`]
            : ["Emphasize your matched skills with measurable impact numbers."];

        try {
            const prompt = `System: You are an ATS Scanner and Hiring Manager.
Compare the candidate's resume with the target job description.
Deterministic Skill & Keyword Metrics:
- Match Score: ${deterministic.matchScore}% (${deterministic.scoreFormula})
- Matched Skills: ${deterministic.matchedSkills.join(", ") || "None"}
- Missing Skills: ${deterministic.missingSkills.join(", ") || "None"}

Candidate Resume:
${input.resumeText.slice(0, 6000)}

---
Target Job Description:
${jobDescription.slice(0, 6000)}

Return JSON only:
{
  "matchExplanation": "2-3 sentences explaining alignment and critical gaps",
  "keyRecommendations": ["3-5 specific adjustments to customize this resume for the job"]
}`;

            const response = await callGeminiAI({
                prompt,
                temperature: 0.2,
                maxTokens: 900,
                allowPublicFallback: false
            });

            const parsedAi = parseAiJson(response);
            if (parsedAi.matchExplanation) matchExplanation = parsedAi.matchExplanation;
            if (Array.isArray(parsedAi.keyRecommendations) && parsedAi.keyRecommendations.length) {
                keyRecommendations = parsedAi.keyRecommendations;
            }
        } catch (aiErr) {
            console.warn("matchJobDescription qualitative AI warning:", aiErr.message);
        }

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'career', 'match_job', ${JSON.stringify({
                matchScore: deterministic.matchScore,
                matchedSkills: deterministic.matchedSkills.length,
                missingSkills: deterministic.missingSkills.length
            })})
        `.catch(() => {});

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({
            success: true,
            match: {
                ...deterministic,
                matchExplanation,
                keyRecommendations
            },
            credits: remainingCredits
        });
    } catch (error) {
        console.error("matchJobDescription error:", error.message);
        res.json({ success: false, message: error.message });
    } finally {
        if (resume && resume.path && fs.existsSync(resume.path)) {
            fs.unlinkSync(resume.path);
        }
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
