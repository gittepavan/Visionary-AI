import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROLE_REQUIREMENTS_PATH = path.resolve(__dirname, "../../ml-service/data/role_skill_requirements.json");

let cachedRoleRequirements = null;

export const getRoleRequirements = () => {
    if (cachedRoleRequirements) return cachedRoleRequirements;
    try {
        const raw = fs.readFileSync(ROLE_REQUIREMENTS_PATH, "utf8");
        cachedRoleRequirements = JSON.parse(raw);
    } catch {
        cachedRoleRequirements = { roles: {}, skill_aliases: {} };
    }
    return cachedRoleRequirements;
};

const ACTION_VERBS = [
    "architected", "automated", "built", "created", "delivered", "designed",
    "developed", "deployed", "engineered", "enhanced", "established", "implemented",
    "improved", "integrated", "launched", "led", "managed", "migrated", "optimized",
    "reduced", "refactored", "scaled", "shipped", "streamlined", "tested", "validated"
];

const STOP_WORDS = new Set([
    "about", "above", "across", "after", "against", "along", "also", "among", "and",
    "another", "any", "are", "around", "because", "been", "before", "being", "below",
    "between", "both", "build", "building", "business", "candidate", "company", "core",
    "could", "data", "degree", "deliver", "delivered", "description", "design", "detail",
    "develop", "developer", "development", "education", "engineer", "engineering",
    "ensure", "environment", "equivalent", "experience", "experienced", "familiar",
    "features", "following", "from", "full", "good", "great", "have", "having", "high",
    "include", "including", "industry", "into", "job", "junior", "knowledge", "large",
    "level", "like", "looking", "maintain", "make", "making", "mid", "more", "most",
    "must", "need", "needs", "nice", "other", "our", "over", "part", "plus", "position",
    "preferred", "problem", "product", "production", "project", "projects", "quality",
    "related", "reliable", "required", "requirements", "responsibilities", "role",
    "scalable", "scale", "seeking", "senior", "service", "services", "should", "skill",
    "skills", "software", "solution", "solutions", "solving", "stack", "strong",
    "summary", "support", "system", "systems", "team", "teams", "technical", "technology",
    "technologies", "that", "their", "them", "then", "there", "these", "they", "this",
    "through", "time", "tools", "using", "various", "very", "well", "what", "when",
    "where", "which", "while", "will", "with", "within", "work", "working", "would",
    "years", "year", "your"
]);

const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Extract canonical technical and domain skills from text using shared skill_aliases.
 */
export const extractCanonicalSkills = (text = "") => {
    if (!text || typeof text !== "string") return [];
    const { skill_aliases: aliases = {} } = getRoleRequirements();
    const padded = ` ${text.toLowerCase()} `;
    const found = [];

    for (const [canonical, terms] of Object.entries(aliases)) {
        for (const term of terms) {
            const escaped = escapeRegExp(term.toLowerCase());
            const regex = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i");
            if (regex.test(padded)) {
                found.push(canonical);
                break;
            }
        }
    }

    return Array.from(new Set(found)).sort();
};

const extractSignificantKeywords = (text = "", limit = 25) => {
    if (!text || typeof text !== "string") return [];
    const tokens = text
        .toLowerCase()
        .replace(/[^a-z0-9+#.\s/-]/g, " ")
        .split(/\s+/)
        .map((t) => t.replace(/^[./-]+|[./-]+$/g, ""))
        .filter((t) => t.length >= 3 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));

    const freq = new Map();
    for (const tok of tokens) {
        freq.set(tok, (freq.get(tok) || 0) + 1);
    }

    return Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([word]) => word);
};

/**
 * Compute deterministic, fully explainable ATS score (0-100) across 5 weighted pillars.
 * Completely independent from ML role probabilities.
 */
