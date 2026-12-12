// Topbar Notification Bell dropdown backed by persistent MongoDB notifications.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { BellIcon } from './Icons';

export default function NotificationBell({ locationKey }) {
  const navigate = useNavigate();
  const wrapRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = () => {
    api
      .get('/notifications?limit=15')
      .then((res) => {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchNotifications();
  }, [locationKey]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleOpenToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) fetchNotifications();
  };

  const handleNotificationClick = async (item) => {
    if (!item.isRead) {
      try {
        await api.patch(`/notifications/${item._id}/read`);
        setNotifications((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore transient read error on navigation.
      }
    }
    setOpen(false);
    if (item.link) navigate(item.link);
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore error cleanly.
    }
  };

  return (
    <div className="user-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className="user-menu-btn"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        onClick={handleOpenToggle}
        style={{ position: 'relative' }}
      >
        <BellIcon />
        {unreadCount > 0 && (
          <span
            className="num"
            style={{
              background: '#dc2626',
              color: '#ffffff',
              borderRadius: '999px',
              padding: '0 6px',
              fontSize: '0.7rem',
              fontWeight: 700,
              lineHeight: '18px',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="user-menu-dropdown"
          role="dialog"
          aria-label="Notifications"
          style={{ width: '320px', maxHeight: '380px', overflowY: 'auto', padding: '0.65rem' }}
        >
          <div
            className="actions"
            style={{
              justifyContent: 'space-between',
              paddingBottom: '0.45rem',
              borderBottom: '1px solid var(--border)',
              marginBottom: '0.35rem',
            }}
          >
            <strong style={{ fontSize: '0.9rem' }}>Notifications</strong>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleMarkAllRead}
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="muted" style={{ padding: '0.5rem 0', margin: 0 }}>
              No notifications yet.
            </p>
          ) : (
            <div className="form-grid" style={{ gap: '0.35rem' }}>
              {notifications.map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => handleNotificationClick(n)}
                  style={{
                    textAlign: 'left',
                    width: '100%',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '0.5rem 0.65rem',
                    background: n.isRead ? '#ffffff' : 'var(--blue-50, #eff6ff)',
                    cursor: 'pointer',
                  }}
                >
                  <div className="actions" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
                    <strong style={{ fontSize: '0.84rem', color: 'var(--navy)' }}>{n.title}</strong>
                    {!n.isRead && (
                      <span
                        style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '999px',
                          background: '#2563eb',
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </div>
                  <div className="muted" style={{ fontSize: '0.78rem', marginTop: '0.15rem' }}>
                    {n.message}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
