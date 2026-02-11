import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import axios from 'axios';

export default function StudentPortal() {
    const { slug } = useParams();
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [studentId, setStudentId] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [data, setData] = useState(null);
    const [events, setEvents] = useState([]);
    const [loadingEvents, setLoadingEvents] = useState(false);

    // If no slug, load event list so student can pick one
    useEffect(() => {
        if (!slug) {
            setLoadingEvents(true);
            axios.get('/api/student/events')
                .then(res => setEvents(res.data.events || []))
                .catch(() => setError('Failed to load events.'))
                .finally(() => setLoadingEvents(false));
        }
    }, [slug]);

    const handleVerify = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const res = await axios.post('/api/student/verify', {
                eventSlug: slug,
                email,
                studentId
            });
            setData(res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Verification failed. Please check your details.');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (d) => new Date(d).toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });

    // If no slug provided, show event picker
    if (!slug) {
        return (
            <div className="student-page">
                <div className="student-container">
                    <div className="login-card">
                        <div className="login-header">
                            <div className="login-icon">🎓</div>
                            <h2>Student Check-in Portal</h2>
                            <p>Select your event to view your QR code</p>
                        </div>

                        {error && (
                            <div className="alert alert-error">
                                <span>⚠️</span> {error}
                            </div>
                        )}

                        {loadingEvents ? (
                            <div style={{ textAlign: 'center', padding: '40px 0' }}>
                                <div className="spinner"></div>
                                <p style={{ color: 'var(--text-muted)', marginTop: '12px' }}>Loading events...</p>
                            </div>
                        ) : events.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                                <p style={{ fontSize: '48px', marginBottom: '12px' }}>📭</p>
                                <p>No events available right now.</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {events.map(event => (
                                    <button
                                        key={event._id}
                                        className="btn"
                                        onClick={() => navigate(`/student/${event.slug}`)}
                                        style={{
                                            display: 'block',
                                            width: '100%',
                                            textAlign: 'left',
                                            padding: '16px',
                                            background: 'var(--bg-glass)',
                                            border: '1px solid var(--border-glass)',
                                            borderRadius: 'var(--radius-md)',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease'
                                        }}
                                    >
                                        <div style={{ fontWeight: 600, fontSize: '15px', color: 'var(--accent-primary)' }}>
                                            {event.name}
                                        </div>
                                        <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                                            📅 {formatDate(event.date)} &nbsp;•&nbsp; 📍 {event.location}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: 'var(--text-muted)' }}>
                        Powered by Campus QR Check-in
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="student-page">
            <div className="student-container">
                <div className="login-card">
                    <div className="login-header">
                        <div className="login-icon">🎟️</div>
                        <h2>Your Event QR Code</h2>
                        <p>Verify your identity to view your check-in QR code</p>
                    </div>

                    {!data ? (
                        <>
                            {error && (
                                <div className="alert alert-error">
                                    <span>⚠️</span> {error}
                                </div>
                            )}

                            <form onSubmit={handleVerify}>
                                <div className="form-group">
                                    <label className="form-label">Email Address</label>
                                    <input
                                        type="email"
                                        className="form-input"
                                        placeholder="your.email@campus.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Student ID</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        placeholder="e.g., STU001"
                                        value={studentId}
                                        onChange={(e) => setStudentId(e.target.value)}
                                        required
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="btn btn-primary btn-lg"
                                    style={{ width: '100%' }}
                                    disabled={loading}
                                >
                                    {loading ? 'Verifying...' : 'View My QR Code'}
                                </button>
                            </form>

                            <button
                                className="btn btn-secondary"
                                style={{ width: '100%', marginTop: '12px' }}
                                onClick={() => navigate('/student')}
                            >
                                ← Back to Events
                            </button>
                        </>
                    ) : (
                        <div style={{ animation: 'slideUp 0.3s ease' }}>
                            {/* Event Info */}
                            <div style={{
                                background: 'var(--bg-glass)',
                                borderRadius: 'var(--radius-md)',
                                padding: '16px',
                                marginBottom: '20px',
                                border: '1px solid var(--border-glass)'
                            }}>
                                <h3 style={{ color: 'var(--accent-primary)', fontSize: '18px', fontWeight: 700 }}>
                                    {data.event.name}
                                </h3>
                                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                                    📅 {formatDate(data.event.date)}
                                </p>
                                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                                    📍 {data.event.location}
                                </p>
                            </div>

                            {/* Participant Info */}
                            <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                                <div style={{ fontSize: '16px', fontWeight: 600 }}>{data.participant.name}</div>
                                <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                                    {data.participant.email} • {data.participant.studentId}
                                </div>
                                <span className={`badge ${data.participant.status === 'checked-in' ? 'badge-success' : 'badge-info'}`}
                                    style={{ marginTop: '8px', display: 'inline-flex' }}>
                                    {data.participant.status === 'checked-in' ? '✅ Already Checked In' : '🔵 Ready for Check-in'}
                                </span>
                            </div>

                            {/* QR Code */}
                            {data.qrCode ? (
                                <div className="qr-display">
                                    <img src={data.qrCode} alt="Your QR Code" style={{ maxWidth: '250px' }} />
                                </div>
                            ) : (
                                <div className="qr-display">
                                    <QRCodeSVG value={`qr-${data.participant.studentId}`} size={250} />
                                </div>
                            )}

                            <p style={{
                                textAlign: 'center',
                                fontSize: '13px',
                                color: 'var(--text-muted)',
                                marginTop: '12px'
                            }}>
                                Show this QR code at the event entrance for instant check-in
                            </p>

                            <button
                                className="btn btn-secondary"
                                style={{ width: '100%', marginTop: '16px' }}
                                onClick={() => { setData(null); setEmail(''); setStudentId(''); }}
                            >
                                ← Verify Different Student
                            </button>
                        </div>
                    )}
                </div>

                <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: 'var(--text-muted)' }}>
                    Powered by Campus QR Check-in
                </div>
            </div>
        </div>
    );
}
