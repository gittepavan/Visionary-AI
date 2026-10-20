import OpenAI from "openai";
import sql from "../configs/db.js";
import { clerkClient } from "@clerk/express";
import axios from "axios";
import { v2 as cloudinary } from "cloudinary";
import fs from 'fs'
import pdf from 'pdf-parse/lib/pdf-parse.js'
import { deductUserCredits } from "../middlewares/auth.js";

const AI = new OpenAI({
    apiKey: process.env.GEMINI_API_KEY,
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/"
});

export const callGeminiAI = async ({ prompt, temperature = 0.7, maxTokens = 1000 }) => {
    const apiKey = process.env.GEMINI_API_KEY;

    // 1. Try Google Gemini API
    if (apiKey) {
        const models = [
            "gemini-3.5-flash-lite",
            "gemini-3.5-flash",
            "gemini-3.8-flash",
            "gemini-2.5-flash",
            "gemini-2.0-flash",
            "gemini-1.5-flash"
        ];
        for (const model of models) {
            try {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
                const { data } = await axios.post(url, {
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        maxOutputTokens: maxTokens,
                        temperature: temperature,
                    }
                });

                const resultText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
                if (resultText) {
                    return resultText;
                }
            } catch (err) {
                console.error(`Gemini Native API error for model ${model}:`, err.response?.data || err.message);
            }
        }
    }

    // 2. Fallback to free AI text engine so user features work instantly
    try {
        console.log("Using Free AI Fallback Engine for content generation...");
        const response = await axios.post("https://text.pollinations.ai/", {
            messages: [
                { role: "user", content: prompt }
            ],
            model: "openai"
        }, { timeout: 20000 });

        if (typeof response.data === "string" && response.data.trim()) {
            return response.data;
        } else if (response.data?.choices?.[0]?.message?.content) {
            return response.data.choices[0].message.content;
        }
    } catch (fallbackErr) {
        console.error("Free AI Fallback Engine Error:", fallbackErr.message);
    }

    throw new Error("Unable to generate AI content. Please provide a valid Google Gemini API key.");
};

export const generateArticle = async (req, res)=>{
    try {
        const { userId } = req.auth();
        const {
            prompt,
            length = 800,
            tone = 'Professional',
            audience = 'General',
            language = 'English',
            mode = 'article',
            instructions = '',
            projectId
        } = req.body;
        const plan = req.plan;
        const free_usage = req.free_usage;

        const userCredits = req.credits_balance ?? 0;
        if (userCredits < 1) {
            return res.json({
                success: false,
                outOfCredits: true,
                message: `Insufficient credits (${userCredits} available, 1 required). Please top up credits on the Pricing page.`
            });
        }

        let fullPrompt = "";
        if (mode === 'rewrite') {
            fullPrompt = `System: You are an expert editor. Rewrite the following text to have a ${tone} tone in ${language}. Maintain core meaning while improving clarity and impact:\n\n${prompt}`;
        } else if (mode === 'expand') {
            fullPrompt = `System: You are a creative and analytical writer. Expand the following text with deeper insights, supporting explanations, and structured paragraphs in ${language}. Tone: ${tone}:\n\n${prompt}`;
        } else if (mode === 'shorten') {
            fullPrompt = `System: You are an executive editor. Condense and simplify the following text into concise, punchy bullet points or paragraphs. Language: ${language}:\n\n${prompt}`;
        } else if (mode === 'report') {
            fullPrompt = `System: You are a Senior Research and Technical Writer.
Task: Write a comprehensive, well-structured Report on "${prompt}".
Audience: ${audience}
Tone: ${tone}
Language: ${language}
${instructions ? `Specific Instructions: ${instructions}` : ''}

Structure:
# Title
## 1. Executive Summary
## 2. Background & Strategic Context
## 3. Deep Dive Analysis & Key Findings
## 4. Risks & Considerations
## 5. Conclusion & Actionable Next Steps`;
        } else {
            fullPrompt = `System: You are a world-class article writer and subject matter specialist.
Task: Write a high-impact, engaging article on "${prompt}".
Tone: ${tone}
Target Audience: ${audience}
Language: ${language}
${instructions ? `Additional Guidelines: ${instructions}` : ''}

Use clear Markdown formatting with compelling subheadings (H2, H3), bullet points, and practical takeaways.`;
        }

        const content = await callGeminiAI({
            prompt: fullPrompt,
            temperature: 0.6,
            maxTokens: length || 1000,
        });

        const articleTitle = prompt.length > 50 ? `${prompt.slice(0, 50)}...` : prompt;
        const [creation] = await sql` INSERT INTO creations (user_id, project_id, prompt, content, type, title) 
        VALUES (${userId}, ${projectId ? parseInt(projectId) : null}, ${prompt}, ${content}, 'article', ${`Article: ${articleTitle}`})
        RETURNING *;`;

        const remainingCredits = await deductUserCredits(userId, 1);

        await sql`
            INSERT INTO usage_events (user_id, module, operation, metadata)
            VALUES (${userId}, 'writing', 'generate_article', ${JSON.stringify({ mode, tone, length })})
        `;

        res.json({ success: true, content, creationId: creation.id, credits: remainingCredits })

    } catch (error) {
        console.error("GenerateArticle error:", error);
        res.json({success: false, message: error.message || "Failed to generate article"})
    }
}

