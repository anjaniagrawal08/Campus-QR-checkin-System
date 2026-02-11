const crypto = require('crypto');

const HMAC_SECRET = process.env.QR_HMAC_SECRET || 'default-hmac-secret';

/**
 * Generate a signed QR token using HMAC-SHA256.
 * @param {string} eventId - The event ObjectId
 * @param {string} participantId - The participant ObjectId
 * @param {string} nonce - Random nonce for uniqueness
 * @returns {string} The signed token (hex)
 */
function generateQrToken(eventId, participantId, nonce) {
    const payload = `${eventId}:${participantId}:${nonce}`;
    const hmac = crypto.createHmac('sha256', HMAC_SECRET);
    hmac.update(payload);
    return hmac.digest('hex');
}

/**
 * Hash a raw token for storage (SHA-256).
 * This is stored in the database; the raw token goes to the participant.
 * @param {string} token - The raw HMAC token
 * @returns {string} SHA-256 hash (hex)
 */
function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Generate a random nonce.
 * @returns {string} 16-byte hex nonce
 */
function generateNonce() {
    return crypto.randomBytes(16).toString('hex');
}

module.exports = { generateQrToken, hashToken, generateNonce };
