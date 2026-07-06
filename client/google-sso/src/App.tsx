import React, { useState, useEffect } from 'react';

const GOOGLE_CLIENT_ID = "326543573957-637cd2funlpoe5seprmdjqef8udt31q8.apps.googleusercontent.com";
const REDIRECT_URI = "http://localhost:5173"; // Must match your Google Cloud Console settings

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // 1. Check if the user is already logged in on initial load
  useEffect(() => {
    checkSession();
  }, []);

  // 2. The "Front-Channel" Intercept: Check URL for the Authorization Code
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');

    if (code) {
      setLoading(true);
      // Clean up the URL so the code isn't sitting in the browser bar
      window.history.replaceState({}, document.title, window.location.pathname);
      
      // Send the code to our Node.js backend to exchange for tokens
      exchangeCodeForTokens(code);
    }
  }, []);

  const checkSession = async () => {
    try {
      // The browser will automatically attach the HttpOnly 'id_token' cookie
      const response = await fetch('http://localhost:8080/api/user/me', {
        credentials: 'include' // Crucial: Tells fetch to send cookies
      });
      
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      }
    } catch (err) {
      console.error("Not logged in");
    } finally {
      setLoading(false);
    }
  };

  const exchangeCodeForTokens = async (code) => {
    try {
      const response = await fetch('http://localhost:8080/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
        credentials: 'include' // Allows backend to set the HttpOnly cookies on our browser
      });

      if (response.ok) {
        checkSession(); // Fetch user data now that cookies are set
      }
    } catch (error) {
      console.error("Failed to exchange code", error);
      setLoading(false);
    }
  };

  const handleLoginClick = () => {
    // Construct the Google OAuth 2.0 URL
    const rootUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
    const options = {
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      response_type: 'code', // We want the Authorization Code
      access_type: 'offline', // Forces Google to send a Refresh Token
      prompt: 'consent', // Forces the consent screen to show
      scope: [
        'openid', 
        'email', 
        'profile',
        'https://www.googleapis.com/auth/drive.readonly' // Example OAuth2 Scope
      ].join(' ')
    };

    const qs = new URLSearchParams(options);
    
    // Redirect the user's browser entirely to Google
    window.location.href = `${rootUrl}?${qs.toString()}`;
  };

  const handleLogout = async () => {
    await fetch('http://localhost:8080/api/auth/logout', { 
      method: 'POST', 
      credentials: 'include' 
    });
    setUser(null);
  };

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-gray-50"><p className="text-xl">Loading...</p></div>;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-6 font-sans text-gray-800">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        <h1 className="mb-6 text-center text-3xl font-bold tracking-tight text-gray-900">
          MyApp Portal
        </h1>

        {!user ? (
          <div className="text-center">
            <p className="mb-8 text-gray-500">Sign in to access your dashboard.</p>
            <button
              onClick={handleLoginClick}
              className="flex w-full items-center justify-center gap-3 rounded-lg border border-gray-300 bg-white px-4 py-3 font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="text-center">
            <img src={user.picture} alt="Profile" className="mx-auto mb-4 h-24 w-24 rounded-full border-4 border-blue-50 shadow-sm" />
            <h2 className="text-2xl font-bold">{user.name}</h2>
            <p className="mb-6 text-sm text-gray-500">{user.email}</p>
            
            <div className="mb-8 rounded-lg bg-blue-50 p-4 text-left text-sm text-blue-800">
              <strong>Secure Session Active:</strong>
              <ul className="mt-2 ml-4 list-disc space-y-1 opacity-80">
                <li>ID Token (Verified Identity)</li>
                <li>Access Token (Ready for APIs)</li>
                <li>Refresh Token (Offline Access)</li>
              </ul>
            </div>

            <button
              onClick={handleLogout}
              className="w-full rounded-lg bg-gray-900 px-4 py-2 font-semibold text-white shadow-md transition-colors hover:bg-gray-800"
            >
              Sign Out
            </button>
          </div>
        )}
      </div>
    </div>
  );
}