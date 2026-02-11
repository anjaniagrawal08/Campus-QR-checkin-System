const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema({
    eventId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Event',
        required: true,
        index: true
    },
    studentId: {
        type: String,
        required: [true, 'Student ID is required'],
        trim: true
    },
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        lowercase: true,
        trim: true
    },
    qrToken: {
        type: String,
        select: false  // Never return raw token in queries by default
    },
    qrTokenHash: {
        type: String,
        required: true,
        unique: true
    },
    nonce: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['registered', 'checked-in'],
        default: 'registered'
    },
    checkInTime: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

// ---- Targeted Indexes ----
// Unique compound: prevents same student registering twice for same event
participantSchema.index({ eventId: 1, studentId: 1 }, { unique: true });

// Fast lookup by event + email
participantSchema.index({ eventId: 1, email: 1 });

// O(1) scan lookup by token hash
participantSchema.index({ qrTokenHash: 1 }, { unique: true });

module.exports = mongoose.model('Participant', participantSchema);
