const express = require('express');
const multer = require('multer');
const Papa = require('papaparse');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const mongoose = require('mongoose');
const Participant = require('../models/Participant');
const Event = require('../models/Event');
const { authMiddleware, adminOnly } = require('../middleware/auth');
const { generateQrToken, hashToken, generateNonce } = require('../utils/qrToken');
const { sendQrEmail } = require('../utils/emailService');

const router = express.Router();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer config for CSV upload
const upload = multer({
    dest: uploadsDir,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
            cb(null, true);
        } else {
            cb(new Error('Only CSV files are allowed'), false);
        }
    }
});

// POST /api/participants/:eventId/import - CSV import with dedup + QR generation
router.post('/:eventId/import', authMiddleware, adminOnly, upload.single('csv'), async (req, res) => {
    try {
        const { eventId } = req.params;
        const event = await Event.findById(eventId);
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found.' });
        }

        if (!req.file) {
            return res.status(400).json({ success: false, message: 'CSV file is required.' });
        }

        // Parse CSV
        const csvContent = fs.readFileSync(req.file.path, 'utf-8');
        const { data, errors } = Papa.parse(csvContent, {
            header: true,
            skipEmptyLines: true,
            transformHeader: (h) => h.trim().toLowerCase()
        });

        // Clean up uploaded file
        fs.unlinkSync(req.file.path);

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'CSV parsing errors.',
                errors: errors.slice(0, 10)
            });
        }

        // Column mapping: try common variations
        const columnMap = {
            name: ['name', 'full_name', 'fullname', 'student_name', 'participant_name'],
            email: ['email', 'email_address', 'emailaddress', 'mail'],
            studentId: ['studentid', 'student_id', 'id', 'roll_no', 'rollno', 'enrollment', 'enrollment_no']
        };

        function findColumn(row, candidates) {
            for (const col of candidates) {
                if (row[col] !== undefined && row[col] !== '') return col;
            }
            return null;
        }

        if (data.length === 0) {
            return res.status(400).json({ success: false, message: 'CSV is empty.' });
        }

        const sampleRow = data[0];
        const nameCol = findColumn(sampleRow, columnMap.name);
        const emailCol = findColumn(sampleRow, columnMap.email);
        const studentIdCol = findColumn(sampleRow, columnMap.studentId);

        if (!nameCol || !emailCol || !studentIdCol) {
            return res.status(400).json({
                success: false,
                message: 'CSV must contain name, email, and studentId columns.',
                detectedColumns: Object.keys(sampleRow),
                mapping: { name: nameCol, email: emailCol, studentId: studentIdCol }
            });
        }

        // Check for existing participants to detect duplicates
        const existingStudentIds = await Participant.find({ eventId })
            .select('studentId')
            .lean();
        const existingSet = new Set(existingStudentIds.map(p => p.studentId));

        const newParticipants = [];
        const duplicates = [];
        const errors_list = [];

        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            const name = (row[nameCol] || '').trim();
            const email = (row[emailCol] || '').trim().toLowerCase();
            const studentId = (row[studentIdCol] || '').trim();

            if (!name || !email || !studentId) {
                errors_list.push({ row: i + 2, message: 'Missing required fields', data: row });
                continue;
            }

            if (existingSet.has(studentId)) {
                duplicates.push({ row: i + 2, studentId, name, email });
                continue;
            }

            // Mark as seen to detect intra-CSV duplicates
            existingSet.add(studentId);
            newParticipants.push({ name, email, studentId });
        }

        // BulkWrite new participants with QR tokens
        const bulkOps = [];
        const participantsWithTokens = [];

        for (const p of newParticipants) {
            const nonce = generateNonce();
            const tempId = new mongoose.Types.ObjectId();
            const qrToken = generateQrToken(eventId, tempId.toString(), nonce);
            const qrTokenHash = hashToken(qrToken);

            bulkOps.push({
                insertOne: {
                    document: {
                        _id: tempId,
                        eventId,
                        studentId: p.studentId,
                        name: p.name,
                        email: p.email,
                        qrToken,
                        qrTokenHash,
                        nonce,
                        status: 'registered'
                    }
                }
            });

            participantsWithTokens.push({
                ...p,
                qrToken,
                participantId: tempId
            });
        }

        let insertedCount = 0;
        if (bulkOps.length > 0) {
            const result = await Participant.bulkWrite(bulkOps, { ordered: false });
            insertedCount = result.insertedCount;
        }

        // Send emails (non-blocking)
        const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
        for (const p of participantsWithTokens) {
            try {
                await sendQrEmail({
                    to: p.email,
                    participantName: p.name,
                    eventName: event.name,
                    eventDate: event.date.toLocaleDateString(),
                    eventLocation: event.location,
                    qrToken: p.qrToken,
                    studentPortalUrl: `${clientUrl}/student/${event.slug}`
                });
            } catch (emailErr) {
                console.error(`Failed to send email to ${p.email}:`, emailErr.message);
            }
        }

        res.json({
            success: true,
            message: `Import complete.`,
            stats: {
                total: data.length,
                imported: insertedCount,
                duplicates: duplicates.length,
                errors: errors_list.length
            },
            duplicates: duplicates.slice(0, 20),
            errors: errors_list.slice(0, 20)
        });
    } catch (error) {
        console.error('CSV import error:', error);
        res.status(500).json({ success: false, message: 'Import failed.' });
    }
});

// GET /api/participants/:eventId - List participants with filters
router.get('/:eventId', authMiddleware, async (req, res) => {
    try {
        const { eventId } = req.params;
        const { status, search, page = 1, limit = 50 } = req.query;

        const filter = { eventId };
        if (status) filter.status = status;
        if (search) {
            filter.$or = [
                { email: { $regex: search, $options: 'i' } },
                { studentId: { $regex: search, $options: 'i' } },
                { name: { $regex: search, $options: 'i' } }
            ];
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const [participants, total] = await Promise.all([
            Participant.find(filter)
                .select('-qrToken')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(parseInt(limit))
                .lean(),
            Participant.countDocuments(filter)
        ]);

        res.json({
            success: true,
            participants,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                pages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        console.error('List participants error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch participants.' });
    }
});

// GET /api/participants/:eventId/stats - Participant stats
router.get('/:eventId/stats', authMiddleware, async (req, res) => {
    try {
        const { eventId } = req.params;
        const [total, checkedIn] = await Promise.all([
            Participant.countDocuments({ eventId }),
            Participant.countDocuments({ eventId, status: 'checked-in' })
        ]);

        res.json({
            success: true,
            stats: {
                total,
                checkedIn,
                pending: total - checkedIn,
                percentage: total > 0 ? Math.round((checkedIn / total) * 100) : 0
            }
        });
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch stats.' });
    }
});

// GET /api/participants/:eventId/qr/:participantId - Generate QR code image
router.get('/:eventId/qr/:participantId', async (req, res) => {
    try {
        const participant = await Participant.findOne({
            _id: req.params.participantId,
            eventId: req.params.eventId
        }).select('+qrToken');

        if (!participant) {
            return res.status(404).json({ success: false, message: 'Participant not found.' });
        }

        const qrDataUrl = await QRCode.toDataURL(participant.qrToken, {
            width: 300,
            margin: 2,
            color: { dark: '#000000', light: '#ffffff' }
        });

        res.json({ success: true, qrCode: qrDataUrl, participant: { name: participant.name, studentId: participant.studentId } });
    } catch (error) {
        console.error('QR generation error:', error);
        res.status(500).json({ success: false, message: 'Failed to generate QR code.' });
    }
});

module.exports = router;
