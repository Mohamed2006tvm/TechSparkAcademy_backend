const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const passport = require('passport');
const prisma = require('../lib/prisma');
const { protect } = require('../middleware/protect');
const env = require('../config/env');
const { googleCallbackUrlForRequest, publicOriginFromRequest } = require('../config/googleOAuth');
const logger = require('../config/logger');

const JWT_SECRET = env.JWT_SECRET;
const CLIENT_URL = env.CLIENT_URL.replace(/\/$/, '');

// Cross-origin SPA (e.g. www.site.com → api.vercel.app) requires SameSite=None + Secure
// or the browser will not send the cookie on fetch(..., { credentials: 'include' }).
const isProd = env.NODE_ENV === 'production';
const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000
};

function serializeUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        profile: {
            name: user.name || '',
            phone: user.phone || '',
            gender: user.gender || '',
            age: user.age != null && user.age !== '' ? String(user.age) : '',
            avatarUrl: user.avatar || ''
        }
    };
}

function sendTokenResponse(user, statusCode, res) {
    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, {
        expiresIn: '7d'
    });

    res.status(statusCode)
        .cookie('token', token, COOKIE_OPTIONS)
        .json({
            success: true,
            user: serializeUser(user)
        });
}

async function recordLoginHistory(userId, req) {
    await prisma.loginHistory.create({
        data: {
            userId,
            ip: req.ip,
            userAgent: req.headers['user-agent']
        }
    });
}

// @desc    Register user
// @route   POST /api/auth/register
router.post('/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;

        const userExists = await prisma.user.findUnique({ where: { email } });
        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                name,
                email,
                password: hashedPassword
            }
        });

        await recordLoginHistory(user.id, req);
        sendTokenResponse(user, 201, res);
    } catch (err) {
        console.error('Registration Error:', err);
        res.status(500).json({ message: err.message });
    }
});

// @desc    Login user
// @route   POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.password) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        await recordLoginHistory(user.id, req);
        sendTokenResponse(user, 200, res);
    } catch (err) {
        console.error('Login Error:', err);
        res.status(500).json({ message: err.message });
    }
});

// @desc    Google auth (no express-session — session: false required)
// @route   GET /api/auth/google
router.get('/google', (req, res, next) => {
    if (!passport.googleOAuthEnabled) {
        return res.redirect(`${CLIENT_URL}/login?error=google_oauth_not_configured`);
    }
    passport.authenticate('google', {
        scope: ['profile', 'email'],
        session: false,
        callbackURL: googleCallbackUrlForRequest(req)
    })(req, res, next);
});

// @desc    Debug OAuth Configuration
// @route   GET /api/auth/config-debug
router.get('/config-debug', (req, res) => {
    const callback = passport.googleOAuthEnabled ? googleCallbackUrlForRequest(req) : 'Google OAuth not enabled';

    res.json({
        node_env: env.NODE_ENV,
        client_url: env.CLIENT_URL,
        google_callback_url_env: env.GOOGLE_CALLBACK_URL || null,
        request_public_origin: publicOriginFromRequest(req),
        google_oauth_enabled: passport.googleOAuthEnabled,
        callback_url_sent_to_google: callback,
        allowed_origins: env.ALLOWED_ORIGINS,
        is_prod: isProd
    });
});

// @desc    Google auth callback
// @route   GET /api/auth/google/callback
router.get('/google/callback', (req, res, next) => {
    if (!passport.googleOAuthEnabled) {
        return res.redirect(`${CLIENT_URL}/login?error=google_oauth_not_configured`);
    }
    passport.authenticate('google', {
        session: false,
        failureRedirect: `${CLIENT_URL}/login?error=google_auth_failed`,
        callbackURL: googleCallbackUrlForRequest(req)
    })(req, res, next);
}, async (req, res) => {
    try {
        await recordLoginHistory(req.user.id, req);
    } catch (err) {
        console.error('Login history (Google) error:', err.message);
    }

    const token = jwt.sign({ id: req.user.id, role: req.user.role }, JWT_SECRET, {
        expiresIn: '7d'
    });

    res.cookie('token', token, COOKIE_OPTIONS);
    res.redirect(`${CLIENT_URL}/`);
});

// @desc    Logout user / clear cookie
// @route   POST /api/auth/logout
router.post('/logout', (req, res) => {
    res.clearCookie('token', {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? 'none' : 'lax',
        path: '/'
    });
    res.status(200).json({ success: true, message: 'Logged out' });
});

// @desc    Get current user (cookie session)
// @route   GET /api/auth/me
router.get('/me', protect, (req, res) => {
    logger.info(`👤 Auth check (me) for user: ${req.user.email}`);
    res.status(200).json({
        success: true,
        user: serializeUser(req.user)
    });
});

// @desc    Update profile (stored on User; exposed as `profile` in API)
// @route   POST /api/auth/update-profile
router.post('/update-profile', protect, async (req, res) => {
    try {
        const { name, phone, gender, age } = req.body;
        const trimmedName = typeof name === 'string' ? name.trim() : undefined;
        const trimmedPhone = typeof phone === 'string' ? phone.trim() : undefined;
        const trimmedGender = typeof gender === 'string' ? gender.trim() : undefined;
        const ageStr =
            age === undefined || age === null || age === ''
                ? undefined
                : String(age).trim();

        const updated = await prisma.user.update({
            where: { id: req.user.id },
            data: {
                ...(trimmedName !== undefined && { name: trimmedName || null }),
                ...(trimmedPhone !== undefined && { phone: trimmedPhone || null }),
                ...(trimmedGender !== undefined && { gender: trimmedGender || null }),
                ...(ageStr !== undefined && { age: ageStr || null })
            }
        });

        res.status(200).json({
            success: true,
            user: serializeUser(updated)
        });
    } catch (err) {
        console.error('Update profile error:', err);
        res.status(500).json({ message: err.message || 'Could not update profile' });
    }
});

// @desc    Update password
// @route   POST /api/auth/update-password
router.post('/update-password', protect, async (req, res) => {
    try {
        const { password } = req.body;
        if (!password || typeof password !== 'string' || password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await prisma.user.update({
            where: { id: req.user.id },
            data: { password: hashedPassword }
        });

        res.status(200).json({ success: true });
    } catch (err) {
        console.error('Update password error:', err);
        res.status(500).json({ message: err.message || 'Could not update password' });
    }
});

module.exports = router;
