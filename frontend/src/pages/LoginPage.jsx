import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Lock, ShieldCheck } from 'lucide-react';
import loginHero from '../assets/login-hero.jpg';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { BrandMark } from '../components/BrandMark';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
const isClientIdConfigured =
  Boolean(GOOGLE_CLIENT_ID) &&
  !GOOGLE_CLIENT_ID.startsWith('your_') &&
  !GOOGLE_CLIENT_ID.includes('example');

export function LoginPage() {
  useDocumentTitle('Sign In');
  const { isAuthenticated, loading, signInWithGoogle, sessionMessage, clearSessionMessage } =
    useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const googleButtonRef = useRef(null);
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [gisReady, setGisReady] = useState(false);
  const [gisFailed, setGisFailed] = useState(false);
  const [health, setHealth] = useState(null);

  const destination = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    let active = true;
    api
      .getHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isClientIdConfigured || isAuthenticated || loading) return;

    let attempts = 0;
    let timer = null;

    const handleCredentialResponse = async (response) => {
      if (!response?.credential) {
        setAuthError('Google sign-in was cancelled or returned no credential. Please try again.');
        return;
      }

      clearSessionMessage();
      setAuthError('');
      setSubmitting(true);
      try {
        await signInWithGoogle(response.credential);
        navigate(destination, { replace: true });
      } catch (error) {
        setAuthError(
          error.message || 'Authentication failed. Please verify your account permissions.'
        );
      } finally {
        setSubmitting(false);
      }
    };

    const initializeGoogle = () => {
      if (window.google?.accounts?.id && googleButtonRef.current) {
        try {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleCredentialResponse,
            cancel_on_tap_outside: true,
            auto_select: false,
          });
          googleButtonRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(googleButtonRef.current, {
            theme: 'outline',
            size: 'large',
            shape: 'rectangular',
            text: 'signin_with',
            width: 340,
            logo_alignment: 'left',
          });
          setGisReady(true);
          setGisFailed(false);
        } catch {
          setGisFailed(true);
        }
        return;
      }

      attempts += 1;
      if (attempts < 25) {
        timer = setTimeout(initializeGoogle, 200);
      } else {
        setGisFailed(true);
      }
    };

    initializeGoogle();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isAuthenticated, loading, signInWithGoogle, navigate, destination, clearSessionMessage]);

  if (!loading && isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  const displayedError = authError || sessionMessage;
  const backendOnline = Boolean(health?.status === 'ok');

  return (
    <div className="login-page">
      {/* Left: Clean Enterprise Authentication Panel */}
      <section className="login-panel" aria-label="Sign in panel">
        <div className="login-panel-inner animate-in">
          <div className="login-brand">
            <BrandMark size={38} />
            <div>
              <p className="login-brand-org">The Yellow Network · YZone, GCT</p>
              <p className="login-brand-sub">Internal Knowledge Platform</p>
            </div>
          </div>

          <div className="login-copy">
            <h1 className="login-title">Notion CMS</h1>
            <p className="login-description">
              A secure internal content hub powered directly by Notion, protected with Google
              Single Sign-On and server-enforced role visibility.
            </p>
          </div>

          {displayedError && (
            <div className="alert alert-danger" role="alert">
              <AlertCircle size={18} className="alert-icon" />
              <div>
                <p className="alert-title">Sign-in could not be completed</p>
                <p className="alert-text">{displayedError}</p>
              </div>
            </div>
          )}

          <div className="login-auth-box">
            <div className="login-auth-header">
              <Lock size={15} aria-hidden="true" />
              <span>Workspace Single Sign-On</span>
            </div>

            {isClientIdConfigured ? (
              <div className="google-btn-stage">
                <div
                  ref={googleButtonRef}
                  id="google-signin-button"
                  className="google-signin-mount"
                />
                {!gisReady && !gisFailed && (
                  <div className="google-loading-row">
                    <span className="spinner" />
                    <span>Loading Google Sign-In…</span>
                  </div>
                )}
                {gisFailed && (
                  <p className="auth-helper-text error-text">
                    Could not load Google Identity Services. Check your internet connection or
                    ad-blocker and refresh the page.
                  </p>
                )}
                {submitting && (
                  <div className="google-loading-row">
                    <span className="spinner" />
                    <span>Verifying your Google identity with the server…</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="config-notice" role="status">
                <Info size={18} className="config-notice-icon" />
                <div>
                  <p className="config-notice-title">Google Client ID required</p>
                  <p className="config-notice-text">
                    Set <code>VITE_GOOGLE_CLIENT_ID</code> in <code>frontend/.env</code> (matching{' '}
                    <code>GOOGLE_CLIENT_ID</code> in <code>backend/.env</code>) and restart the dev
                    server to activate the Sign in with Google button.
                  </p>
                </div>
              </div>
            )}

            <div className="login-role-note">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>
                Access is scoped strictly to your assigned role: <strong>Admin</strong>,{' '}
                <strong>Manager</strong>, or <strong>Employee</strong>.
              </span>
            </div>
          </div>

          <div className="login-status-footer">
            <span className={`status-indicator ${backendOnline ? 'is-online' : 'is-offline'}`}>
              {backendOnline ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
              <span>{backendOnline ? 'API server connected' : 'API server unreachable'}</span>
            </span>
            {backendOnline && (
              <span className="status-detail">
                Notion: {health?.configuration?.notionConfigured ? 'Configured' : 'Pending setup'}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Right: Architectural Editorial Photography */}
      <aside className="login-media" aria-hidden="true">
        <img src={loginHero} alt="" className="login-hero-img" />
        <div className="login-media-scrim" />
        <div className="login-media-caption">
          <p className="media-caption-eyebrow">Single Source of Truth</p>
          <p className="media-caption-heading">
            Publish once in Notion. Deliver safely to every team by role.
          </p>
          <div className="media-caption-meta">
            <span>Google OAuth 2.0</span>
            <span className="dot-sep" />
            <span>HttpOnly Sessions</span>
            <span className="dot-sep" />
            <span>Backend RBAC</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
