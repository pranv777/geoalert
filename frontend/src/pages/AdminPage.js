import React, { useState, useEffect, useCallback } from 'react';
import { adminAPI, alertAPI } from '../services/api';
import LoadingSpinner from '../components/layout/LoadingSpinner';
import './AdminPage.css';

const StatBlock = ({ label, value, color }) => (
  <div className="admin-stat" style={{ '--col': color }}>
    <div className="admin-stat__value">{value}</div>
    <div className="admin-stat__label">{label}</div>
  </div>
);

const AdminPage = () => {
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [broadcastForm, setBroadcastForm] = useState({ title: '', message: '', type: 'system', severity: 'medium' });
  const [broadcastStatus, setBroadcastStatus] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [userTotal, setUserTotal] = useState(0);
  const [activeTab, setActiveTab] = useState('overview');

  const fetchData = useCallback(async () => {
    try {
      const [statsRes, analyticsRes, usersRes] = await Promise.all([
        adminAPI.getStats(),
        alertAPI.getAnalytics(),
        adminAPI.getUsers({ page: userPage, limit: 15 }),
      ]);
      setStats(statsRes.data.stats);
      setAnalytics(analyticsRes.data.analytics);
      setUsers(usersRes.data.users || []);
      setUserTotal(usersRes.data.total || 0);
    } catch (err) {
      console.error('Admin fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [userPage]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleBroadcast = async (e) => {
    e.preventDefault();
    setBroadcastStatus('');
    try {
      await adminAPI.broadcast(broadcastForm);
      setBroadcastStatus('✓ Broadcast sent to all connected users!');
      setBroadcastForm({ title: '', message: '', type: 'system', severity: 'medium' });
    } catch (err) {
      setBroadcastStatus(err.response?.data?.error || '✗ Failed to send broadcast');
    }
  };

  const handleDeactivateUser = async (id) => {
    if (!window.confirm('Deactivate this user?')) return;
    try {
      await adminAPI.deactivateUser(id);
      setUsers(prev => prev.map(u => u._id === id ? { ...u, isActive: false } : u));
    } catch (err) {
      console.error(err);
    }
  };

  const handlePromoteUser = async (id) => {
    if (!window.confirm('Promote this user to admin?')) return;
    try {
      await adminAPI.updateRole(id, 'admin');
      setUsers(prev => prev.map(u => u._id === id ? { ...u, role: 'admin' } : u));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <LoadingSpinner size="inline" />;

  const typeColors = { weather: '#00d4ff', traffic: '#ffd60a', emergency: '#ff3366', system: '#7c3aed' };
  const sevColors = { low: '#00ff9d', medium: '#ffd60a', high: '#ff6b35', critical: '#ff3366' };

  return (
    <div className="admin-page fade-in">
      <div className="admin-page__header">
        <div>
          <h1>Admin <span className="text-cyan">Panel</span></h1>
          <p className="text-secondary">System overview and management</p>
        </div>
        <span className="badge" style={{ background: 'rgba(124,58,237,0.15)', color: 'var(--accent-purple)', fontSize: '0.75rem' }}>
          ⬟ ADMIN
        </span>
      </div>

      {/* Tabs */}
      <div className="admin-tabs">
        {[['overview','Overview'],['users','Users'],['broadcast','Broadcast']].map(([key, label]) => (
          <button
            key={key}
            className={`admin-tab ${activeTab === key ? 'admin-tab--active' : ''}`}
            onClick={() => setActiveTab(key)}
          >{label}</button>
        ))}
      </div>

      {/* Overview */}
      {activeTab === 'overview' && (
        <div className="admin-overview fade-in">
          {/* System stats */}
          <div className="admin-stats-row">
            <StatBlock label="Active Users" value={stats?.users ?? '—'} color="var(--accent-cyan)" />
            <StatBlock label="Total Alerts" value={stats?.alerts ?? '—'} color="var(--accent-orange)" />
            <StatBlock label="Active Alerts" value={stats?.activeAlerts ?? '—'} color="var(--accent-red)" />
            <StatBlock label="Subscriptions" value={stats?.subscriptions ?? '—'} color="var(--accent-green)" />
            <StatBlock label="Total Notifications" value={analytics?.totalNotifications ?? '—'} color="var(--accent-yellow)" />
          </div>

          {analytics && (
            <div className="admin-analytics-grid">
              {/* Alerts by type */}
              <div className="card">
                <h3 className="admin-chart-title">Alerts by Type</h3>
                <div className="admin-bar-chart">
                  {(analytics.byType || []).map(({ _id, count, avgAffected }) => {
                    const max = Math.max(...analytics.byType.map(t => t.count), 1);
                    return (
                      <div key={_id} className="admin-bar-row">
                        <span className="admin-bar-label" style={{ color: typeColors[_id] || 'var(--text-secondary)' }}>{_id}</span>
                        <div className="admin-bar-track">
                          <div
                            className="admin-bar-fill"
                            style={{ width: `${(count / max) * 100}%`, background: typeColors[_id] || 'var(--accent-cyan)' }}
                          />
                        </div>
                        <span className="admin-bar-val mono">{count}</span>
                        <span className="admin-bar-sub text-muted">~{Math.round(avgAffected || 0)} notified</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Alerts by severity */}
              <div className="card">
                <h3 className="admin-chart-title">Alerts by Severity</h3>
                <div className="admin-sev-grid">
                  {(analytics.bySeverity || []).map(({ _id, count }) => (
                    <div key={_id} className="admin-sev-card" style={{ '--sev-col': sevColors[_id] || '#888' }}>
                      <div className="admin-sev-count mono">{count}</div>
                      <div className="admin-sev-label">{_id}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent alerts */}
              <div className="card admin-recent">
                <h3 className="admin-chart-title">Recent Alerts</h3>
                <div className="admin-recent-list">
                  {(analytics.recentAlerts || []).map(alert => (
                    <div key={alert._id} className="admin-recent-item">
                      <span className="admin-recent-type" style={{ color: typeColors[alert.type] }}>{alert.type}</span>
                      <span className="admin-recent-title">{alert.title}</span>
                      <span className="admin-recent-affected text-muted mono">{alert.affectedCount} users</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Users */}
      {activeTab === 'users' && (
        <div className="admin-users fade-in">
          <div className="admin-users__header">
            <h3>Registered Users <span className="text-muted mono" style={{ fontSize: '0.8rem' }}>({userTotal} total)</span></h3>
          </div>
          <div className="admin-users-table">
            <div className="admin-users-thead">
              <span>Name</span>
              <span>Email</span>
              <span>Role</span>
              <span>Status</span>
              <span>Last Seen</span>
              <span>Actions</span>
            </div>
            {users.map(u => (
              <div key={u._id} className={`admin-users-row ${!u.isActive ? 'admin-users-row--inactive' : ''}`}>
                <span className="admin-users-name">{u.name}</span>
                <span className="admin-users-email text-secondary">{u.email}</span>
                <span>
                  <span className={`badge ${u.role === 'admin' ? 'admin-badge-admin' : 'admin-badge-user'}`}>{u.role}</span>
                </span>
                <span>
                  <span className={`badge ${u.isActive ? 'admin-badge-active' : 'admin-badge-inactive'}`}>
                    {u.isActive ? 'active' : 'inactive'}
                  </span>
                </span>
                <span className="text-muted mono" style={{ fontSize: '0.72rem' }}>
                  {u.lastSeen ? new Date(u.lastSeen).toLocaleDateString() : '—'}
                </span>
                <span className="admin-users-actions">
                  {u.role !== 'admin' && u.isActive && (
                    <button className="btn btn-secondary btn-sm" onClick={() => handlePromoteUser(u._id)}>Promote</button>
                  )}
                  {u.isActive && (
                    <button className="btn btn-danger btn-sm" onClick={() => handleDeactivateUser(u._id)}>Deactivate</button>
                  )}
                </span>
              </div>
            ))}
          </div>
          {userTotal > 15 && (
            <div className="admin-pagination">
              <button className="btn btn-secondary btn-sm" disabled={userPage <= 1} onClick={() => setUserPage(p => p - 1)}>← Prev</button>
              <span className="text-muted mono" style={{ fontSize: '0.8rem' }}>Page {userPage} of {Math.ceil(userTotal / 15)}</span>
              <button className="btn btn-secondary btn-sm" disabled={userPage >= Math.ceil(userTotal / 15)} onClick={() => setUserPage(p => p + 1)}>Next →</button>
            </div>
          )}
        </div>
      )}

      {/* Broadcast */}
      {activeTab === 'broadcast' && (
        <div className="admin-broadcast fade-in">
          <div className="card admin-broadcast-card">
            <h3>Broadcast to All Users</h3>
            <p className="text-secondary" style={{ fontSize: '0.85rem', marginBottom: 20 }}>
              Send a real-time notification to every currently connected user, regardless of location.
            </p>
            <form onSubmit={handleBroadcast} className="admin-broadcast-form">
              <div className="admin-broadcast-row">
                <div className="admin-field">
                  <label>Type</label>
                  <select value={broadcastForm.type} onChange={e => setBroadcastForm(f => ({ ...f, type: e.target.value }))}>
                    {['system','weather','traffic','emergency'].map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="admin-field">
                  <label>Severity</label>
                  <select value={broadcastForm.severity} onChange={e => setBroadcastForm(f => ({ ...f, severity: e.target.value }))}>
                    {['low','medium','high','critical'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="admin-field" style={{ flex: 3 }}>
                  <label>Title</label>
                  <input
                    value={broadcastForm.title}
                    onChange={e => setBroadcastForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="Broadcast title"
                    required
                  />
                </div>
              </div>
              <div className="admin-field">
                <label>Message</label>
                <textarea
                  value={broadcastForm.message}
                  onChange={e => setBroadcastForm(f => ({ ...f, message: e.target.value }))}
                  placeholder="Broadcast message visible to all users..."
                  rows={4}
                  required
                  style={{ resize: 'vertical' }}
                />
              </div>
              {broadcastStatus && (
                <div className={broadcastStatus.startsWith('✓') ? 'admin-ok' : 'admin-err'}>{broadcastStatus}</div>
              )}
              <button type="submit" className="btn btn-primary">⚡ Send Broadcast</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPage;
