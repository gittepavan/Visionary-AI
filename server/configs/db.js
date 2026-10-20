import { neon } from '@neondatabase/serverless';
import 'dotenv/config';

if (!process.env.DATABASE_URL) {
    console.error("Warning: DATABASE_URL is missing from environment variables.");
}

const sql = neon(process.env.DATABASE_URL || '');

export default sql; 