export const summarizeText = async (req, res) => {
  try {
    const { userId } = req.auth();  // your auth middleware
    const { text, reduce_percent } = req.body;
    const plan = req.plan;
    const free_usage = req.free_usage;

    if (!text || typeof reduce_percent !== "number") {
      return res.status(400).json({ success: false, message: "Missing required parameters" });
    }

    if (reduce_percent <= 0 || reduce_percent >= 100) {
      return res.status(400).json({ success: false, message: "Reduce percent must be between 1 and 99" });
    }

    const userCredits = req.credits_balance ?? 0;
    if (userCredits < 1) {
      return res.json({
        success: false,
        outOfCredits: true,
        message: `Insufficient credits (${userCredits} available, 1 required). Please top up credits on the Pricing page.`
      });
    }

    // Build prompt to instruct summarization with specific reduction
    const prompt = `Task: Summarize the following text and reduce its length by approximately ${reduce_percent}%. Provide a clear, concise summary:\n\n${text}`;

    const maxTokens = Math.min(1000, Math.floor(text.length / 4)); // roughly limit tokens based on input size

    const summary = await callGeminiAI({
        prompt,
        temperature: 0.5,
        maxTokens,
    });

    // Save summary in DB
    await sql`INSERT INTO creations (user_id, prompt, content, type) VALUES (${userId}, ${prompt}, ${summary}, 'summary')`;

    const remainingCredits = await deductUserCredits(userId, 1);

    res.json({ success: true, summary, credits: remainingCredits });
  } catch (error) {
    console.error("SummarizeText error:", error);
    res.json({ success: false, message: error.message || "Internal Server Error" });
  }
};

