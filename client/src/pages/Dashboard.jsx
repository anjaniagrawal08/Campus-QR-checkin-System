import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { API } from '../context/AuthContext';

export default function Dashboard() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [formData, setFormData] = useState({ name: '', date: '', location: '', description: '' });
    const [formError, setFormError] = useState('');
    const [creating, setCreating] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        fetchEvents();
    }, []);

    const fetchEvents = async () => {
        try {
            const res = await API.get('/events');
            setEvents(res.data.events);
        } catch (err) {
            console.error('Failed to fetch events:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        setFormError('');
        setCreating(true);
        try {
            await API.post('/events', formData);
            setShowModal(false);
            setFormData({ name: '', date: '', location: '', description: '' });
            fetchEvents();
        } catch (err) {
            setFormError(err.response?.data?.message || 'Failed to create event.');
        } finally {
            setCreating(false);
        }
    };

    const formatDate = (dateStr) => {
        return new Date(dateStr).toLocaleDateString('en-US', {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const totalParticipants = events.reduce((sum, e) => sum + (e.participantCount || 0), 0);
    const totalCheckedIn = events.reduce((sum, e) => sum + (e.checkedInCount || 0), 0);

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Dashboard</h1>
                    <p className="page-subtitle">Manage your campus events</p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                    ➕ Create Event
                </button>
            </div>

            {/* Stats */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-value accent">{events.length}</div>
                    <div className="stat-label">Total Events</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value info">{totalParticipants}</div>
                    <div className="stat-label">Total Participants</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value success">{totalCheckedIn}</div>
                    <div className="stat-label">Checked In</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value warning">{totalParticipants - totalCheckedIn}</div>
                    <div className="stat-label">Pending</div>
                </div>
            </div>

            {/* Event Cards */}
            {loading ? (
                <div className="loading-container"><div className="spinner"></div></div>
            ) : events.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">📅</div>
                    <h3>No events yet</h3>
                    <p>Create your first event to get started with QR check-ins.</p>
                    <button className="btn btn-primary" style={{ marginTop: '20px' }} onClick={() => setShowModal(true)}>
                        Create Your First Event
                    </button>
                </div>
            ) : (
                <div className="events-grid">
                    {events.map((event) => (
                        <div key={event._id} className="card event-card" onClick={() => navigate(`/events/${event._id}`)}>
                            <div className="event-date">📅 {formatDate(event.date)}</div>
                            <div className="event-name">{event.name}</div>
                            <div className="event-location">📍 {event.location}</div>
                            <div className="event-stats">
                                <div className="event-stat">
                                    <span>{event.participantCount || 0}</span> registered
                                </div>
                                <div className="event-stat">
                                    <span style={{ color: 'var(--success)' }}>{event.checkedInCount || 0}</span> checked in
                                </div>
                            </div>
                            {(event.participantCount || 0) > 0 && (
                                <div style={{ marginTop: '12px' }}>
                                    <div className="progress-bar">
                                        <div
                                            className="progress-fill"
                                            style={{ width: `${Math.round(((event.checkedInCount || 0) / event.participantCount) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Create Event Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Create New Event</h2>
                            <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
                        </div>
                        <form onSubmit={handleCreate}>
                            <div className="modal-body">
                                {formError && <div className="alert alert-error"><span>⚠️</span> {formError}</div>}
                                <div className="form-group">
                                    <label className="form-label">Event Name</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        placeholder="e.g., Tech Fest 2026"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Date & Time</label>
                                    <input
                                        type="datetime-local"
                                        className="form-input"
                                        value={formData.date}
                                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Location</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        placeholder="e.g., Main Auditorium"
                                        value={formData.location}
                                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Description (optional)</label>
                                    <textarea
                                        className="form-input"
                                        placeholder="Brief description of the event..."
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={creating}>
                                    {creating ? 'Creating...' : 'Create Event'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
