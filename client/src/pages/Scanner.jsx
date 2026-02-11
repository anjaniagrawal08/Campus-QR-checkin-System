import { useState, useEffect, useRef, useCallback } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import axios from 'axios';

export default function Scanner() {
    const [events, setEvents] = useState([]);
    const [selectedEvent, setSelectedEvent] = useState('');
    const [scanning, setScanning] = useState(false);
    const [result, setResult] = useState(null);
    const [cameraError, setCameraError] = useState('');
    const [manualToken, setManualToken] = useState('');

    const videoRef = useRef(null);
    const readerRef = useRef(null);
    const controlsRef = useRef(null);

    // Beep audio (generated programmatically)
    const playBeep = useCallback((type) => {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);

            if (type === 'success') {
                osc.frequency.value = 880;
                gain.gain.value = 0.3;
            } else if (type === 'duplicate') {
                osc.frequency.value = 440;
                gain.gain.value = 0.3;
            } else {
                osc.frequency.value = 220;
                gain.gain.value = 0.4;
            }

            osc.start();
            osc.stop(ctx.currentTime + 0.15);
        } catch (e) {
            // Audio not available
        }
    }, []);

    const vibrate = useCallback((pattern) => {
        try {
            if (navigator.vibrate) navigator.vibrate(pattern);
        } catch (e) { }
    }, []);

    useEffect(() => {
        // Fetch events for the selector  (public - try with and without auth)
        const token = localStorage.getItem('token');
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        axios.get('/api/events', { headers })
            .then(res => setEvents(res.data.events || []))
            .catch(() => { });

        return () => stopScanning();
    }, []);

    const startScanning = async () => {
        if (!selectedEvent) return;
        setCameraError('');
        setResult(null);

        try {
            readerRef.current = new BrowserMultiFormatReader();
            const controls = await readerRef.current.decodeFromVideoDevice(
                undefined,
                videoRef.current,
                (scanResult, error) => {
                    if (scanResult) {
                        handleScan(scanResult.getText());
                    }
                }
            );
            controlsRef.current = controls;
            setScanning(true);
        } catch (err) {
            console.error('Camera error:', err);
            setCameraError(
                err.name === 'NotAllowedError'
                    ? 'Camera permission denied. Please allow camera access and try again.'
                    : 'Failed to access camera. Try a different browser or device.'
            );
        }
    };

    const stopScanning = () => {
        if (controlsRef.current) {
            controlsRef.current.stop();
            controlsRef.current = null;
        }
        setScanning(false);
    };

    const handleScan = async (token) => {
        // Prevent rapid duplicate scans
        if (result && Date.now() - result.timestamp < 2000) return;

        try {
            const res = await axios.post('/api/scan', { token });
            setResult({
                type: 'success',
                message: res.data.message,
                participant: res.data.participant,
                event: res.data.event,
                timestamp: Date.now()
            });
            playBeep('success');
            vibrate(200);
        } catch (err) {
            const status = err.response?.status;
            const data = err.response?.data;

            if (status === 409) {
                setResult({
                    type: 'duplicate',
                    message: data?.message || 'Already checked in',
                    participant: data?.participant,
                    timestamp: Date.now()
                });
                playBeep('duplicate');
                vibrate([100, 50, 100]);
            } else {
                setResult({
                    type: 'invalid',
                    message: data?.message || 'Invalid QR code',
                    timestamp: Date.now()
                });
                playBeep('invalid');
                vibrate([200, 100, 200]);
            }
        }
    };

    const handleManualSubmit = (e) => {
        e.preventDefault();
        if (manualToken.trim()) {
            handleScan(manualToken.trim());
            setManualToken('');
        }
    };

    return (
        <div className="scanner-page">
            <div className="scanner-container">
                <div className="scanner-header">
                    <h1>📷 QR Scanner</h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: '4px', fontSize: '14px' }}>
                        Scan participant QR codes for instant check-in
                    </p>
                </div>

                {/* Event Selector */}
                <div className="card" style={{ marginBottom: '16px' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Select Event</label>
                        <select
                            className="form-input"
                            value={selectedEvent}
                            onChange={(e) => setSelectedEvent(e.target.value)}
                        >
                            <option value="">Choose an event...</option>
                            {events.map((ev) => (
                                <option key={ev._id} value={ev._id}>{ev.name}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Camera Controls */}
                <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                    {!scanning ? (
                        <button
                            className="btn btn-primary btn-lg"
                            style={{ flex: 1 }}
                            onClick={startScanning}
                            disabled={!selectedEvent}
                        >
                            📷 Start Scanning
                        </button>
                    ) : (
                        <button className="btn btn-danger btn-lg" style={{ flex: 1 }} onClick={stopScanning}>
                            ⏹ Stop Scanner
                        </button>
                    )}
                </div>

                {cameraError && (
                    <div className="alert alert-error">
                        <span>📷</span> {cameraError}
                    </div>
                )}

                {/* Video Container */}
                <div className="video-container" style={{ display: scanning ? 'block' : 'none' }}>
                    <video ref={videoRef} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div className="scan-overlay">
                        <div className="scan-frame" />
                    </div>
                </div>

                {!scanning && !cameraError && (
                    <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
                        <div style={{ fontSize: '64px', marginBottom: '12px' }}>📱</div>
                        <p style={{ color: 'var(--text-muted)' }}>Select an event and start scanning to begin check-in</p>
                    </div>
                )}

                {/* Scan Result */}
                {result && (
                    <div className={`scan-result ${result.type}`}>
                        <div className="result-icon">
                            {result.type === 'success' ? '✅' : result.type === 'duplicate' ? '⚠️' : '❌'}
                        </div>
                        {result.participant && (
                            <div className="result-name">{result.participant.name}</div>
                        )}
                        <div className="result-message" style={{
                            color: result.type === 'success' ? 'var(--success)' : result.type === 'duplicate' ? 'var(--warning)' : 'var(--danger)'
                        }}>
                            {result.message}
                        </div>
                        {result.participant?.studentId && (
                            <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
                                ID: {result.participant.studentId}
                            </div>
                        )}
                    </div>
                )}

                {/* Manual Entry Fallback */}
                <div className="manual-entry">
                    <h3>⌨️ Manual Entry (if camera unavailable)</h3>
                    <form onSubmit={handleManualSubmit} className="manual-entry-row">
                        <input
                            type="text"
                            className="form-input"
                            placeholder="Paste QR token here..."
                            value={manualToken}
                            onChange={(e) => setManualToken(e.target.value)}
                        />
                        <button type="submit" className="btn btn-primary">Check In</button>
                    </form>
                </div>

                {/* Quick link */}
                <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: 'var(--text-muted)' }}>
                    <a href="/login" style={{ color: 'var(--accent-primary)' }}>Admin Login</a>
                    {' · '}
                    <a href="/dashboard" style={{ color: 'var(--accent-primary)' }}>Dashboard</a>
                </div>
            </div>
        </div>
    );
}
