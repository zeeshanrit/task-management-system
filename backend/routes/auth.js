
const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/requireAuth');
const config = require('../config');

const router = express.Router();

// Separate rate-limit buckets for different email addresses.
// This allows two users on the same IP address to authenticate independently.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: config.NODE_ENV === 'test' ? 100 : 10,

  standardHeaders: 'draft-8',
  legacyHeaders: false,

  keyGenerator: (req) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : 'unknown';

    return `${ipKeyGenerator(req.ip)}:${email}`;
  },

  message: {
    message: 'Too many authentication attempts. Try again later.',
  },
});

// Register a new user.
router.post('/register', loginLimiter, authController.register);

// Login an existing user.
router.post('/login', loginLimiter, authController.login);

// Logout only the session associated with this tab's bearer token.
router.post('/logout', authController.logout);

// Get the currently authenticated user.
router.get('/me', requireAuth, authController.currentUser);

module.exports = router;
