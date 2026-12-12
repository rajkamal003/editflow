// Sign-in page with SVG text captcha, client-side checks, and split auth layout.
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '', captchaAnswer: '' });
  const [captcha, setCaptcha] = useState({ captchaId: '', svg: '' });
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadCaptcha = async () => {
    setCaptchaLoading(true);
    try {
      const res = await api.get('/auth/captcha');
      setCaptcha(res.data);
      setForm((prev) => ({ ...prev, captchaAnswer: '' }));
    } catch {
      setServerError('Could not load security check. Please refresh.');
    } finally {
      setCaptchaLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      loadCaptcha();
    }
  }, [user]);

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

    if (!form.password) {
      next.password = 'Password is required';
    } else if (form.password.length < 6) {
      next.password = 'Password must be at least 6 characters';
    }

    if (!form.captchaAnswer.trim()) {
      next.captchaAnswer = 'Please enter the characters shown above';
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
    try {
      const signedUser = await login(
        form.email.trim(),
        form.password,
        captcha.captchaId,
        form.captchaAnswer.trim()
      );
      navigate(signedUser?.role === 'client' ? '/portal' : '/dashboard', { replace: true });
    } catch (err) {
      const parsed = getApiError(err);
      setServerError(parsed.message);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors(parsed.fieldErrors);
      }
      loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Enter your details to open your workspace."
      footer={
        <>
          <Link to="/forgot-password">Forgot password?</Link>
          <span className="muted">
            No account? <Link to="/register">Register</Link>
          </span>
        </>
      }
    >
      {serverError && <div className="alert alert-error">{serverError}</div>}

      <form onSubmit={handleSubmit} className="form-grid" noValidate>
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="ananya.reddy@editflow.demo"
          />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            placeholder="At least 6 characters"
          />
          {errors.password && <span className="field-error">{errors.password}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="captchaAnswer">Security check</label>
          <div className="captcha-row" style={{ marginBottom: '0.35rem' }}>
            {captcha.svg ? (
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(captcha.svg)}`}
                alt="Captcha characters"
                width="200"
                height="60"
                style={{ borderRadius: '8px', display: 'block' }}
              />
            ) : (
              <span className="muted">Loading image...</span>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={loadCaptcha}
              disabled={captchaLoading}
            >
              Refresh
            </button>
          </div>
          <input
            id="captchaAnswer"
            name="captchaAnswer"
            type="text"
            autoComplete="off"
            value={form.captchaAnswer}
            onChange={handleChange}
            placeholder="Type the 6 letters"
          />
          {errors.captchaAnswer && <span className="field-error">{errors.captchaAnswer}</span>}
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting || !captcha.captchaId}>
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}
