import React from 'react';
import { formatDistanceToNow } from 'date-fns';
import './AlertCard.css';

const TYPE_ICONS = { weather: '🌩', traffic: '🚦', emergency: '🚨', system: '⚙️' };
const SEVERITY_LABELS = { low: 'LOW', medium: 'MED', high: 'HIGH', critical: 'CRIT' };

const AlertCard = ({ alert, onDeactivate, isAdmin }) => {
  const timeAgo = formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true });

  return (
    <div className={`alert-card alert-card--${alert.severity} alert-card--${alert.type}`}>
      <div className="alert-card__header">
        <span className="alert-card__icon">{TYPE_ICONS[alert.type] || '📢'}</span>
        <div className="alert-card__badges">
          <span className={`badge alert-card__type-badge alert-card__type-badge--${alert.type}`}>
            {alert.type}
          </span>
          <span className={`badge alert-card__sev-badge alert-card__sev-badge--${alert.severity}`}>
            {SEVERITY_LABELS[alert.severity] || alert.severity}
          </span>
        </div>
        {isAdmin && alert.isActive && (
          <button
            className="alert-card__deactivate"
            onClick={() => onDeactivate(alert._id)}
            title="Deactivate alert"
          >✕</button>
        )}
      </div>

      <div className="alert-card__title">{alert.title}</div>
      <div className="alert-card__message">{alert.message}</div>

      <div className="alert-card__footer">
        <span className="alert-card__location">
          {alert.location?.address || `${alert.location?.coordinates?.[1]?.toFixed(4)}, ${alert.location?.coordinates?.[0]?.toFixed(4)}`}
        </span>
        <span className="alert-card__radius">⊕ {(alert.radius / 1000).toFixed(1)}km</span>
        <span className="alert-card__time">{timeAgo}</span>
      </div>

      {alert.affectedCount > 0 && (
        <div className="alert-card__affected">
          {alert.affectedCount} user{alert.affectedCount !== 1 ? 's' : ''} notified
        </div>
      )}
    </div>
  );
};

export default AlertCard;
