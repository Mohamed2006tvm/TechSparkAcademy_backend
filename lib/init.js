const prisma = require('./prisma');
const bcrypt = require('bcryptjs');
const logger = require('../config/logger');

async function ensureDefaultAdmin() {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@gmail.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

    try {
        const admin = await prisma.user.findUnique({ where: { email: adminEmail } });
        if (!admin) {
            const hashedPassword = await bcrypt.hash(adminPassword, 10);
            await prisma.user.create({
                data: {
                    email: adminEmail,
                    password: hashedPassword,
                    role: 'admin',
                    name: 'Admin User'
                }
            });
            logger.info('🛡️ Default admin user created');
        } else if (admin.role !== 'admin') {
            await prisma.user.update({
                where: { email: adminEmail },
                data: { role: 'admin' }
            });
            logger.info('🛡️ User promoted to admin');
        }
    } catch (err) {
        logger.error('❌ Error ensuring admin user:', err);
    }
}

module.exports = {
    ensureDefaultAdmin
};
