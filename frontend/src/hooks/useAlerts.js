import { useState, useEffect, useCallback } from 'react';
import { alertAPI } from '../services/api';

/**
 * useAlerts — fetches and manages alert state
 * @param {object} options - { type, severity, page, limit, nearby, longitude, latitude, radius }
 */
const useAlerts = (options = {}) => {
  const { type, severity, page = 1, limit = 20, nearby = false, longitude, latitude, radius = 10000 } = options;
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let res;
      if (nearby && longitude && latitude) {
        res = await alertAPI.getNearby({ longitude, latitude, radius });
      } else {
        const params = { page, limit };
        if (type && type !== 'all') params.type = type;
        if (severity && severity !== 'all') params.severity = severity;
        res = await alertAPI.getAlerts(params);
      }
      setAlerts(res.data.alerts || []);
      setTotal(res.data.total || res.data.count || 0);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch alerts');
    } finally {
      setLoading(false);
    }
  }, [type, severity, page, limit, nearby, longitude, latitude, radius]);

  useEffect(() => { fetch(); }, [fetch]);

  const deactivate = useCallback(async (id) => {
    try {
      await alertAPI.deactivate(id);
      setAlerts(prev => prev.filter(a => a._id !== id));
      setTotal(prev => prev - 1);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Failed to deactivate' };
    }
  }, []);

  return { alerts, loading, error, total, refetch: fetch, deactivate, setAlerts };
};

export default useAlerts;
