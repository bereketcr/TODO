import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState(() => {
    return localStorage.getItem('sketchtodo-theme') || 'yellow';
  });

  // Apply and save theme
  const setTheme = (newTheme) => {
    setThemeState(newTheme);
    localStorage.setItem('sketchtodo-theme', newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  // Sync theme with DOM on mount
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Handle Supabase Auth States
  useEffect(() => {
    // 1. Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // 2. Listen for auth changes (login, logout, token refresh, etc.)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="flex-center" style={{ minHeight: '80vh', flexDirection: 'column' }}>
        <div className="sketch-card text-center scribble-animation" style={{ padding: '3rem' }}>
          <h2 style={{ fontSize: '1.8rem' }}>✍️ Initializing SketchBook...</h2>
          <p style={{ fontFamily: 'var(--font-hand)', marginTop: '0.5rem' }}>Preparing layout and pencils.</p>
        </div>
      </div>
    );
  }

  return (
    <main>
      {!session ? (
        <Auth theme={theme} setTheme={setTheme} />
      ) : (
        <Dashboard user={session.user} theme={theme} setTheme={setTheme} />
      )}
    </main>
  );
}

export default App;
