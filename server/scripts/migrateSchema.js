import 'dotenv/config';
import sql from '../configs/db.js';

export async function migrateSchema() {
    try {
        console.log("Migrating Visionary.ai Neon PostgreSQL schema...");

        if (!process.env.DATABASE_URL) {
            throw new Error("DATABASE_URL environment variable is missing.");
        }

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
