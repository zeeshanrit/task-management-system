
const crypto = require('node:crypto');
const { promisify } = require('node:util');

const Session = require('../models/Session');
const User = require('../models/User');
const { getSessionToken, hashToken } = require('../middleware/requireAuth');

const scrypt = promisify(crypto.scrypt);

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PASSWORD_MIN_LENGTH = 12;

function publicUser(user) {
  return {
    id: user._id,
    email: user.email,
  };
}

async function createSession(user) {
  const token = crypto.randomBytes(32).toString('base64url');

  await Session.create({
    tokenHash: hashToken(token),
    user: user._id,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });

  return token;
}

function validateCredentials(email, password) {
  if (
    typeof email !== 'string' ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return 'Enter a valid email address.';
  }

  if (
    typeof password !== 'string' ||
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > 128
  ) {
    return `Password must be between ${PASSWORD_MIN_LENGTH} and 128 characters.`;
  }

  return null;
}

async function hashPassword(password, salt) {
  return scrypt(password, salt, 64);
}

exports.register = async (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';

    const password = req.body?.password;

    const validationError = validateCredentials(email, password);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const passwordSalt = crypto.randomBytes(16).toString('hex');

    const passwordHash = (
      await hashPassword(password, passwordSalt)
    ).toString('hex');

    const user = await User.create({
      email,
      passwordSalt,
      passwordHash,
    });

    const token = await createSession(user);

    return res.status(201).json({
      user: publicUser(user),
      token,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'An account with that email already exists.',
      });
    }

    return next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';

    const password = req.body?.password;

    if (
      typeof password !== 'string' ||
      email.length > 254 ||
      password.length > 128 ||
      !email
    ) {
      return res.status(400).json({
        message: 'Enter a valid email and password.',
      });
    }

    const user = await User.findOne({ email }).select(
      '+passwordSalt +passwordHash'
    );

    if (!user) {
      await hashPassword(password, 'invalid-user-salt');

      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    const providedHash = await hashPassword(
      password,
      user.passwordSalt
    );

    const savedHash = Buffer.from(user.passwordHash, 'hex');

    if (
      providedHash.length !== savedHash.length ||
      !crypto.timingSafeEqual(providedHash, savedHash)
    ) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    const token = await createSession(user);

    return res.status(200).json({
      user: publicUser(user),
      token,
    });
  } catch (error) {
    return next(error);
  }
};

exports.logout = async (req, res, next) => {
  try {
    const token = getSessionToken(req);

    if (token) {
      await Session.deleteOne({
        tokenHash: hashToken(token),
      });
    }

    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
};

exports.currentUser = (req, res) => {
  return res.status(200).json({
    user: publicUser(req.user),
  });
};
