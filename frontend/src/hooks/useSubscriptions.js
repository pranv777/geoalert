import { useState, useEffect, useCallback } from 'react';
import { subscriptionAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';

const useSubscriptions = () => {
  const { joinAlertType, leaveAlertType } = useSocket();
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await subscriptionAPI.getAll();
      setSubscriptions(res.data.subscriptions || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load subscriptions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const create = useCallback(async (data) => {
    try {
      const res = await subscriptionAPI.create(data);
      const sub = res.data.subscription;
      setSubscriptions(prev => [sub, ...prev]);
      joinAlertType(sub.type);
      return { success: true, subscription: sub };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Failed to create subscription' };
    }
  }, [joinAlertType]);

  const update = useCallback(async (id, data) => {
    try {
      const res = await subscriptionAPI.update(id, data);
      const sub = res.data.subscription;
      setSubscriptions(prev => prev.map(s => s._id === id ? sub : s));
      return { success: true, subscription: sub };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Failed to update subscription' };
    }
  }, []);

  const remove = useCallback(async (id) => {
    try {
      const sub = subscriptions.find(s => s._id === id);
      await subscriptionAPI.delete(id);
      setSubscriptions(prev => prev.filter(s => s._id !== id));
      if (sub) leaveAlertType(sub.type);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Failed to remove subscription' };
    }
  }, [subscriptions, leaveAlertType]);

  return { subscriptions, loading, error, refetch: fetch, create, update, remove };
};

export default useSubscriptions;
