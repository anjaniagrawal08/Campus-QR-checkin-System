const express = require('express');
const QRCode = require('qrcode');
const Participant = require('../models/Participant');
const Event = require('../models/Event');

const router = express.Router();

// GET /api/student/events - List all events for student portal
router.get('/events', async (req, res) => {
    try {
        const events = await Event.find()
            .select('name date location slug')
            .sort({ date: -1 })
            .lean();
        res.json({ success: true, events });
    } catch (error) {
        console.error('Student events error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch events.' });
    }
});

// POST /api/student/verify - Student self-serve QR code retrieval
router.post('/verify', async (req, res) => {
    try {
        const { eventSlug, email, studentId } = req.body;

        if (!eventSlug || !email || !studentId) {
            return res.status(400).json({
                success: false,
                message: 'Event slug, email, and student ID are required.'
            });
        }

        // Find event by slug (try multiple approaches)
        console.log('Student verify - looking for event with slug:', eventSlug);
        let event = await Event.findOne({ slug: eventSlug.toLowerCase().trim() });

        // Fallback: try by ID if slug lookup fails
        if (!event && eventSlug.match(/^[0-9a-fA-F]{24}$/)) {
            event = await Event.findById(eventSlug);
        }

        if (!event) {
            console.log('Student verify - event not found. Available events:');
            const allEvents = await Event.find().select('slug name').lean();
            allEvents.forEach(e => console.log(`  slug: "${e.slug}" name: "${e.name}"`));
            return res.status(404).json({ success: false, message: 'Event not found.' });
        }

        console.log('Student verify - found event:', event.name);

        // Find participant by event + email + studentId
        const participant = await Participant.findOne({
            eventId: event._id,
            email: email.toLowerCase().trim(),
            studentId: studentId.trim()
        }).select('+qrToken');

        if (!participant) {
            return res.status(404).json({
                success: false,
                message: 'No registration found. Please check your email and student ID.'
            });
        }

        // Generate QR code image
        const qrDataUrl = await QRCode.toDataURL(participant.qrToken, {
            width: 300,
            margin: 2,
            color: { dark: '#000000', light: '#ffffff' }
        });

        res.json({
            success: true,
            participant: {
                name: participant.name,
                studentId: participant.studentId,
                email: participant.email,
                status: participant.status
            },
            event: {
                name: event.name,
                date: event.date,
                location: event.location
            },
            qrCode: qrDataUrl
        });
    } catch (error) {
        console.error('Student verify error:', error);
        res.status(500).json({ success: false, message: 'Verification failed.' });
    }
});

module.exports = router;
