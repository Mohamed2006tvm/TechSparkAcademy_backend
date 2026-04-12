
const { URL } = require('url');

// Mocking the simplified index.js logic
const LOCAL_DEV_ORIGINS = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173'
];

const PROD_ORIGINS = [
    'https://www.techsparkacademy.in',
    'https://techsparkacademy.in'
];

const ALLOWED_ORIGINS_ENV = "https://www.techsparkacademy.in,https://techsparkacademy.in,http://localhost:5173";
const fromEnv = (ALLOWED_ORIGINS_ENV || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const allowedOrigins = [...new Set([...LOCAL_DEV_ORIGINS, ...PROD_ORIGINS, ...fromEnv])];

console.log('Allowed Origins:', allowedOrigins);

const testOrigins = [
    'https://www.techsparkacademy.in',
    'https://techsparkacademy.in',
    'http://localhost:5173',
    'https://malicious.com'
];

testOrigins.forEach(origin => {
    const isAllowed = allowedOrigins.includes(origin);
    console.log(`Origin: ${origin} -> Allowed: ${isAllowed}`);
});
