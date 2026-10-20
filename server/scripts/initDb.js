import 'dotenv/config';
import sql from '../configs/db.js';

async function initDb() {
    try {
        console.log("Connecting to Neon PostgreSQL...");

        if (!process.env.DATABASE_URL) {
            throw new Error("DATABASE_URL environment variable is missing.");
        }

        // Test connection
        await sql`SELECT 1 as connected`;
        console.log("Successfully connected to Neon PostgreSQL!");

        console.log("Creating 'creations' table if not exists...");
        await sql`
            CREATE TABLE IF NOT EXISTS creations (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(255) NOT NULL,
                prompt TEXT NOT NULL,
                content TEXT NOT NULL,
                type VARCHAR(50) NOT NULL,
                publish BOOLEAN DEFAULT FALSE,
                likes TEXT[] DEFAULT '{}'::TEXT[],
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;

        console.log("Creating database indexes...");
        await sql`CREATE INDEX IF NOT EXISTS idx_creations_user_id ON creations(user_id);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_creations_publish ON creations(publish);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_creations_created_at ON creations(created_at DESC);`;

        console.log("Verifying schema...");
        const columns = await sql`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'creations'
            ORDER BY ordinal_position;
        `;

        console.log("Table 'creations' schema verified successfully with columns:");
        columns.forEach(col => console.log(` - ${col.column_name} (${col.data_type})`));

        console.log("\nDatabase initialization complete! Ready for use.");
        process.exit(0);
    } catch (err) {
        console.error("Database initialization failed:", err.message);
        process.exit(1);
    }
}

initDb();
