import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import AlertToast from '../alerts/AlertToast';
import './Layout.css';

const NAV_ITEMS = [
  { to: '/dashboard', icon: '◈', label: 'Dashboard' },
  { to: '/map', icon: '⊕', label: 'Live Map' },
  { to: '/alerts', icon: '◉', label: 'Alerts' },
  { to: '/subscriptions', icon: '◎', label: 'Subscriptions' },
  { to: '/profile', icon: '○', label: 'Profile' },
];

const Layout = () => {
  const { user, logout } = useAuth();
  const { connected, alerts } = useSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const unreadCount = alerts.length;

  return (
    <div className="layout">
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar__header">
          <div className="sidebar__logo">
            <span className="sidebar__logo-icon">⬡</span>
            <span className="sidebar__logo-text">GeoAlert</span>
          </div>
          <div className={`sidebar__status ${connected ? 'sidebar__status--online' : ''}`}>
            <span className="sidebar__status-dot" />
            <span>{connected ? 'Live' : 'Offline'}</span>
          </div>
        </div>

        <nav className="sidebar__nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `sidebar__nav-item ${isActive ? 'sidebar__nav-item--active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sidebar__nav-icon">{item.icon}</span>
              <span className="sidebar__nav-label">{item.label}</span>
              {item.to === '/alerts' && unreadCount > 0 && (
                <span className="sidebar__nav-badge">{unreadCount}</span>
              )}
            </NavLink>
          ))}

          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `sidebar__nav-item ${isActive ? 'sidebar__nav-item--active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sidebar__nav-icon">⬟</span>
              <span className="sidebar__nav-label">Admin</span>
            </NavLink>
          )}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__user">
            <div className="sidebar__user-avatar">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="sidebar__user-info">
              <div className="sidebar__user-name">{user?.name}</div>
              <div className="sidebar__user-role">{user?.role}</div>
            </div>
          </div>
          <button className="sidebar__logout" onClick={logout} title="Logout">⏻</button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      {/* Main content */}
      <main className="main-content">
        <header className="topbar">
          <button className="topbar__menu-btn" onClick={() => setSidebarOpen(true)}>☰</button>
          <div className="topbar__right">
            <div className={`topbar__connection ${connected ? 'topbar__connection--online' : ''}`}>
              <span className="topbar__conn-dot" />
              <span className="topbar__conn-text">{connected ? 'Connected' : 'Disconnected'}</span>
            </div>
            {unreadCount > 0 && (
              <button className="topbar__alert-btn" onClick={() => navigate('/alerts')}>
                ◉ {unreadCount} alert{unreadCount !== 1 ? 's' : ''}
              </button>
            )}
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>

      {/* Alert toasts */}
      <AlertToast />
    </div>
  );
};

export default Layout;
