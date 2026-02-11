import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import { API } from '../context/AuthContext';

export default function EventDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const [event, setEvent] = useState(null);
    const [participants, setParticipants] = useState([]);
    const [stats, setStats] = useState({ total: 0, checkedIn: 0, pending: 0, percentage: 0 });
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');

    // CSV state
    const [csvPreview, setCsvPreview] = useState(null);
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState(null);

    // Edit / Delete
    const [showEdit, setShowEdit] = useState(false);
    const [editData, setEditData] = useState({});
    const [saving, setSaving] = useState(false);

    useEffect(() => { fetchAll(); }, [id]);
    useEffect(() => { fetchParticipants(); }, [filter, search]);

    const fetchAll = async () => {
        try {
            const [eventRes, statsRes] = await Promise.all([
                API.get(`/events/${id}`),
                API.get(`/participants/${id}/stats`)
            ]);
            setEvent(eventRes.data.event);
            setStats(statsRes.data.stats);
            setEditData({
                name: eventRes.data.event.name,
                date: new Date(eventRes.data.event.date).toISOString().slice(0, 16),
                location: eventRes.data.event.location,
                description: eventRes.data.event.description || ''
            });
            fetchParticipants();
        } catch (err) {
            console.error('Failed to load event:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchParticipants = async () => {
        try {
            const params = {};
            if (filter !== 'all') params.status = filter;
            if (search) params.search = search;
            const res = await API.get(`/participants/${id}`, { params });
            setParticipants(res.data.participants);
        } catch (err) {
            console.error('Failed to fetch participants:', err);
        }
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            preview: 5,
            complete: (results) => {
                setCsvPreview({
                    file,
                    headers: results.meta.fields,
                    rows: results.data,
                    totalRows: '(parsing...)'
                });
                // Full parse for count
                Papa.parse(file, {
                    header: true,
                    skipEmptyLines: true,
                    complete: (full) => {
                        setCsvPreview(prev => ({ ...prev, totalRows: full.data.length }));
                    }
                });
            }
        });
    };

    const handleImport = async () => {
        if (!csvPreview?.file) return;
        setImporting(true);
        setImportResult(null);

        const formData = new FormData();
        formData.append('csv', csvPreview.file);

        try {
            const res = await API.post(`/participants/${id}/import`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setImportResult(res.data);
            setCsvPreview(null);
            fetchAll();
        } catch (err) {
            setImportResult({ success: false, message: err.response?.data?.message || 'Import failed.' });
        } finally {
            setImporting(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await API.put(`/events/${id}`, editData);
            setShowEdit(false);
            fetchAll();
        } catch (err) {
            console.error('Update failed:', err);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!window.confirm('Delete this event and all its participants? This cannot be undone.')) return;
        try {
            await API.delete(`/events/${id}`);
            navigate('/dashboard');
        } catch (err) {
            console.error('Delete failed:', err);
        }
    };

    const formatDate = (d) => new Date(d).toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });

    if (loading) return <div className="loading-container"><div className="spinner"></div></div>;
    if (!event) return <div className="empty-state"><h3>Event not found</h3></div>;

    return (
        <div>
            <button className="back-btn" onClick={() => navigate('/dashboard')}>← Back to Dashboard</button>

            {/* Event Header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">{event.name}</h1>
                    <p className="page-subtitle">📅 {formatDate(event.date)} &nbsp;•&nbsp; 📍 {event.location}</p>
                    {event.description && <p style={{ color: 'var(--text-muted)', marginTop: '4px', fontSize: '14px' }}>{event.description}</p>}
                    <p style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '4px' }}>
                        Slug: <code style={{ color: 'var(--accent-primary)' }}>{event.slug}</code>
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => setShowEdit(true)}>✏️ Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={handleDelete}>🗑️ Delete</button>
                </div>
            </div>

            {/* Stats */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-value accent">{stats.total}</div>
                    <div className="stat-label">Registered</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value success">{stats.checkedIn}</div>
                    <div className="stat-label">Checked In</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value warning">{stats.pending}</div>
                    <div className="stat-label">Pending</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value info">{stats.percentage}%</div>
                    <div className="stat-label">Attendance</div>
                    <div className="progress-bar" style={{ marginTop: '8px' }}>
                        <div className="progress-fill" style={{ width: `${stats.percentage}%` }} />
                    </div>
                </div>
            </div>

            {/* CSV Upload */}
            <div className="card" style={{ marginBottom: '24px' }}>
                <div className="card-header">
                    <h3 className="card-title">📤 Import Participants</h3>
                </div>

                {importResult && (
                    <div className={`alert ${importResult.success ? 'alert-success' : 'alert-error'}`}>
                        <span>{importResult.success ? '✅' : '⚠️'}</span>
                        {importResult.success
                            ? `Imported ${importResult.stats?.imported} participants (${importResult.stats?.duplicates} duplicates skipped)`
                            : importResult.message
                        }
                    </div>
                )}

                {!csvPreview ? (
                    <div className="upload-zone" onClick={() => fileInputRef.current?.click()}>
                        <div className="upload-icon">📁</div>
                        <div className="upload-text">Click to upload CSV file</div>
                        <div className="upload-hint">Columns: name, email, studentId (or similar variations)</div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".csv"
                            onChange={handleFileSelect}
                            style={{ display: 'none' }}
                        />
                    </div>
                ) : (
                    <div>
                        <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
                                📄 {csvPreview.file.name} — <strong>{csvPreview.totalRows}</strong> rows detected
                            </span>
                            <button className="btn btn-secondary btn-sm" onClick={() => { setCsvPreview(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}>
                                Cancel
                            </button>
                        </div>

                        <div className="table-container" style={{ marginBottom: '16px' }}>
                            <table>
                                <thead>
                                    <tr>
                                        {csvPreview.headers.map((h) => <th key={h}>{h}</th>)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {csvPreview.rows.slice(0, 5).map((row, i) => (
                                        <tr key={i}>
                                            {csvPreview.headers.map((h) => <td key={h}>{row[h]}</td>)}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <button className="btn btn-primary" onClick={handleImport} disabled={importing}>
                            {importing ? 'Importing...' : `Import ${csvPreview.totalRows} Participants`}
                        </button>
                    </div>
                )}
            </div>

            {/* Participants Table */}
            <div className="card">
                <div className="card-header">
                    <h3 className="card-title">👥 Participants</h3>
                </div>

                <div className="filter-bar">
                    {['all', 'registered', 'checked-in'].map((f) => (
                        <button
                            key={f}
                            className={`filter-btn ${filter === f ? 'active' : ''}`}
                            onClick={() => setFilter(f)}
                        >
                            {f === 'all' ? 'All' : f === 'registered' ? '🟡 Pending' : '✅ Checked In'}
                        </button>
                    ))}
                    <div className="search-bar" style={{ marginLeft: 'auto' }}>
                        <span className="search-icon">🔍</span>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="Search by name, email, or ID..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            style={{ paddingLeft: '42px' }}
                        />
                    </div>
                </div>

                {participants.length === 0 ? (
                    <div className="empty-state" style={{ padding: '40px' }}>
                        <div className="empty-icon">👥</div>
                        <h3>No participants found</h3>
                        <p>Upload a CSV to add participants to this event.</p>
                    </div>
                ) : (
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Email</th>
                                    <th>Student ID</th>
                                    <th>Status</th>
                                    <th>Check-in Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                {participants.map((p) => (
                                    <tr key={p._id}>
                                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{p.name}</td>
                                        <td>{p.email}</td>
                                        <td><code style={{ color: 'var(--accent-primary)' }}>{p.studentId}</code></td>
                                        <td>
                                            <span className={`badge ${p.status === 'checked-in' ? 'badge-success' : 'badge-warning'}`}>
                                                {p.status === 'checked-in' ? '✅ Checked In' : '🟡 Pending'}
                                            </span>
                                        </td>
                                        <td style={{ fontSize: '13px' }}>
                                            {p.checkInTime ? new Date(p.checkInTime).toLocaleTimeString() : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Edit Modal */}
            {showEdit && (
                <div className="modal-overlay" onClick={() => setShowEdit(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Edit Event</h2>
                            <button className="modal-close" onClick={() => setShowEdit(false)}>✕</button>
                        </div>
                        <form onSubmit={handleUpdate}>
                            <div className="modal-body">
                                <div className="form-group">
                                    <label className="form-label">Event Name</label>
                                    <input type="text" className="form-input" value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Date & Time</label>
                                    <input type="datetime-local" className="form-input" value={editData.date} onChange={(e) => setEditData({ ...editData, date: e.target.value })} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Location</label>
                                    <input type="text" className="form-input" value={editData.location} onChange={(e) => setEditData({ ...editData, location: e.target.value })} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Description</label>
                                    <textarea className="form-input" value={editData.description} onChange={(e) => setEditData({ ...editData, description: e.target.value })} />
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowEdit(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
