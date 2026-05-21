/**
 * GeoAlert utility functions
 */

// ── Formatting ─────────────────────────────────────────────────────

/**
 * Format metres into a human-readable distance string
 * e.g. 500 → "500 m"  |  5000 → "5.0 km"
 */
export const formatRadius = (metres) => {
  if (metres < 1000) return `${metres} m`;
  return `${(metres / 1000).toFixed(1)} km`;
};

/**
 * Format coordinates to fixed decimal places
 */
export const formatCoords = (lat, lng, decimals = 5) =>
  `${Number(lat).toFixed(decimals)}, ${Number(lng).toFixed(decimals)}`;

/**
 * Capitalise first letter
 */
export const capitalise = (str) =>
  str ? str.charAt(0).toUpperCase() + str.slice(1) : '';

// ── Geo helpers ────────────────────────────────────────────────────

/**
 * Haversine distance between two lat/lng points (result in metres)
 */
export const haversineDistance = (lat1, lng1, lat2, lng2) => {
  const R = 6371000; // Earth radius in metres
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/**
 * Validate longitude / latitude values
 */
export const isValidCoords = (lng, lat) => {
  const lo = parseFloat(lng);
  const la = parseFloat(lat);
  return !isNaN(lo) && !isNaN(la) && lo >= -180 && lo <= 180 && la >= -90 && la <= 90;
};

// ── Alert helpers ──────────────────────────────────────────────────

export const SEVERITY_ORDER = { low: 0, medium: 1, high: 2, critical: 3 };

export const sortBySeverity = (alerts) =>
  [...alerts].sort((a, b) => (SEVERITY_ORDER[b.severity] ?? 0) - (SEVERITY_ORDER[a.severity] ?? 0));

export const TYPE_COLORS = {
  weather:   '#00d4ff',
  traffic:   '#ffd60a',
  emergency: '#ff3366',
  system:    '#7c3aed',
};

export const SEVERITY_COLORS = {
  low:      '#00ff9d',
  medium:   '#ffd60a',
  high:     '#ff6b35',
  critical: '#ff3366',
};

export const TYPE_ICONS = {
  weather:   '🌩',
  traffic:   '🚦',
  emergency: '🚨',
  system:    '⚙️',
};

// ── Storage helpers ────────────────────────────────────────────────

export const storage = {
  get: (key) => {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  },
  set: (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },
  remove: (key) => {
    try { localStorage.removeItem(key); } catch {}
  },
};

// ── Date helpers ───────────────────────────────────────────────────

export const isExpired = (dateStr) => new Date(dateStr) < new Date();

export const relativeTime = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins < 1)   return 'just now';
  if (mins < 60)  return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
};