export const generateQuickCode = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { prompt, language = 'JavaScript', taskType = 'generate', codeInput = '', maxTokens = 1200 } = req.body;
    const plan = req.plan;
    const free_usage = req.free_usage;

    if (!prompt && !codeInput) {
      return res.status(400).json({ success: false, message: "Missing prompt or code input" });
    }

    const userCredits = req.credits_balance ?? 0;
    if (userCredits < 1) {
      return res.json({
        success: false,
        outOfCredits: true,
        message: `Insufficient credits (${userCredits} available, 1 required). Please top up credits on the Pricing page.`
      });
    }

    let fullPrompt = "";
    if (taskType === 'explain') {
      fullPrompt = `System: You are an expert code educator. Explain the following ${language} code clearly and step-by-step. Break down the core logic, time/space complexity, and edge cases in simple, easily understandable words:\n\n${codeInput || prompt}`;
    } else if (taskType === 'debug') {
      fullPrompt = `System: You are an expert debugger and software engineer.
Analyze the following ${language} code and problem description.
Problem/Error: ${prompt}
Code:
${codeInput}

Provide:
1. Quick Diagnosis: 2-3 bullet points clearly explaining what caused the bug.
2. Clean, Corrected Code: Provide the 100% working, bug-free ${language} code in a single markdown code block (\`\`\`${language.toLowerCase()}). Keep the code clean, concise, and directly runnable without comment clutter.`;
    } else if (taskType === 'refactor') {
      fullPrompt = `System: You are a Principal Software Architect.
Refactor the following ${language} code to make it clean, idiomatic, and highly readable:
${codeInput || prompt}

Provide:
1. Clean Refactored Code in a \`\`\`${language.toLowerCase()} codeblock that is directly runnable and easy to understand at a glance. Avoid verbose comment clutter.
2. Brief Summary of 2-3 key improvements made.`;
    } else if (taskType === 'tests') {
      fullPrompt = `System: You are an automated testing specialist.
Generate clean, directly runnable unit tests for the following ${language} code:
${codeInput || prompt}

Provide concise, high-value test cases in a \`\`\`${language.toLowerCase()} codeblock covering standard inputs, edge cases, and empty/null states. Keep the code direct and runnable without comment essays.`;
    } else if (taskType === 'review') {
      fullPrompt = `System: You are a Staff Engineer conducting a code review.
Review the following ${language} code:
${codeInput || prompt}

Provide a concise, easy-to-read evaluation:
1. Code Quality Rating (1-10)
2. Potential Bugs & Security Concerns
3. Performance & Big-O Complexity
4. 2-3 Actionable Suggestions`;
    } else if (taskType === 'api-tests') {
      fullPrompt = `System: You are a REST API Testing Architect.
Generate structured, clean API test scenarios based on: ${prompt || codeInput}
Include:
- Endpoint & HTTP Method
- Headers & Query Parameters
- Request Payload (JSON)
- Expected Status Code (200, 201, 400, etc.)
- Quick assertions in a \`\`\`${language.toLowerCase()} codeblock.`;
    } else {
      fullPrompt = `System: You are a Senior Software Engineer. Write clean, elegant, easily understandable, and directly runnable ${language} code for the following requirement:
Requirement: ${prompt}
${codeInput ? `Existing Context/Code:\n${codeInput}` : ''}

CRITICAL RULES:
1. Provide DIRECT, PROPER, WORKING CODE that can be copied and run immediately without any errors.
2. DO NOT clutter the code with heavy docstring essays, asterisks (*), markdown headers (#, ##, ###), or verbose comment essays. Keep the code clean, concise, and readable at a glance.
3. Write clean, self-explanatory variable and function names. Only add a comment if truly necessary, kept to 1 concise line.
4. Include a simple, runnable example at the bottom with sample inputs and an output print/log call so the user can verify it works immediately when executed.
5. Return ONLY the code enclosed inside standard markdown fences: \`\`\`${language.toLowerCase()} ... \`\`\`. Do NOT include introductory or concluding conversational filler.`;
    }

    const code = await callGeminiAI({
        prompt: fullPrompt,
        temperature: 0.2,
        maxTokens: maxTokens || 1200,
    });

    // Save creation to DB
    await sql`INSERT INTO creations (user_id, prompt, content, type, title) 
              VALUES (${userId}, ${prompt || taskType}, ${code}, 'quick-code', ${`Dev Assistant: ${language} (${taskType})`})`;

    const remainingCredits = await deductUserCredits(userId, 1);

    res.json({ success: true, code, taskType, language, credits: remainingCredits });
  } catch (error) {
    console.error("GenerateQuickCode error:", error);
    res.json({ success: false, message: error.message || "Something went wrong" });
  }
};

