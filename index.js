const express = require('express');
const mongoose = require('mongoose');
const User = require('./models/User');
const cors = require('cors');
const dotenv = require('dotenv');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const authRoutes = require('./routes/auth');
const resumeRoutes = require('./routes/resume');
const adminRoutes = require('./routes/admin');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security Middleware
app.use(helmet());
app.use(compression());
app.use(morgan('combined')); // Better logging for production

// Rate Limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again after 15 minutes'
});
app.use('/api/', limiter);

// Middleware
const corsOptions = {
    origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
    optionsSuccessStatus: 200
};
app.use(cors(corsOptions));
app.use(express.json({ limit: '10kb' })); // Body limit for security
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/admin', adminRoutes);

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/techspark')
    .then(async () => {
        console.log('✅ Connected to MongoDB');
        // Ensure Admin User
        const adminEmail = process.env.ADMIN_EMAIL || 'admin@gmail.com';
        const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
        
        try {
            const admin = await User.findOne({ email: adminEmail });
            if (!admin) {
                const newAdmin = new User({
                    email: adminEmail,
                    password: adminPassword,
                    role: 'admin',
                    profile: { name: 'Admin User' }
                });
                await newAdmin.save();
                console.log('🛡️ Default admin user created');
            } else if (admin.role !== 'admin') {
                admin.role = 'admin';
                await admin.save();
                console.log('🛡️ User promoted to admin');
            }
        } catch (err) {
            console.error('❌ Error creating admin:', err);
        }
    })
    .catch(err => console.error('❌ MongoDB Connection Error:', err));

app.get('/', (req, res) => {
    res.send('TechSpark Backend API is running...');
});

app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
});

// Centralized Error Handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
        message: process.env.NODE_ENV === 'production' 
            ? 'An internal error occurred' 
            : err.message
    });
});
