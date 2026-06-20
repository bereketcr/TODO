import React, { useState } from 'react';
import { supabase } from '../supabaseClient';

export default function Auth({ theme, setTheme }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [view, setView] = useState('login'); // 'login', 'signup', 'forgot-password'
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null); // { type: 'success'|'error', message: '' }
  const [waitingVerification, setWaitingVerification] = useState(false);

  const triggerAlert = (type, message) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 5000);
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    if (!email || (!password && view !== 'forgot-password')) {
      triggerAlert('error', 'Please fill in all fields!');
      return;
    }

    setLoading(true);
    setAlert(null);

    try {
      if (view === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        triggerAlert('success', 'Logged in!');
      } else if (view === 'signup') {
        const { data, error } = await supabase.auth.signUp({ 
          email, 
          password,
          options: { emailRedirectTo: window.location.origin }
        });
        if (error) throw error;

        // If sign up succeeded, show the waiting screen
        setWaitingVerification(true);
      } else if (view === 'forgot-password') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        triggerAlert('success', 'Password reset email sent!');
      }
    } catch (err) {
      triggerAlert('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const themes = ['yellow', 'pink', 'green', 'blue', 'orange'];

  // If waiting for verification after signup
  if (waitingVerification) {
    return (
      <div className="auth-container">
        <div className="auth-header scribble-animation">
          <h1>✏️ SketchTodo</h1>
          <p>Your hand-drawn neobrutalist planner.</p>
        </div>

        <div className="sketch-card text-center" style={{ transform: 'rotate(-1deg)' }}>
          <div className="sticky-note-tape"></div>
          <h2 className="mb-4" style={{ fontSize: '1.8rem' }}>📬 Check Your Email!</h2>
          
          <div className="sketch-alert success" style={{ textAlign: 'left', marginBottom: '1.5rem' }}>
            <span>We sent a verification link to: <strong>{email}</strong></span>
          </div>

          <p style={{ fontFamily: 'var(--font-hand)', fontSize: '1.2rem', marginBottom: '1.5rem', lineHeight: '1.4' }}>
            Please open your email inbox, click the confirmation link to activate your account, and then come back to sign in!
          </p>

          <button 
            onClick={() => { setWaitingVerification(false); setView('login'); }} 
            className="btn-sketch w-full"
          >
            ← Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      {/* Title */}
      <div className="auth-header scribble-animation">
        <h1 style={{ fontSize: '3rem' }}>✏️ SketchTodo</h1>
        <p>Your wobbly, hand-drawn planner.</p>
      </div>

      {/* Dynamic Theme Dots */}
      <div className="flex-center mb-4">
        <div className="theme-selector-widget">
          {themes.map((t) => (
            <div
              key={t}
              className={`theme-dot ${theme === t ? 'active' : ''}`}
              style={{
                backgroundColor: 
                  t === 'yellow' ? '#FFD23F' :
                  t === 'pink' ? '#FF9EC7' :
                  t === 'green' ? '#76E2B1' :
                  t === 'blue' ? '#6BA4FF' : '#FFAE73'
              }}
              onClick={() => setTheme(t)}
            />
          ))}
        </div>
      </div>

      {/* Dynamic Alert messages */}
      {alert && (
        <div className={`sketch-alert ${alert.type === 'success' ? 'success' : 'error'}`}>
          <span>⚠️ {alert.message}</span>
        </div>
      )}

      {/* Auth Card */}
      <div className="sketch-card">
        <div className="sticky-note-tape"></div>
        <h2 className="text-center mb-4" style={{ fontSize: '1.8rem' }}>
          {view === 'login' && 'Log In'}
          {view === 'signup' && 'Sign Up'}
          {view === 'forgot-password' && 'Reset Password'}
        </h2>

        <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Email Box */}
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email Address</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', fontSize: '1.1rem' }}>✉️</span>
              <input
                id="email"
                type="email"
                className="input-sketch"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{ paddingLeft: '2.5rem' }}
              />
            </div>
          </div>

          {/* Password Box */}
          {view !== 'forgot-password' && (
            <div className="form-group">
              <label className="form-label" htmlFor="password">Password</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', fontSize: '1.1rem' }}>🔑</span>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="input-sketch"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{ paddingLeft: '2.5rem', paddingRight: '2.5rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '0.85rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '1.1rem'
                  }}
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
            </div>
          )}

          {view === 'login' && (
            <div style={{ textAlign: 'right' }}>
              <span 
                onClick={() => setView('forgot-password')} 
                style={{ fontFamily: 'var(--font-hand)', fontSize: '0.95rem', cursor: 'pointer', textDecoration: 'underline' }}
              >
                Forgot password?
              </span>
            </div>
          )}

          <button
            type="submit"
            className="btn-sketch w-full mt-4"
            disabled={loading}
            style={{ fontSize: '1.2rem' }}
          >
            {loading ? 'Scribbling...' : view === 'login' ? 'Log In' : view === 'signup' ? 'Sign Up' : 'Send Link'}
          </button>
        </form>

        {/* View Switchers */}
        <div className="auth-switch">
          {view === 'login' && (
            <p>New here? <span onClick={() => setView('signup')}>Create sketchy account</span></p>
          )}
          {view === 'signup' && (
            <p>Have an account? <span onClick={() => setView('login')}>Log in here</span></p>
          )}
          {view === 'forgot-password' && (
            <p>Nevermind, <span onClick={() => setView('login')}>back to login</span></p>
          )}
        </div>
      </div>
    </div>
  );
}