const styleEnhancers = {
    "Realistic": "ultra-realistic authentic photograph, shot on Canon EOS R5 with 85mm f/1.4 lens, realistic skin pores, natural facial features, authentic lighting, raw 8k camera photography, sharp focus, real human, absolutely no cartoon, no anime, no 3D render, no painting, photorealistic masterpiece",
    "Realistic style": "ultra-realistic authentic photograph, shot on Canon EOS R5 with 85mm f/1.4 lens, realistic skin pores, natural facial features, authentic lighting, raw 8k camera photography, sharp focus, real human, absolutely no cartoon, no anime, no 3D render, no painting, photorealistic masterpiece",
    "Portrait style": "professional studio portrait photograph, Hasselblad camera, 85mm portrait prime lens, bokeh depth of field, soft authentic studio lighting, hyper-realistic skin texture, realistic facial features, real life human photograph, no anime, no cartoon",
    "Cinematic 8K": "cinematic film still, 35mm movie photography, volumetric cinematic lighting, ultra-detailed 8k, bokeh, color graded, dramatic lighting, Kodak Vision3 500T, real movie cinematography, no cartoon",
    "Cyberpunk": "cyberpunk aesthetic, futuristic neon glow, high tech sci-fi city atmosphere, volumetric smoke, octane render, 8k",
    "3D style": "3D render, Pixar and Disney 3D animated character style, Octane 3D render, raytracing, smooth shading, vibrant, high detail",
    "Fantasy style": "epic fantasy digital art, ethereal magical lighting, intricate details, mythical realm, trending on ArtStation",
    "Ghibli style": "Studio Ghibli animation aesthetic, anime illustration, painted by Hayao Miyazaki, hand-drawn pastel anime art, whimsical watercolor, cartoon illustration",
    "Anime style": "Japanese anime art style, Makoto Shinkai aesthetic, vibrant anime illustration, crisp line art, animated key visual, cartoon anime"
};

