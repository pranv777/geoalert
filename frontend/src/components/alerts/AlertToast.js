import React, { useState, useEffect } from 'react';
import { useSocket } from '../../context/SocketContext';
import './AlertToast.css';

const SEVERITY_COLORS = {
  low: 'var(--severity-low)',
  medium: 'var(--severity-medium)',
  high: 'var(--severity-high)',
  critical: 'var(--severity-critical)',
};

const TYPE_ICONS = {
  weather: '🌩',
  traffic: '🚦',
  emergency: '🚨',
  system: '⚙️',
};

const Toast = ({ alert, onDismiss }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setVisible(true), 50);
    const t2 = setTimeout(() => {
      setVisible(false);
      setTimeout(() => onDismiss(alert.alertId), 300);
    }, 6000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [alert.alertId, onDismiss]);

  return (
    <div
      className={`alert-toast ${visible ? 'alert-toast--visible' : ''}`}
      style={{ '--severity-color': SEVERITY_COLORS[alert.severity] || SEVERITY_COLORS.medium }}
    >
      <div className="alert-toast__left">
        <span className="alert-toast__icon">{TYPE_ICONS[alert.type] || '📢'}</span>
      </div>
      <div className="alert-toast__body">
        <div className="alert-toast__title">{alert.title || `${alert.type} Alert`}</div>
        <div className="alert-toast__message">{alert.message}</div>
        <div className="alert-toast__meta">
          <span className="alert-toast__severity">{alert.severity?.toUpperCase()}</span>
          <span className="alert-toast__time">just now</span>
        </div>
      </div>
      <button className="alert-toast__close" onClick={() => onDismiss(alert.alertId)}>✕</button>
    </div>
  );
};

const AlertToast = () => {
  const { alerts, dismissAlert } = useSocket();
  // Show only the 3 most recent
  const visible = alerts.slice(0, 3);

  return (
    <div className="alert-toast-container">
      {visible.map(alert => (
        <Toast key={alert.alertId || Math.random()} alert={alert} onDismiss={dismissAlert} />
      ))}
    </div>
  );
};

export default AlertToast;
