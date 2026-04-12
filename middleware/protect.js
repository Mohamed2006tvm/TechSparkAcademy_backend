const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

/** Requires httpOnly `token` cookie; attaches full `req.user` from DB. */
async function protect(req, res, next) {
    const token = req.cookies?.token;
    if (!token) {
        return res.status(401).json({ message: 'Not authorized to access this route' });
    }
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await prisma.user.findUnique({ where: { id: decoded.id } });
        if (!user) {
            return res.status(401).json({ message: 'Not authorized' });
        }
        req.user = user;
        next();
    } catch {
        return res.status(401).json({ message: 'Not authorized' });
    }
}

module.exports = { protect };