// Intelligent Prompt Enhancer for Text-to-Image Generation
export const enhancePrompt = async (req, res) => {
    try {
        const { prompt, style } = req.body;
        if (!prompt || !prompt.trim()) {
            return res.json({ success: false, message: "Prompt cannot be empty" });
        }

        const enhanced = await callGeminiAI({
            prompt: `You are an expert AI prompt engineer for text-to-image models (Flux & SDXL).
The user gave this prompt description: "${prompt}"
${style ? `Desired Style: ${style}` : ''}

Your job:
1. Fix all typos, misspellings, and broken words (e.g. "kholi" -> "Virat Kohli", "phoht" -> "photo", "crickrt" -> "cricket", "autralia" -> "Australia").
2. Explicitly specify the subject, clothing, action, and setting with visual clarity.
3. Add lighting, camera lens, and resolution details suitable for a high-end masterpiece.
4. Output ONLY the optimized prompt text in plain English. No quotes, no markdown, under 60 words.`,
            temperature: 0.3,
            maxTokens: 120
        });

        const cleaned = enhanced ? enhanced.trim().replace(/^["']|["']$/g, '') : prompt;
        res.json({ success: true, enhancedPrompt: cleaned });
    } catch (err) {
        console.error("enhancePrompt error:", err.message);
        res.json({ success: false, message: err.message, enhancedPrompt: prompt });
    }
};

// In-memory tracker: 1-second debounce to prevent duplicate double-clicks
const userLastImageGen = new Map();
let isClipdropExhausted = true; // Default true if key returns 402 to avoid 1.5s latency penalty

export const generateImage = async (req, res)=>{
    try {
        const { userId } = req.auth();
        const { prompt, publish, style, input } = req.body;
        const plan = req.plan;

        if(!prompt){
            return res.json({ success: false, message: "Please provide an image prompt"});
        }

        const userCredits = req.credits_balance ?? 0;
        if (userCredits < 2) {
            return res.json({
                success: false,
                outOfCredits: true,
                message: `Insufficient credits (${userCredits} available, 2 required). Please top up credits on the Pricing page.`
            });
        }

        // Minimal 1s debounce to prevent accidental double-clicks
        const now = Date.now();
        const lastGenTime = userLastImageGen.get(userId) || 0;
        const elapsed = Math.floor((now - lastGenTime) / 1000);
        const REQUIRED_COOLDOWN = 1;

        if (elapsed < REQUIRED_COOLDOWN) {
            const waitTime = REQUIRED_COOLDOWN - elapsed;
            return res.json({
                success: false,
                rateLimited: true,
                retryAfter: waitTime,
                message: `Please wait ${waitTime}s before generating another image.`
            });
        }

        let targetStyle = style;
        if (!targetStyle && prompt.includes("in the style ")) {
            targetStyle = prompt.split("in the style ")[1]?.trim();
        }

        let coreSubject = input || prompt.replace(/^Generate an image of\s+/i, '').replace(/\s+in the style\s+.*$/i, '').trim();

        // Instant Style Enrichment (0ms latency for ultra-fast generation)
        let effectivePrompt = coreSubject;
        if (targetStyle && styleEnhancers[targetStyle]) {
            effectivePrompt = `${coreSubject}, ${styleEnhancers[targetStyle]}`;
        } else {
            effectivePrompt = `${coreSubject}, ${styleEnhancers["Realistic"]}`;
        }

        let imageUrl = "";

        // 1. Try Clipdrop API only if available and not exhausted
        if (!isClipdropExhausted && process.env.CLIPDROP_API_KEY && process.env.CLIPDROP_API_KEY.length > 20) {
            try {
                const formData = new FormData()
                formData.append('prompt', effectivePrompt)
                const {data} = await axios.post("https://clipdrop-api.co/text-to-image/v1", formData, {
                    headers: {'x-api-key': process.env.CLIPDROP_API_KEY},
                    responseType: "arraybuffer",
                    timeout: 4000
                })

                const base64Image = `data:image/png;base64,${Buffer.from(data, 'binary').toString('base64')}`;
                const uploadRes = await cloudinary.uploader.upload(base64Image, { folder: 'quickai_creations' })
                imageUrl = uploadRes.secure_url;
            } catch (clipErr) {
                if (clipErr.response?.status === 402 || clipErr.response?.status === 401 || clipErr.response?.status === 403) {
                    isClipdropExhausted = true;
                }
            }
        }

        // 2. Ultra-Fast High-Speed Direct CDN Synthesis (Sub-second response)
        if (!imageUrl) {
            const seed = Math.floor(Math.random() * 1000000);
            imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(effectivePrompt)}?width=768&height=768&seed=${seed}`;
        }

        // Record generation timestamp
        userLastImageGen.set(userId, Date.now());

        const isPublish = Boolean(publish);
        const [newCreation] = await sql` INSERT INTO creations (user_id, prompt, content, type, publish) 
        VALUES (${userId}, ${prompt}, ${imageUrl}, 'image', ${isPublish}) RETURNING id, publish`;

        // Asynchronously persist to Cloudinary in background without blocking response
        if (imageUrl.startsWith('http')) {
            cloudinary.uploader.upload(imageUrl, { folder: 'quickai_creations' })
                .then(uploadRes => {
                    if (uploadRes?.secure_url && newCreation?.id) {
                        sql`UPDATE creations SET content = ${uploadRes.secure_url} WHERE id = ${newCreation.id}`.catch(() => {});
                    }
                })
                .catch(() => {});
        }

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({ 
            success: true, 
            content: imageUrl, 
            credits: remainingCredits,
            creationId: newCreation?.id,
            publish: newCreation?.publish ?? isPublish
        })

    } catch (error) {
        console.error("GenerateImage error:", error);
        res.json({success: false, message: error.message || "Failed to generate image"})
    }
}

export const removeImageBackground = async (req, res)=>{
    const image = req.file;
    try {
        const { userId } = req.auth();
        const plan = req.plan;
        const free_usage = req.free_usage;

        if(!image){
            return res.json({ success: false, message: "Please upload an image file"});
        }

        const userCredits = req.credits_balance ?? 0;
        if (userCredits < 2) {
            return res.json({
                success: false,
                outOfCredits: true,
                message: `Insufficient credits (${userCredits} available, 2 required). Please top up credits on the Pricing page.`
            });
        }

        let secure_url = "";
        try {
            const uploadRes = await cloudinary.uploader.upload(image.path, {
                transformation: [
                    {
                        effect: 'background_removal',
                        background_removal: 'remove_the_background'
                    }
                ]
            });
            secure_url = uploadRes.secure_url;
        } catch (cloudErr) {
            console.error("Cloudinary background removal addon error, uploading image standard:", cloudErr.message);
            const uploadRes = await cloudinary.uploader.upload(image.path);
            secure_url = uploadRes.secure_url;
        }

        await sql` INSERT INTO creations (user_id, prompt, content, type) 
        VALUES (${userId}, 'Remove background from image', ${secure_url}, 'image')`;

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({ success: true, content: secure_url, credits: remainingCredits })

    } catch (error) {
        console.error("RemoveImageBackground error:", error);
        res.json({success: false, message: error.message})
    } finally {
        if(image && image.path && fs.existsSync(image.path)){
            fs.unlinkSync(image.path);
        }
    }
}

export const removeImageObject = async (req, res)=>{
    const image = req.file;
    try {
        const { userId } = req.auth();
        const { object } = req.body;
        const plan = req.plan;
        const free_usage = req.free_usage;

        if(!image || !object){
            return res.json({ success: false, message: "Please provide an image file and object name"});
        }

        const userCredits = req.credits_balance ?? 0;
        if (userCredits < 2) {
            return res.json({
                success: false,
                outOfCredits: true,
                message: `Insufficient credits (${userCredits} available, 2 required). Please top up credits on the Pricing page.`
            });
        }

        const {public_id} = await cloudinary.uploader.upload(image.path)

        const imageUrl = cloudinary.url(public_id, {
            transformation: [{effect: `gen_remove:${object}`}],
            resource_type: 'image'
        })

        await sql` INSERT INTO creations (user_id, prompt, content, type) 
        VALUES (${userId}, ${`Removed ${object} from image`}, ${imageUrl}, 'image')`;

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({ success: true, content: imageUrl, credits: remainingCredits })

    } catch (error) {
        console.error("RemoveImageObject error:", error);
        res.json({success: false, message: error.message})
    } finally {
        if(image && image.path && fs.existsSync(image.path)){
            fs.unlinkSync(image.path);
        }
    }
}

export const resumeReview = async (req, res)=>{
    const resume = req.file;
    try {
        const { userId } = req.auth();
        const plan = req.plan;
        const free_usage = req.free_usage;

        if(!resume){
            return res.json({ success: false, message: "Please upload a resume file"});
        }

        const userCredits = req.credits_balance ?? 0;
        if (userCredits < 2) {
            return res.json({
                success: false,
                outOfCredits: true,
                message: `Insufficient credits (${userCredits} available, 2 required). Please top up credits on the Pricing page.`
            });
        }

        if(resume.size > 5 * 1024 * 1024){
            return res.json({success: false, message: "Resume file size exceeds allowed size (5MB)."})
        }

        const dataBuffer = fs.readFileSync(resume.path)
        const pdfData = await pdf(dataBuffer)

        const prompt = `Review the following resume and provide constructive feedback on its strengths, weaknesses, and areas for improvement. Resume Content:\n\n${pdfData.text}`

        const content = await callGeminiAI({
            prompt,
            temperature: 0.7,
            maxTokens: 1000,
        });

        await sql` INSERT INTO creations (user_id, prompt, content, type) 
        VALUES (${userId}, 'Review the uploaded resume', ${content}, 'resume-review')`;

        const remainingCredits = await deductUserCredits(userId, 2);

        res.json({ success: true, content, credits: remainingCredits})

    } catch (error) {
        console.error("ResumeReview error:", error);
        res.json({success: false, message: error.message})
    } finally {
        if(resume && resume.path && fs.existsSync(resume.path)){
            fs.unlinkSync(resume.path);
        }
    }
}