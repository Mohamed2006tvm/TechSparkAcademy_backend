const express = require('express');
const router = express.Router();
const User = require('../models/User');
const jwt = require('jsonwebtoken');

// Middleware to verify admin token
const verifyAdmin = (req, res, next) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(403).json({ message: 'No token provided' });

    jwt.verify(token.split(' ')[1], process.env.JWT_SECRET || 'secret', (err, decoded) => {
        if (err) return res.status(500).json({ message: 'Failed to authenticate token' });
        if (decoded.role !== 'admin') return res.status(403).json({ message: 'Require Admin Role!' });
        next();
    });
};

// Get all login details
router.get('/login-details', verifyAdmin, async (req, res) => {
    try {
        const users = await User.find({}, 'email loginHistory createdAt').sort({ 'loginHistory.timestamp': -1 });
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get system stats
router.get('/stats', verifyAdmin, async (req, res) => {
    try {
        const userCount = await User.countDocuments();
        // For now, since courses/workshops/internships are static in frontend, 
        // we could either return 0 or have the counts here.
        // I'll return the user count and placeholders for the rest.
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