export const computeExplainableAtsScore = ({
    resumeText = "",
    extractedProfile = {},
    targetRole = "",
    jdMatch = null,
    mlPrediction = null
}) => {
    const text = String(resumeText || "");
    const lower = text.toLowerCase();
    const words = text.trim().split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    // 1. Section Completeness (25 pts)
    const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text);
    const hasPhoneOrLink = /(\+?\d[\d\s\-()]{7,}\d|linkedin\.com|github\.com|portfolio)/i.test(text);
    const contactPts = (hasEmail ? 3 : 0) + (hasPhoneOrLink ? 2 : 0);

    const hasSummary = /\b(summary|objective|profile|about me)\b/i.test(text) || words.length > 40;
    const summaryPts = hasSummary ? 5 : 0;

    const skillsList = Array.from(
        new Set([
            ...extractCanonicalSkills(text),
            ...(Array.isArray(extractedProfile.skills) ? extractedProfile.skills : [])
        ])
    );
    const skillsPts = skillsList.length >= 5 ? 5 : skillsList.length >= 2 ? 3 : 0;

    const expCount = Array.isArray(extractedProfile.experience) ? extractedProfile.experience.length : 0;
    const projCount = Array.isArray(extractedProfile.projects) ? extractedProfile.projects.length : 0;
    const hasExpOrProjHeading = /\b(experience|employment|work history|projects|internship)\b/i.test(text);
    const expSectionPts = expCount > 0 || projCount > 0 || hasExpOrProjHeading ? 5 : 0;

    const eduCount = Array.isArray(extractedProfile.education) ? extractedProfile.education.length : 0;
    const hasEduHeading = /\b(education|b\.tech|b\.e\.|b\.sc|m\.tech|m\.sc|bachelor|master|university|college)\b/i.test(text);
    const eduPts = eduCount > 0 || hasEduHeading ? 5 : 0;

    const sectionScore = contactPts + summaryPts + skillsPts + expSectionPts + eduPts;
    const sectionMissing = [];
    if (!hasEmail) sectionMissing.push("Email address");
    if (!hasPhoneOrLink) sectionMissing.push("Phone or LinkedIn/GitHub link");
    if (!skillsPts) sectionMissing.push("Dedicated technical skills section");
    if (!expSectionPts) sectionMissing.push("Work experience or projects section");
    if (!eduPts) sectionMissing.push("Education section");

    // 2. Quantified Impact & Action Verbs (25 pts)
    const metricMatches = text.match(/\b\d+(?:\.\d+)?\s*(?:%|x|k\+?|m\+?|ms|sec|seconds|minutes|hours|users|requests|rps|clients|projects)\b|\$\s*\d[\d,]*/gi) || [];
    const metricsCount = metricMatches.length;
    const metricPts = Math.min(15, metricsCount * 3);

    const foundVerbs = ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, "i").test(lower));
    const verbPts = Math.min(10, Math.round(foundVerbs.length * 1.5));
    const impactScore = metricPts + verbPts;

    // 3. Technical Skill Density & Target Alignment (25 pts)
    let skillAlignmentScore = 0;
    let alignmentNote = "";
    if (jdMatch && typeof jdMatch.matchScore === "number") {
        skillAlignmentScore = Math.round((jdMatch.matchScore / 100) * 25);
        alignmentNote = `Aligned directly to Job Description match (${jdMatch.matchScore}%).`;
    } else if (targetRole && targetRole.trim()) {
        const { roles = {} } = getRoleRequirements();
        const roleKey = Object.keys(roles).find(
            (r) => r.toLowerCase() === targetRole.trim().toLowerCase() ||
                   r.toLowerCase().includes(targetRole.trim().toLowerCase()) ||
                   targetRole.trim().toLowerCase().includes(r.toLowerCase())
        );
        if (roleKey) {
            const reqSkills = roles[roleKey].required_skills || [];
            const lowerSkills = new Set(skillsList.map((s) => s.toLowerCase()));
            const matched = reqSkills.filter((s) => lowerSkills.has(s.toLowerCase()));
            const ratio = reqSkills.length ? matched.length / reqSkills.length : 0;
            skillAlignmentScore = Math.min(25, Math.round(ratio * 20) + Math.min(5, skillsList.length));
            alignmentNote = `Matched ${matched.length}/${reqSkills.length} required skills for ${roleKey}.`;
        } else {
            const roleTokens = extractSignificantKeywords(targetRole, 6);
            const tokHits = roleTokens.filter((t) => lower.includes(t)).length;
            const roleBonus = roleTokens.length ? Math.round((tokHits / roleTokens.length) * 10) : 5;
            skillAlignmentScore = Math.min(25, Math.min(15, skillsList.length * 2) + roleBonus);
            alignmentNote = `${skillsList.length} canonical skills detected; ${tokHits}/${roleTokens.length || 1} target role keywords matched.`;
        }
    } else {
        const densityPts = Math.min(18, skillsList.length * 2);
        const coverageBonus = mlPrediction?.requiredCoveragePct
            ? Math.min(7, Math.round((mlPrediction.requiredCoveragePct / 100) * 7))
            : Math.min(7, skillsList.length >= 6 ? 7 : skillsList.length);
        skillAlignmentScore = densityPts + coverageBonus;
        alignmentNote = `${skillsList.length} verified skills detected${mlPrediction?.predictedRole ? ` (benchmarked against ${mlPrediction.predictedRole} core skills)` : ""}.`;
    }

    // 4. Readability, Length & Formatting (15 pts)
    let lengthPts = 0;
    if (wordCount >= 280 && wordCount <= 950) {
        lengthPts = 10;
    } else if (wordCount >= 150 && wordCount < 280) {
        lengthPts = 7;
    } else if (wordCount > 950 && wordCount <= 1400) {
        lengthPts = 8;
    } else if (wordCount >= 60) {
        lengthPts = 4;
    } else {
        lengthPts = 2;
    }
    const bulletMatches = text.match(/(?:^|\n)\s*(?:[•\-*]|\d+\.)\s+/g) || [];
    const bulletPts = bulletMatches.length >= 4 ? 5 : bulletMatches.length >= 1 ? 3 : 1;
    const formattingScore = lengthPts + bulletPts;

    // 5. Experience & Project Substance (10 pts)
    const expPts = expCount >= 2 ? 4 : expCount === 1 ? 3 : (hasExpOrProjHeading ? 2 : 0);
    const projPts = projCount >= 2 ? 4 : projCount === 1 ? 3 : (/\bproject/i.test(text) ? 2 : 0);
    const eduSubPts = eduCount >= 1 || eduPts > 0 ? 2 : 0;
    const substanceScore = Math.min(10, expPts + projPts + eduSubPts);

    const totalScore = Math.max(
        0,
        Math.min(100, sectionScore + impactScore + skillAlignmentScore + formattingScore + substanceScore)
    );

    const pillars = [
        {
            id: "sections",
            label: "Section Completeness",
            score: sectionScore,
            maxScore: 25,
            explanation: `Contact (${contactPts}/5), Summary (${summaryPts}/5), Skills (${skillsPts}/5), Experience/Projects (${expSectionPts}/5), Education (${eduPts}/5).`,
            missingSignals: sectionMissing
        },
        {
            id: "impact",
            label: "Quantified Impact & Action Verbs",
            score: impactScore,
            maxScore: 25,
            explanation: `${metricsCount} quantified metrics (${metricPts}/15 pts) and ${foundVerbs.length} strong action verbs (${verbPts}/10 pts).`,
            signalsFound: metricMatches.slice(0, 5)
        },
        {
            id: "skills",
            label: "Skill Density & Role Alignment",
            score: skillAlignmentScore,
            maxScore: 25,
            explanation: alignmentNote,
            signalsFound: skillsList.slice(0, 8)
        },
        {
            id: "formatting",
            label: "Length & ATS Readability",
            score: formattingScore,
            maxScore: 15,
            explanation: `${wordCount} words (${lengthPts}/10 pts; optimal 280-950 words) and ${bulletMatches.length} structured bullet items (${bulletPts}/5 pts).`
        },
        {
            id: "substance",
            label: "Experience & Project Depth",
            score: substanceScore,
            maxScore: 10,
            explanation: `${expCount} experience entries, ${projCount} projects, and ${eduCount || (eduPts > 0 ? 1 : 0)} education records extracted.`
        }
    ];

    return {
        atsScore: totalScore,
        scoringMethod: "Deterministic 5-Pillar Weighted ATS Rubric (100 pts total)",
        formulaSummary: "ATS Score = Section Completeness (25) + Quantified Impact & Action Verbs (25) + Skill Alignment (25) + Readability & Formatting (15) + Experience/Project Depth (10)",
        wordCount,
        metricsCount,
        actionVerbsFound: foundVerbs.slice(0, 10),
        canonicalSkills: skillsList,
        pillars
    };
};

