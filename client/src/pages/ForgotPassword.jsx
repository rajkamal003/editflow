// Forgot-password page: requests a 6-digit OTP email for password reset.
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const { user } = useAuth();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'client' ? '/portal' : '/dashboard'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError('Email is required');
      return;
    }
    if (!EMAIL_RE.test(trimmed)) {
      setFieldError('Enter a valid email address');
      return;
    }

    setSubmitting(true);
    setServerError('');
    setSuccessMsg('');
    try {
      const res = await api.post('/auth/forgot-password', { email: trimmed });
      setSuccessMsg(res.data.message);
    } catch (err) {
      const parsed = getApiError(err);
      setServerError(parsed.message);
      if (parsed.fieldErrors.email) setFieldError(parsed.fieldErrors.email);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot password"
      subtitle="Enter your email and we will send a 6-digit reset code."
      footer={
        <>
          <span className="muted">Remembered it?</span>
          <Link to="/login">Back to sign in</Link>
        </>
      }
    >
      {serverError && <div className="alert alert-error">{serverError}</div>}
      {successMsg && (
        <div className="alert alert-success">
          <div>{successMsg}</div>
          <div style={{ marginTop: '0.5rem' }}>
            <Link to="/reset-password" state={{ email: email.trim() }}>
              Enter your OTP and new password &rarr;
            </Link>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="form-grid" noValidate>
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldError('');
              setServerError('');
            }}
            placeholder="you@example.com"
          />
          {fieldError && <span className="field-error">{fieldError}</span>}
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Sending code...' : 'Send reset code'}
        </button>
      </form>
    </AuthLayout>
  );
}
