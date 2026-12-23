
const crypto = require('node:crypto');
const Session = require('../models/Session');
const User = require('../models/User');

function getSessionToken(req) {
  const authorization = req.headers.authorization || '';

  if (!authorization.startsWith('Bearer ')) {
    return '';
  }

  return authorization.slice(7).trim();
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function requireAuth(req, res, next) {
  try {
    const token = getSessionToken(req);

    if (!token) {
      return res.status(401).json({
        message: 'Authentication required',
      });
    }

    const session = await Session.findOne({
      tokenHash: hashToken(token),
    });

    if (!session || session.expiresAt <= new Date()) {
      return res.status(401).json({
        message: 'Authentication required',
      });
    }

    const user = await User.findById(session.user).select('_id email');

    if (!user) {
      return res.status(401).json({
        message: 'Authentication required',
      });
    }

    req.user = user;
    req.sessionId = session._id;

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getSessionToken,
  hashToken,
  requireAuth,
};
