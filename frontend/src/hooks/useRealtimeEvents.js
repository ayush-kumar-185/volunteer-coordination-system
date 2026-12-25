import { useEffect, useRef } from 'react';

/**
 * Subscribes to backend Server-Sent Events (/api/events) for real-time updates.
 * Free, zero-dependency alternative to Pusher/Ably.
 */
export const useRealtimeEvents = (onEvent, enabled = true, onStatusChange) => {
  const onEventRef = useRef(onEvent);
  const onStatusRef = useRef(onStatusChange);

  useEffect(() => {
    onEventRef.current = onEvent;
    onStatusRef.current = onStatusChange;
  }, [onEvent, onStatusChange]);

  useEffect(() => {
    if (!enabled) return;

    const token = localStorage.getItem('accessToken');
    const baseUrl = import.meta.env.VITE_API_URL || '';
    if (!token || !baseUrl) {
      onStatusRef.current?.('offline');
      return;
    }

    onStatusRef.current?.('connecting');
    const url = `${baseUrl.replace(/\/$/, '')}/api/events?token=${encodeURIComponent(token)}`;
    const source = new EventSource(url);

    source.onopen = () => {
      onStatusRef.current?.('connected');
    };

    source.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.type === 'connected') {
          onStatusRef.current?.('connected');
        } else if (parsed.type) {
          onEventRef.current?.(parsed);
        }
      } catch {
        // Ignore non-JSON keep-alive frames
      }
    };

    source.onerror = () => {
      onStatusRef.current?.('reconnecting');
    };

    return () => {
      source.close();
    };
  }, [enabled]);
};
