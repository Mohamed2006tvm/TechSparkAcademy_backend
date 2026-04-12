const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');
const env = require('../config/env');
const logger = require('../config/logger');

const JWT_SECRET = env.JWT_SECRET;

/** Requires httpOnly `token` cookie; attaches full `req.user` from DB. */
async function protect(req, res, next) {
    const token = req.cookies?.token;
    if (!token) {
        logger.debug(`🔒 No token found in cookies for: ${req.originalUrl}`);
        return res.status(401).json({ message: 'Not authorized to access this route' });
    }
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await prisma.user.findUnique({ where: { id: decoded.id } });
        if (!user) {
            logger.warn(`🔒 Valid token but user not found for ID: ${decoded.id}`);
            return res.status(401).json({ message: 'Not authorized' });
        }
        req.user = user;
        next();
    } catch (err) {
        logger.warn(`🔒 Token verification failed: ${err.message}`);
        return res.status(401).json({ message: 'Not authorized' });
    }
}

module.exports = { protect };
