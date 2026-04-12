const { z } = require('zod');
const dotenv = require('dotenv');

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.string().transform(Number).default('5000'),
    DATABASE_URL: z.string().url(),
    JWT_SECRET: z.string().min(8),
    ALLOWED_ORIGINS: z.string().optional(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    GOOGLE_CALLBACK_URL: z.string().optional(),
    CLIENT_URL: z.string().url().optional().default('http://localhost:5173'),
    ADMIN_EMAIL: z.string().email(),
    ADMIN_PASSWORD: z.string().min(6),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    const missing = parsed.error.issues.map(i => i.path.join('.')).join(', ');
    console.error(`❌ Missing or invalid environment variables: [${missing}]`);
    console.error('Check your Vercel Project Settings or .env file.');
    // In production/Vercel, we might want to log the full error once 
    // but not necessarily exit if it causes an infinite restart loop, 
    // but generally, exiting is safer to avoid undefined behavior.
    process.exit(1);
}

module.exports = parsed.data;
