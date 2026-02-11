const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');

async function seed() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        // Check if admin already exists
        const existing = await User.findOne({ email: 'admin@campus.com' });
        if (existing) {
            console.log('Admin user already exists. Skipping seed.');
            process.exit(0);
        }

        const admin = new User({
            email: 'admin@campus.com',
            passwordHash: 'admin123',  // Will be hashed by pre-save hook
            name: 'Campus Admin',
            role: 'admin'
        });

        await admin.save();
        console.log('✅ Admin user created:');
        console.log('   Email:    admin@campus.com');
        console.log('   Password: admin123');
        process.exit(0);
    } catch (error) {
        console.error('Seed error:', error);
        process.exit(1);
    }
}

seed();