/**
 * Deterministic Resume-to-Job-Description matching with explicit formula transparency.
 */
export const computeDeterministicJobMatch = ({ resumeText = "", jobDescription = "" }) => {
    const resumeSkills = extractCanonicalSkills(resumeText);
    const jdSkills = extractCanonicalSkills(jobDescription);
    const resumeSkillSet = new Set(resumeSkills.map((s) => s.toLowerCase()));

    const matchedSkills = jdSkills.filter((s) => resumeSkillSet.has(s.toLowerCase()));
    const missingSkills = jdSkills.filter((s) => !resumeSkillSet.has(s.toLowerCase()));

    const resumeLower = resumeText.toLowerCase();
    const jdKeywords = extractSignificantKeywords(jobDescription, 24);
    const matchedKeywords = jdKeywords.filter((kw) => resumeLower.includes(kw));
    const missingKeywords = jdKeywords.filter((kw) => !resumeLower.includes(kw));

    const skillMatchPct = jdSkills.length > 0
        ? Math.round((matchedSkills.length / jdSkills.length) * 100)
        : Math.round((matchedKeywords.length / Math.max(1, jdKeywords.length)) * 100);

    const keywordOverlapPct = jdKeywords.length > 0
        ? Math.round((matchedKeywords.length / jdKeywords.length) * 100)
        : 0;

    const matchScore = Math.max(
        0,
        Math.min(100, Math.round(0.65 * skillMatchPct + 0.35 * keywordOverlapPct))
    );

    const experienceMatch =
        matchScore >= 75 ? "Strong" : matchScore >= 45 ? "Moderate" : "Growth Needed";

    return {
        matchScore,
        estimatedMatchScore: matchScore,
        experienceMatch,
        matchedSkills,
        missingSkills,
        matchedKeywords: matchedKeywords.slice(0, 12),
        missingKeywords: missingKeywords.slice(0, 12),
        breakdown: {
            skillMatchPct,
            keywordOverlapPct,
            matchedSkillCount: matchedSkills.length,
            totalJdSkillCount: jdSkills.length,
            matchedKeywordCount: matchedKeywords.length,
            totalJdKeywordCount: jdKeywords.length
        },
        scoreFormula: jdSkills.length > 0
            ? `Match Score = 65% Skill Match (${matchedSkills.length}/${jdSkills.length} = ${skillMatchPct}%) + 35% Keyword Overlap (${matchedKeywords.length}/${jdKeywords.length} = ${keywordOverlapPct}%)`
            : `Match Score = Keyword Overlap (${matchedKeywords.length}/${jdKeywords.length} = ${keywordOverlapPct}%)`
    };
};
