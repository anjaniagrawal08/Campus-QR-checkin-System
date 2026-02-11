import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="app-layout">
            {/* Mobile Nav Toggle */}
            <button className="mobile-nav-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
                {sidebarOpen ? '✕' : '☰'}
            </button>

            {/* Sidebar Overlay */}
            <div
                className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
                onClick={() => setSidebarOpen(false)}
            />

            {/* Sidebar */}
            <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
                <div className="sidebar-logo">
                    <div className="logo-icon">🎟️</div>
                    <h1>QR Check-in</h1>
                </div>

                <nav className="sidebar-nav">
                    <NavLink
                        to="/dashboard"
                        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                        onClick={() => setSidebarOpen(false)}
                    >
                        <span className="nav-icon">📊</span>
                        Dashboard
                    </NavLink>
                    <NavLink
                        to="/scanner"
                        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                        onClick={() => setSidebarOpen(false)}
                    >
                        <span className="nav-icon">📷</span>
                        Scanner
                    </NavLink>
                </nav>

                <div className="sidebar-footer">
                    <div style={{ padding: '8px 16px', marginBottom: '8px' }}>
                        <div style={{ fontSize: '14px', fontWeight: 600 }}>{user?.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{user?.email}</div>
                    </div>
                    <button className="nav-link" onClick={handleLogout} style={{ width: '100%' }}>
                        <span className="nav-icon">🚪</span>
                        Logout
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                {children}
            </main>
        </div>
    );
}
