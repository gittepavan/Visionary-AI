import 'dotenv/config';
import sql from '../configs/db.js';

export async function migratePayments() {
    try {
        console.log("Running Razorpay payments schema migration...");

        // 1. Payments Table
        await sql`
            CREATE TABLE IF NOT EXISTS payments (
                id SERIAL PRIMARY KEY,
                order_id VARCHAR(255) NOT NULL UNIQUE,
                payment_id VARCHAR(255),
                user_id VARCHAR(255) NOT NULL,
                user_email VARCHAR(255),
                user_name VARCHAR(255),
                plan_id VARCHAR(100) NOT NULL,
                plan_name VARCHAR(255) NOT NULL,
                amount NUMERIC(10, 2) NOT NULL,
                currency VARCHAR(10) DEFAULT 'INR',
                credits INTEGER NOT NULL,
                status VARCHAR(50) DEFAULT 'pending',
                receipt VARCHAR(255) NOT NULL,
                razorpay_signature VARCHAR(255),
                notes JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payments(order_id);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);`;

        // 2. User Credits Ledger Table
        await sql`
            CREATE TABLE IF NOT EXISTS user_credits (
                user_id VARCHAR(255) PRIMARY KEY,
                credits_balance INTEGER DEFAULT 10,
                total_purchased INTEGER DEFAULT 0,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;

        console.log("✅ Payments schema migration successfully created 'payments' and 'user_credits' tables!");
        return true;
    } catch (err) {
        console.error("❌ Payments migration failed:", err.message);
        throw err;
    }
}

migratePayments().then(() => process.exit(0)).catch(() => process.exit(1));
