require('dotenv').config();
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const { OAuth2Client } = require('google-auth-library');

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: 'http://localhost:5173', credentials: true })); // Allow frontend to send cookies

// Google OAuth configuration loaded from .env
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REDIRECT_URI = 'http://localhost:5173'; // Where Google sends the browser back to

const oauth2Client = new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, REDIRECT_URI);

/**
 * STEP 1: The Back-Channel Exchange
 * Frontend sends the authorization 'code' here.
 */
app.post('/api/auth/google', async (req, res) => {
  try {
    const { code } = req.body;

    // 1. Exchange the temporary code for Tokens directly with Google (Secure Back-channel)
    const { tokens } = await oauth2Client.getToken(code);
    
    // tokens contains: access_token, refresh_token, id_token, and expiry

    // 2. Set tokens in HttpOnly cookies (Prevents XSS attacks)
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // true in prod (HTTPS)
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    };

    // Store Access Token (OAuth2) - Used for APIs
    res.cookie('access_token', tokens.access_token, cookieOptions);
    // Store ID Token (OIDC) - Used for Identity
    res.cookie('id_token', tokens.id_token, cookieOptions);
    // Store Refresh Token (OAuth2) - Used to get new Access Tokens
    if (tokens.refresh_token) {
      res.cookie('refresh_token', tokens.refresh_token, cookieOptions);
    }

    res.status(200).json({ message: "Login successful" });
  } catch (error) {
    console.error("Error exchanging code:", error);
    res.status(401).json({ error: "Authentication failed" });
  }
});

/**
 * STEP 2: Verifying Identity (OIDC)
 * Frontend calls this to know "Who is logged in?"
 */
app.get('/api/user/me', async (req, res) => {
  const idToken = req.cookies.id_token;

  if (!idToken) {
    return res.status(401).json({ error: "No session found" });
  }

  try {
    // 1. Statelessly verify the JWT signature using Google's public keys (JWKS)
    const ticket = await oauth2Client.verifyIdToken({
      idToken: idToken,
      audience: GOOGLE_CLIENT_ID,
    });

    // 2. Extract the user payload
    const payload = ticket.getPayload();
    
    res.status(200).json({
      name: payload.name,
      email: payload.email,
      picture: payload.picture
    });
  } catch (error) {
    res.status(401).json({ error: "Invalid or expired ID Token" });
  }
});

/**
 * STEP 3: Logout
 * Clear the HttpOnly cookies to end the session
 */
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('access_token');
  res.clearCookie('id_token');
  res.clearCookie('refresh_token');
  res.status(200).json({ message: "Logged out" });
});

app.listen(8080, () => console.log('Backend API running on http://localhost:8080'));