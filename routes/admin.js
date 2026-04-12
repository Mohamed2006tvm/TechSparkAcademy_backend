const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const jwt = require('jsonwebtoken');

/** Emails treated as admin portal accounts (hidden from member login history). */
function adminEmailsToHide() {
    const raw = process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL || 'admin@gmail.com';
    return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

// Middleware to verify admin token (using Cookies now)
const verifyAdmin = async (req, res, next) => {
    const token = req.cookies.token;
    if (!token) {
        return res.status(403).json({ message: 'No token provided' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
        if (decoded.role !== 'admin') {
            return res.status(403).json({ message: 'Require Admin Role!' });
        }
        req.userId = decoded.id;
        next();
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
};

// Member sign-ins only: hide admin role (any casing) and configured admin email(s)
router.get('/login-details', verifyAdmin, async (req, res) => {
    try {
        const hideEmails = adminEmailsToHide();
        const userWhere = {
            AND: [
                {
                    NOT: {
                        role: { equals: 'admin', mode: 'insensitive' }
                    }
                },
                ...hideEmails.map((email) => ({
                    NOT: {
                        email: { equals: email, mode: 'insensitive' }
                    }
                }))
            ]
        };

        const loginHits = await prisma.loginHistory.findMany({
            where: { user: userWhere },
            take: 300,
            orderBy: { timestamp: 'desc' },
            include: {
                user: {
                    select: { email: true, role: true }
                }
            }
        });

        const rows = loginHits.filter((h) => {
            const r = (h.user.role || '').toLowerCase();
            const em = (h.user.email || '').toLowerCase();
            if (r === 'admin') return false;
            return !hideEmails.some((e) => em === e.toLowerCase());
        });

        const payload = rows.map((h) => ({
            email: h.user.email,
            timestamp: h.timestamp,
            ip: h.ip,
            userAgent: h.userAgent
        }));

        res.json(payload);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Get system stats
router.get('/stats', verifyAdmin, async (req, res) => {
    try {
        const userCount = await prisma.user.count();
        
        res.json({
            users: userCount,
            courses: 9, // Static count from frontend database
            workshops: 4, // Static count from frontend database
            internships: 15 // Static count from frontend database
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
