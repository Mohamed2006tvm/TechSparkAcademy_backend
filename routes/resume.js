const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Resume = require('../models/Resume');
const jwt = require('jsonwebtoken');

// Multer storage config
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ storage });

// Middleware to verify token
const verifyToken = (req, res, next) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(403).json({ message: 'No token provided' });

    jwt.verify(token.split(' ')[1], process.env.JWT_SECRET || 'secret', (err, decoded) => {
        if (err) return res.status(500).json({ message: 'Failed to authenticate token' });
        req.userId = decoded.id;
        next();
    });
};

// Upload resume
router.post('/upload', verifyToken, upload.single('resume'), async (req, res) => {
    try {
        const { originalname, path: filePath, mimetype } = req.file;
        const resume = new Resume({
            userId: req.userId,
            fileName: originalname,
            filePath: filePath,
            fileType: mimetype
        });
        await resume.save();
        res.status(201).json({ message: 'Resume uploaded successfully', resume });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get user resume
router.get('/', verifyToken, async (req, res) => {
    try {
        const resume = await Resume.findOne({ userId: req.userId });
        if (!resume) return res.status(404).json({ message: 'No resume found' });
        res.json(resume);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
