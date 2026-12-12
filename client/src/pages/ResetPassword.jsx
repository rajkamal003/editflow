// Reset-password page: verifies the 6-digit OTP and saves a new password.
import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ResetPassword() {
  const { user } = useAuth();
  const location = useLocation();

  const [form, setForm] = useState({
    email: location.state?.email || '',
    otp: '',
    newPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'client' ? '/portal' : '/dashboard'} replace />;
  }

  const validateForm = () => {
    const next = {};
    if (!form.email.trim()) {
      next.email = 'Email is required';
    } else if (!EMAIL_RE.test(form.email.trim())) {
      next.email = 'Enter a valid email address';
    }

    if (!/^\d{6}$/.test(form.otp.trim())) {
      next.otp = 'Enter the 6-digit OTP';
    }

    if (!form.newPassword || form.newPassword.length < 6) {
      next.newPassword = 'New password must be at least 6 characters';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setServerError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setServerError('');
    setSuccessMsg('');
    try {
      const res = await api.post('/auth/reset-password', {
        email: form.email.trim(),
        otp: form.otp.trim(),
        newPassword: form.newPassword,
      });
      setSuccessMsg(res.data.message);
      setForm((prev) => ({ ...prev, otp: '', newPassword: '' }));
    } catch (err) {
      const parsed = getApiError(err);
      setServerError(parsed.message);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors(parsed.fieldErrors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset password"
      subtitle="Enter the 6-digit code sent to your email and pick a new password."
      footer={
        <>
          <span className="muted">Need a new code?</span>
          <Link to="/forgot-password">Request another OTP</Link>
        </>
      }
    >
      {serverError && <div className="alert alert-error">{serverError}</div>}
      {successMsg && (
        <div className="alert alert-success">
          <div>{successMsg}</div>
          <div style={{ marginTop: '0.5rem' }}>
            <Link to="/login">Go to sign in &rarr;</Link>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="form-grid" noValidate>
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
          />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="otp">6-digit OTP</label>
          <input
            id="otp"
            name="otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={form.otp}
            onChange={handleChange}
            placeholder="123456"
          />
          {errors.otp && <span className="field-error">{errors.otp}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="newPassword">New password</label>
          <input
            id="newPassword"
            name="newPassword"
            type="password"
            value={form.newPassword}
            onChange={handleChange}
            placeholder="At least 6 characters"
          />
          {errors.newPassword && <span className="field-error">{errors.newPassword}</span>}
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Resetting password...' : 'Reset password'}
        </button>
      </form>
    </AuthLayout>
  );
}
