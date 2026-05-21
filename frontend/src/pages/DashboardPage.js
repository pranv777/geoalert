import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { alertAPI, subscriptionAPI } from '../services/api';
import AlertCard from '../components/alerts/AlertCard';
import LoadingSpinner from '../components/layout/LoadingSpinner';
import './DashboardPage.css';

const StatCard = ({ label, value, unit, color, icon }) => (
  <div className="stat-card" style={{ '--stat-color': color }}>
    <div className="stat-card__icon">{icon}</div>
    <div className="stat-card__body">
      <div className="stat-card__value">{value}<span className="stat-card__unit">{unit}</span></div>
      <div className="stat-card__label">{label}</div>
    </div>
  </div>
);

const DashboardPage = () => {
  const { user } = useAuth();
  const { connected, alerts: liveAlerts, requestNotificationPermission } = useSocket();
  const [nearbyAlerts, setNearbyAlerts] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [alertsRes, subRes] = await Promise.all([
        alertAPI.getNearby({
          longitude: user?.location?.coordinates?.[0] || 0,
          latitude: user?.location?.coordinates?.[1] || 0,
          radius: 20000,
        }).catch(() => ({ data: { alerts: [] } })),
        subscriptionAPI.getAll(),
      ]);
      setNearbyAlerts(alertsRes.data.alerts || []);
      setSubscriptions(subRes.data.subscriptions || []);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
    requestNotificationPermission();
  }, [fetchData, requestNotificationPermission]);

  const hasLocation = user?.location?.coordinates?.some(c => c !== 0);
  const activeAlerts = nearbyAlerts.filter(a => a.isActive);

  if (loading) return <LoadingSpinner size="inline" />;

  return (
    <div className="dashboard fade-in">
      {/* Header */}
      <div className="dashboard__header">
        <div>
          <h1 className="dashboard__greeting">
            Hey, <span className="text-cyan">{user?.name?.split(' ')[0]}</span>
          </h1>
          <p className="dashboard__subtitle">
            {connected ? 'Live alerts are active' : 'Reconnecting to alert service...'}
          </p>
        </div>
        <div className={`dashboard__live-badge ${connected ? 'dashboard__live-badge--on' : ''}`}>
          <span className="dashboard__live-dot" />
          {connected ? 'LIVE' : 'OFFLINE'}
        </div>
      </div>

      {/* Location warning */}
      {!hasLocation && (
        <div className="dashboard__warning">
          <span>⚠</span>
          <span>Your location isn't set. <Link to="/profile">Update it</Link> to receive accurate nearby alerts.</span>
        </div>
      )}

      {/* Stats */}
      <div className="dashboard__stats">
        <StatCard label="Active Alerts Nearby" value={activeAlerts.length} icon="◉" color="var(--accent-red)" />
        <StatCard label="Subscriptions" value={subscriptions.length} icon="◎" color="var(--accent-cyan)" />
        <StatCard label="Live Alerts" value={liveAlerts.length} icon="⚡" color="var(--accent-yellow)" />
        <StatCard label="Status" value={connected ? 'Online' : 'Offline'} icon="◈" color={connected ? 'var(--accent-green)' : 'var(--text-muted)'} />
      </div>

      <div className="dashboard__grid">
        {/* Nearby alerts */}
        <div className="dashboard__section">
          <div className="dashboard__section-header">
            <h2>Nearby Alerts</h2>
            <Link to="/alerts" className="dashboard__see-all">See all →</Link>
          </div>
          {activeAlerts.length === 0 ? (
            <div className="dashboard__empty">
              <span>✓</span>
              <p>No active alerts in your area</p>
            </div>
          ) : (
            <div className="dashboard__alerts-list">
              {activeAlerts.slice(0, 4).map(alert => (
                <AlertCard key={alert._id} alert={alert} />
              ))}
            </div>
          )}
        </div>

        {/* Live alerts from socket */}
        <div className="dashboard__section">
          <div className="dashboard__section-header">
            <h2>Live Feed</h2>
            {liveAlerts.length > 0 && (
              <span className="badge" style={{ background: 'rgba(255,51,102,0.1)', color: 'var(--accent-red)' }}>
                {liveAlerts.length} new
              </span>
            )}
          </div>
          {liveAlerts.length === 0 ? (
            <div className="dashboard__empty">
              <span>📡</span>
              <p>Listening for real-time alerts...</p>
            </div>
          ) : (
            <div className="dashboard__alerts-list">
              {liveAlerts.slice(0, 4).map((alert, i) => (
                <AlertCard key={alert.alertId || i} alert={{ ...alert, _id: alert.alertId, isActive: true, createdAt: alert.timestamp || new Date() }} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Subscriptions overview */}
      <div className="dashboard__section" style={{ marginTop: 24 }}>
        <div className="dashboard__section-header">
          <h2>My Alert Zones</h2>
          <Link to="/subscriptions" className="dashboard__see-all">Manage →</Link>
        </div>
        {subscriptions.length === 0 ? (
          <div className="dashboard__empty">
            <span>◎</span>
            <p>No subscriptions yet. <Link to="/subscriptions">Create one</Link> to start receiving alerts.</p>
          </div>
        ) : (
          <div className="dashboard__subs-grid">
            {subscriptions.map(sub => (
              <div key={sub._id} className={`sub-chip sub-chip--${sub.type}`}>
                <span className="sub-chip__type">{sub.type}</span>
                <span className="sub-chip__name">{sub.name}</span>
                <span className="sub-chip__radius">{(sub.radius / 1000).toFixed(1)}km</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
