import logo from "./logo.svg";
import gradientBackground from "./gradientBackground.png";
import user_group from "./user_group.png";
import star_icon from "./star_icon.svg";
import star_dull_icon from "./star_dull_icon.svg";
import profile_img_1 from "./profile_img_1.png";
import arrow_icon from "./arrow_icon.svg";
import {
  SquarePen,
  FileText,
  Code2,
  Sparkles,
  Briefcase,
  FolderOpen,
  Zap,
  Users,
  BookOpen
} from 'lucide-react'
import ai_gen_img_1 from "./ai_gen_img_1.png";
import ai_gen_img_2 from "./ai_gen_img_2.png";
import ai_gen_img_3 from "./ai_gen_img_3.png";
import cyberpunk_preview from "./cyberpunk_preview.jpg";

export const assets = {
    logo,
    gradientBackground,
    user_group,
    star_icon,
    star_dull_icon,
    profile_img_1,
    arrow_icon,
    ai_gen_img_1,
    ai_gen_img_2,
    ai_gen_img_3,
    cyberpunk_preview,
};

export const AiToolsData = [
    {
        title: 'Document Intelligence',
        description: 'Upload PDFs and extract insights instantly with RAG-powered interactive document chat.',
        Icon: BookOpen,
        engine: 'Gemini 2.5 Flash • RAG Engine',
        path: '/ai/documents',
        isPro: false
    },
    {
        title: 'Research & Writing',
        description: 'Draft high-impact, long-form articles, executive memos, and detailed essays in seconds.',
        Icon: SquarePen,
        engine: 'Gemini 2.5 • Multi-Tone',
        path: '/ai/write-article',
        isPro: false
    },
    {
        title: 'Developer Assistant',
        description: 'Generate clean full-stack code, optimize algorithms, write unit tests, and resolve bugs.',
        Icon: Code2,
        engine: 'Gemini 2.5 • Multi-Language',
        path: '/ai/quick-code',
        isPro: false
    },
    {
        title: 'Career Assistant',
        description: 'Comprehensive career acceleration: ATS resume review, job matcher, skill roadmap, and interview prep.',
        Icon: Briefcase,
        engine: 'Pro Career Suite',
        path: '/ai/career',
        isPro: true
    },
    {
        title: 'Creative Studio',
        description: 'Generate 8K photorealistic imagery, remove backgrounds, erase objects, and share to Community.',
        Icon: Sparkles,
        engine: 'Google Gemini • Cloudinary CDN',
        path: '/ai/creative-studio',
        isPro: false
    },
    {
        title: 'AI Workflows',
        description: 'Run automated multi-step agent pipelines from research briefs to code deployment.',
        Icon: Zap,
        engine: 'Autonomous Agent Pipelines',
        path: '/ai/workflows',
        isPro: true
    },
    {
        title: 'Article Summarizer',
        description: 'Condense complex technical papers, news reports, and long documents into clear bulleted points.',
        Icon: FileText,
        engine: 'Gemini Fast Summarizer',
        path: '/ai/summarize-article',
        isPro: false
    },
    {
        title: 'Personal Workspace',
        description: 'Organize files into project folders, manage generated assets, and search unified history.',
        Icon: FolderOpen,
        engine: 'Neon PostgreSQL • Cloud Storage',
        path: '/ai/workspace',
        isPro: false
    },
    {
        title: 'Community Showcase',
        description: 'Discover trending community prompts, explore community renders, and share your own masterpieces.',
        Icon: Users,
        engine: 'Live Creator Network',
        path: '/ai/community',
        isPro: false
    }
]

export const dummyTestimonialData = [
    {
        image: assets.profile_img_1,
        name: 'John Doe',
        title: 'Marketing Director, TechCorp',
        content: 'ContentAI has revolutionized our content workflow. The quality of the articles is outstanding, and it saves us hours of work every week.',
        rating: 4,
    },
    {
        image: assets.profile_img_1,
        name: 'Jane Smith',
        title: 'Content Creator, TechCorp',
        content: 'ContentAI has made our content creation process effortless. The AI tools have helped us produce high-quality content faster than ever before.',
        rating: 5,
    },
    {
        image: assets.profile_img_1,
        name: 'David Lee',
        title: 'Content Writer, TechCorp',
        content: 'ContentAI has transformed our content creation process. The AI tools have helped us produce high-quality content faster than ever before.',
        rating: 4,
    },
]


export const dummyCreationData = [
    {
        "id": 9,
        "user_id": "user_2yMX02PRbyMtQK6PebpjnxvRNIA",
        "prompt": "Generate a blog title for the keyword blog in the category Technology.",
        "content": "Here are a few blog title options for a technology blog...",
        "type": "blog-title",
        "publish": false,
        "likes": [],
        "created_at": "2025-07-01T11:09:50.492Z",
        "updated_at": "2025-07-01T11:09:50.492Z"
    }
    // keep rest same...
]


export const dummyPublishedCreationData = [
    {
        "id": 1,
        "user_id": "user_2yMX02PRbyMtQK6PebpjnxvRNIA",
        "prompt": "Generate an image of A Boy is on Boat , and fishing in the style Anime style.",
        "content": ai_gen_img_1,
        "type": "image",
        "publish": true,
        "likes": [
            "user_2yMX02PRbyMtQK6PebpjnxvRNIA",
            "user_2yaW5EHzeDfQbXdAJWYFnZo2bje"
        ],
        "created_at": "2025-06-19T09:02:25.035Z",
        "updated_at": "2025-06-19T09:58:37.552Z",
    }
    // keep rest same...
]