const express = require('express');
const Event = require('../models/Event');
const Participant = require('../models/Participant');
const { authMiddleware, adminOnly } = require('../middleware/auth');

const router = express.Router();

// POST /api/events - Create event (admin only)
router.post('/', authMiddleware, adminOnly, async (req, res) => {
    try {
        const { name, date, location, description, slug } = req.body;

        if (!name || !date || !location) {
            return res.status(400).json({ success: false, message: 'Name, date, and location are required.' });
        }

        const event = new Event({
            name,
            date,
            location,
            description: description || '',
            slug: slug || undefined, // Let pre-validate hook generate if not provided
            createdBy: req.user._id
        });

        await event.save();
        res.status(201).json({ success: true, event });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ success: false, message: 'An event with this slug already exists.' });
        }
        console.error('Create event error:', error);
        res.status(500).json({ success: false, message: 'Failed to create event.' });
    }
});

// GET /api/events - List all events
router.get('/', authMiddleware, async (req, res) => {
    try {
        const events = await Event.find()
            .sort({ date: -1 })
            .populate('createdBy', 'name email');

        // Attach participant counts
        const eventsWithCounts = await Promise.all(
            events.map(async (event) => {
                const total = await Participant.countDocuments({ eventId: event._id });
                const checkedIn = await Participant.countDocuments({ eventId: event._id, status: 'checked-in' });
                return {
                    ...event.toObject(),
                    participantCount: total,
                    checkedInCount: checkedIn
                };
            })
        );

        res.json({ success: true, events: eventsWithCounts });
    } catch (error) {
        console.error('List events error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch events.' });
    }
});

// GET /api/events/:id - Get single event
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const event = await Event.findById(req.params.id).populate('createdBy', 'name email');
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found.' });
        }

        const total = await Participant.countDocuments({ eventId: event._id });
        const checkedIn = await Participant.countDocuments({ eventId: event._id, status: 'checked-in' });

        res.json({
            success: true,
            event: {
                ...event.toObject(),
                participantCount: total,
                checkedInCount: checkedIn
            }
        });
    } catch (error) {
        console.error('Get event error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch event.' });
    }
});

// PUT /api/events/:id - Update event
router.put('/:id', authMiddleware, adminOnly, async (req, res) => {
    try {
        const { name, date, location, description } = req.body;
        const event = await Event.findByIdAndUpdate(
            req.params.id,
            { name, date, location, description },
            { new: true, runValidators: true }
        );
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found.' });
        }
        res.json({ success: true, event });
    } catch (error) {
        console.error('Update event error:', error);
        res.status(500).json({ success: false, message: 'Failed to update event.' });
    }
});

// DELETE /api/events/:id - Delete event and its participants
router.delete('/:id', authMiddleware, adminOnly, async (req, res) => {
    try {
        const event = await Event.findByIdAndDelete(req.params.id);
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found.' });
        }

        // Also delete all participants for this event
        await Participant.deleteMany({ eventId: req.params.id });

        res.json({ success: true, message: 'Event and all participants deleted.' });
    } catch (error) {
        console.error('Delete event error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete event.' });
    }
});

module.exports = router;
