import 'dotenv/config';
import sql from '../configs/db.js';

export async function migrateSchema() {
    try {
        console.log("Migrating Visionary.ai Neon PostgreSQL schema...");

        if (!process.env.DATABASE_URL) {
            throw new Error("DATABASE_URL environment variable is missing.");
        }

        // 0. Enable pgvector extension for semantic embeddings
        console.log("Enabling 'vector' (pgvector) extension...");
        await sql`CREATE EXTENSION IF NOT EXISTS vector;`;

        // 1. Projects Table
        console.log("Creating 'projects' table...");
        await sql`
            CREATE TABLE IF NOT EXISTS projects (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                category VARCHAR(100) DEFAULT 'Personal',
                status VARCHAR(50) DEFAULT 'active',
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);`;

        // 2. Files & Knowledge Library Table
        console.log("Creating 'files' table...");
        await sql`
            CREATE TABLE IF NOT EXISTS files (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
                name VARCHAR(255) NOT NULL,
                file_url TEXT NOT NULL,
                file_type VARCHAR(50) NOT NULL,
                size_bytes BIGINT DEFAULT 0,
                extracted_text TEXT,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_files_user_id ON files(user_id);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_files_project_id ON files(project_id);`;

        // 3. Document Conversations & Messages
        console.log("Creating 'doc_conversations' & 'doc_messages' tables...");
        await sql`
            CREATE TABLE IF NOT EXISTS doc_conversations (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                file_id INTEGER REFERENCES files(id) ON DELETE CASCADE,
                title VARCHAR(255) DEFAULT 'Document Chat',
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_doc_conv_user_id ON doc_conversations(user_id);`;

        await sql`
            CREATE TABLE IF NOT EXISTS doc_messages (
                id SERIAL PRIMARY KEY,
                conversation_id INTEGER REFERENCES doc_conversations(id) ON DELETE CASCADE,
                role VARCHAR(50) NOT NULL,
                content TEXT NOT NULL,
                sources JSONB DEFAULT '[]'::jsonb,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_doc_msg_conv_id ON doc_messages(conversation_id);`;

        // 4. Career Tracker (Applications, Learning Roadmaps, Interview Prep)
        console.log("Creating 'career_tracker' table...");
        await sql`
            CREATE TABLE IF NOT EXISTS career_tracker (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                type VARCHAR(50) NOT NULL, -- 'application', 'roadmap', 'interview', 'review'
                title VARCHAR(255) NOT NULL,
                company VARCHAR(255),
                status VARCHAR(50) DEFAULT 'in-progress',
                data JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_career_user_type ON career_tracker(user_id, type);`;

        // 5. Workflow Automation Runs
        console.log("Creating 'workflow_runs' table...");
        await sql`
            CREATE TABLE IF NOT EXISTS workflow_runs (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                template_id VARCHAR(100) NOT NULL,
                title VARCHAR(255) NOT NULL,
                project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
                status VARCHAR(50) DEFAULT 'running', -- 'running', 'completed', 'failed', 'cancelled'
                inputs JSONB DEFAULT '{}'::jsonb,
                outputs JSONB DEFAULT '{}'::jsonb,
                error_message TEXT,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                completed_at TIMESTAMP WITH TIME ZONE
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_workflow_user_id ON workflow_runs(user_id);`;

        // 6. Usage Events (Unified Analytics & Audit Log)
        console.log("Creating 'usage_events' table...");
        await sql`
            CREATE TABLE IF NOT EXISTS usage_events (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                module VARCHAR(50) NOT NULL,
                operation VARCHAR(100) NOT NULL,
                status VARCHAR(50) DEFAULT 'success',
                metadata JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_usage_user_module ON usage_events(user_id, module);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_usage_created_at ON usage_events(created_at DESC);`;

        // 7. Update Creations Table with optional project_id and is_favorite
        console.log("Updating 'creations' table with project and favorite support...");
        await sql`
            ALTER TABLE creations 
            ADD COLUMN IF NOT EXISTS project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS title VARCHAR(255);
        `;

        // 8. Upgrade Files & Doc Messages for RAG metadata + pgvector document_chunks
        console.log("Updating 'files' and 'doc_messages' tables for RAG...");
        await sql`
            ALTER TABLE files
            ADD COLUMN IF NOT EXISTS page_count INTEGER DEFAULT NULL,
            ADD COLUMN IF NOT EXISTS chunk_count INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS embedding_model VARCHAR(100),
            ADD COLUMN IF NOT EXISTS indexed_at TIMESTAMP WITH TIME ZONE;
        `;

        await sql`
            ALTER TABLE doc_messages
            ADD COLUMN IF NOT EXISTS rag_metadata JSONB DEFAULT '{}'::jsonb;
        `;

        console.log("Creating 'document_chunks' pgvector table...");
        await sql`
            CREATE TABLE IF NOT EXISTS document_chunks (
                id SERIAL PRIMARY KEY,
                file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
                user_id VARCHAR(255) NOT NULL,
                chunk_index INTEGER NOT NULL,
                page_number INTEGER,
                section_label VARCHAR(120),
                content TEXT NOT NULL,
                token_estimate INTEGER DEFAULT 0,
                embedding vector(768) NOT NULL,
                metadata JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_doc_chunks_file_user ON document_chunks(file_id, user_id);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_doc_chunks_user_id ON document_chunks(user_id);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_doc_chunks_embedding_hnsw ON document_chunks USING hnsw (embedding vector_cosine_ops);`;

        // 9. ML Career Predictions History Table
        console.log("Creating 'career_predictions' table...");
        await sql`
            CREATE TABLE IF NOT EXISTS career_predictions (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                source_type VARCHAR(50) DEFAULT 'resume_upload',
                file_name VARCHAR(255),
                resume_excerpt TEXT,
                predicted_role VARCHAR(150) NOT NULL,
                top_predictions JSONB NOT NULL DEFAULT '[]'::jsonb,
                confidence_status VARCHAR(50) NOT NULL,
                is_low_confidence BOOLEAN DEFAULT FALSE,
                extracted_skills JSONB DEFAULT '[]'::jsonb,
                matched_skills JSONB DEFAULT '[]'::jsonb,
                missing_skills JSONB DEFAULT '[]'::jsonb,
                explanation TEXT,
                roadmap JSONB DEFAULT NULL,
                model_metrics JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_career_pred_user ON career_predictions(user_id, created_at DESC);`;

        // 10. Developer Assistant Code Analysis History Table
        console.log("Creating 'code_analyses' table...");
        await sql`
            CREATE TABLE IF NOT EXISTS code_analyses (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                language VARCHAR(60) NOT NULL,
                analysis_type VARCHAR(60) NOT NULL DEFAULT 'comprehensive',
                file_name VARCHAR(255),
                code_hash VARCHAR(64),
                line_count INTEGER DEFAULT 0,
                quality_score INTEGER NOT NULL,
                findings_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
                findings JSONB NOT NULL DEFAULT '[]'::jsonb,
                scoring_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
                scanners_used JSONB NOT NULL DEFAULT '[]'::jsonb,
                ai_review_summary JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_code_analyses_user_id ON code_analyses(user_id, created_at DESC);`;

        // 11. Upgrade Workflow Runs Table for Step-Level Tracking, Timings, Retries & Reports
        console.log("Updating 'workflow_runs' table for step tracking and execution reports...");
        await sql`
            ALTER TABLE workflow_runs
            ADD COLUMN IF NOT EXISTS steps JSONB DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS duration_ms INTEGER DEFAULT NULL,
            ADD COLUMN IF NOT EXISTS failed_step INTEGER DEFAULT NULL,
            ADD COLUMN IF NOT EXISTS retry_count INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS execution_report JSONB DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_workflow_user_created ON workflow_runs(user_id, created_at DESC);`;

        // 12. AI Feedback & Objective AI Evaluations Tables (Phase 7)
        console.log("Creating 'ai_feedback' and 'ai_evaluations' tables...");
        await sql`
            CREATE TABLE IF NOT EXISTS ai_feedback (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                module VARCHAR(80) NOT NULL,
                response_id VARCHAR(160) NOT NULL,
                rating VARCHAR(10) NOT NULL CHECK (rating IN ('up', 'down')),
                issue_category VARCHAR(80),
                comment TEXT,
                metadata JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (user_id, module, response_id)
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_ai_feedback_module_rating ON ai_feedback(module, rating);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_ai_feedback_user_created ON ai_feedback(user_id, created_at DESC);`;

        await sql`
            CREATE TABLE IF NOT EXISTS ai_evaluations (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                module VARCHAR(80) NOT NULL,
                response_id VARCHAR(160) NOT NULL,
                evaluation_method VARCHAR(80) NOT NULL DEFAULT 'grounding_and_structure',
                overall_score INTEGER NOT NULL,
                relevance_score INTEGER NOT NULL,
                completeness_score INTEGER NOT NULL,
                accuracy_grounding_score INTEGER DEFAULT NULL,
                clarity_score INTEGER NOT NULL,
                ground_truth_available BOOLEAN DEFAULT FALSE,
                criteria_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
                evaluation_summary TEXT,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_ai_eval_module_created ON ai_evaluations(module, created_at DESC);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_ai_eval_user_created ON ai_evaluations(user_id, created_at DESC);`;

        console.log("✅ Visionary.ai schema migration completed successfully!");
        return true;
    } catch (err) {
        console.error("❌ Schema migration failed:", err.message);
        throw err;
    }
}

if (process.argv[1]?.endsWith('migrateSchema.js')) {
    migrateSchema().then(() => process.exit(0)).catch(() => process.exit(1));
}
