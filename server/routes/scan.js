const express = require('express');
const rateLimit = require('express-rate-limit');
const Participant = require('../models/Participant');
const Event = require('../models/Event');
const { hashToken } = require('../utils/qrToken');

const router = express.Router();

// Rate limiter for scan endpoint: 30 requests per minute per IP
const scanLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: { success: false, message: 'Too many scan attempts. Please slow down.' },
    standardHeaders: true,
    legacyHeaders: false
});

// POST /api/scan - Verify QR token and check in participant
router.post('/', scanLimiter, async (req, res) => {
    try {
        const { token } = req.body;

        if (!token) {
            return res.status(400).json({ success: false, message: 'QR token is required.' });
        }

        // Hash the incoming token for lookup
        const qrTokenHash = hashToken(token);

        // Atomic check-in: only update if status is 'registered'
        const participant = await Participant.findOneAndUpdate(
            { qrTokenHash, status: 'registered' },
            { status: 'checked-in', checkInTime: new Date() },
            { new: true }
        ).populate({
            path: 'eventId',
            select: 'name date location'
        });

        if (participant) {
            return res.json({
                success: true,
                status: 'success',
                message: `✅ Welcome, ${participant.name}!`,
                participant: {
                    name: participant.name,
                    studentId: participant.studentId,
                    email: participant.email,
                    checkInTime: participant.checkInTime
                },
                event: participant.eventId
            });
        }

        // Check if already checked in
        const existing = await Participant.findOne({ qrTokenHash }).populate({
            path: 'eventId',
            select: 'name'
        });

        if (existing && existing.status === 'checked-in') {
            return res.status(409).json({
                success: false,
                status: 'already-checked-in',
                message: `⚠️ ${existing.name} has already checked in.`,
                participant: {
                    name: existing.name,
                    studentId: existing.studentId,
                    checkInTime: existing.checkInTime
                },
                event: existing.eventId
            });
        }

        // Token not found at all
        return res.status(404).json({
            success: false,
            status: 'invalid',
            message: '❌ Invalid QR code. Token not recognized.'
        });
    } catch (error) {
        console.error('Scan error:', error);
        res.status(500).json({ success: false, message: 'Scan failed.' });
    }
});

module.exports = router;
