const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const prisma = require('../lib/prisma');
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

// Middleware to verify token (using Cookies now)
const verifyToken = async (req, res, next) => {
    const token = req.cookies.token;
    if (!token) return res.status(403).json({ message: 'No token provided' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
        req.userId = decoded.id;
        next();
    } catch (err) {
        return res.status(500).json({ message: 'Failed to authenticate token' });
    }
};

// @desc    Upload resume
// @route   POST /api/resume/upload
router.post('/upload', verifyToken, upload.single('resume'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const { originalname, path: filePath, mimetype } = req.file;

        const resume = await prisma.resume.create({
            data: {
                userId: req.userId,
                fileName: originalname,
                filePath: filePath,
                fileType: mimetype
            }
        });

        res.status(201).json({ message: 'Resume uploaded successfully', resume });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// @desc    Get user resume
// @route   GET /api/resume/
router.get('/', verifyToken, async (req, res) => {
    try {
        const resume = await prisma.resume.findFirst({
            where: { userId: req.userId },
            orderBy: { uploadDate: 'desc' }
        });

        if (!resume) return res.status(404).json({ message: 'No resume found' });
        res.json(resume);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
