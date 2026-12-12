// Profile settings page: update display name and change account password.
import { useState } from 'react';
import api, { getApiError } from '../api/axios';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [nameError, setNameError] = useState('');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwErrors, setPwErrors] = useState({});
  const [pwServerError, setPwServerError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError('Name is required');
      return;
    }

    setSavingProfile(true);
    setProfileError('');
    try {
      const res = await api.put('/auth/profile', { name: name.trim() });
      updateUser(res.data.user);
      showToast('Profile updated.');
    } catch (err) {
      const parsed = getApiError(err);
      setProfileError(parsed.message);
      if (parsed.fieldErrors.name) setNameError(parsed.fieldErrors.name);
    } finally {
      setSavingProfile(false);
    }
  };

  const validatePasswords = () => {
    const next = {};
    if (!passwords.currentPassword) {
      next.currentPassword = 'Current password is required';
    }
    if (!passwords.newPassword || passwords.newPassword.length < 6) {
      next.newPassword = 'New password must be at least 6 characters';
    }
    if (passwords.confirmPassword !== passwords.newPassword) {
      next.confirmPassword = 'Passwords do not match';
    }
    setPwErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!validatePasswords()) return;

    setSavingPassword(true);
    setPwServerError('');
    try {
      await api.put('/auth/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password updated.');
    } catch (err) {
      const parsed = getApiError(err);
      setPwServerError(parsed.message);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setPwErrors(parsed.fieldErrors);
      }
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid-two">
      <section className="card">
        <h2>Profile details</h2>
        {profileError && <div className="alert alert-error">{profileError}</div>}

        <form onSubmit={handleProfileSubmit} className="form-grid" noValidate>
          <div className="form-group">
            <label htmlFor="profile-email">Email</label>
            <input id="profile-email" type="email" value={user?.email || ''} disabled />
          </div>

          <div className="form-group">
            <label htmlFor="profile-name">Full name</label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameError('');
                setProfileError('');
              }}
            />
            {nameError && <span className="field-error">{nameError}</span>}
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save name'}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h2>Change password</h2>
        {pwServerError && <div className="alert alert-error">{pwServerError}</div>}

        <form onSubmit={handlePasswordSubmit} className="form-grid" noValidate>
          <div className="form-group">
            <label htmlFor="currentPassword">Current password</label>
            <input
              id="currentPassword"
              type="password"
              value={passwords.currentPassword}
              onChange={(e) => {
                setPasswords((p) => ({ ...p, currentPassword: e.target.value }));
                setPwErrors((err) => ({ ...err, currentPassword: '' }));
                setPwServerError('');
              }}
            />
            {pwErrors.currentPassword && (
              <span className="field-error">{pwErrors.currentPassword}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="newPassword">New password</label>
            <input
              id="newPassword"
              type="password"
              value={passwords.newPassword}
              onChange={(e) => {
                setPasswords((p) => ({ ...p, newPassword: e.target.value }));
                setPwErrors((err) => ({ ...err, newPassword: '' }));
                setPwServerError('');
              }}
              placeholder="At least 6 characters"
            />
            {pwErrors.newPassword && <span className="field-error">{pwErrors.newPassword}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm new password</label>
            <input
              id="confirmPassword"
              type="password"
              value={passwords.confirmPassword}
              onChange={(e) => {
                setPasswords((p) => ({ ...p, confirmPassword: e.target.value }));
                setPwErrors((err) => ({ ...err, confirmPassword: '' }));
              }}
            />
            {pwErrors.confirmPassword && (
              <span className="field-error">{pwErrors.confirmPassword}</span>
            )}
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={savingPassword}>
              {savingPassword ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
