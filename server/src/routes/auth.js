import { Router } from 'express';
import { z } from 'zod';
import {
  SESSION_COOKIE,
  clearAuthCookie,
  hashPassword,
  requireAuth,
  sanitizeUser,
  setAuthCookie,
  signToken,
  verifyPassword,
} from '../auth.js';
import { mergeGuestCartIntoUserCart } from '../helpers.js';

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name.').max(100),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(40).optional().default(''),
  defaultAddress: z.string().trim().max(300).optional().default(''),
});

export function createAuthRouter(db) {
  const router = Router();

  router.post('/auth/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check your registration details.',
      });
    }
    const { fullName, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();

    const exists = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
    if (exists) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const result = db
      .prepare('INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(fullName, email, hashPassword(password), 'customer');

    const userId = Number(result.lastInsertRowid);
    const guestSid = req.cookies?.[SESSION_COOKIE];
    if (guestSid) mergeGuestCartIntoUserCart(db, guestSid, userId);

    const user = db
      .prepare('SELECT id, full_name, email, role, phone, default_address, created_at FROM users WHERE id = ?')
      .get(userId);
    const token = signToken({ sub: userId, role: user.role });
    setAuthCookie(res, token);

    res.status(201).json({ user: sanitizeUser(user), token });
  });

  router.post('/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please enter your email and password.',
      });
    }
    const email = parsed.data.email.toLowerCase();
    const userRow = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(email);
    if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const guestSid = req.cookies?.[SESSION_COOKIE];
    if (guestSid) mergeGuestCartIntoUserCart(db, guestSid, userRow.id);

    const token = signToken({ sub: userRow.id, role: userRow.role });
    setAuthCookie(res, token);

    res.json({ user: sanitizeUser(userRow), token });
  });

  router.post('/auth/logout', (_req, res) => {
    clearAuthCookie(res);
    res.json({ ok: true });
  });

  router.get('/auth/me', (req, res) => {
    res.json({ user: sanitizeUser(req.user) });
  });

  router.patch('/auth/me', requireAuth, (req, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide valid profile details.' });
    }
    const { fullName, phone, defaultAddress } = parsed.data;
    db.prepare('UPDATE users SET full_name = ?, phone = ?, default_address = ? WHERE id = ?').run(
      fullName,
      phone,
      defaultAddress,
      req.user.id
    );
    const updated = db
      .prepare('SELECT id, full_name, email, role, phone, default_address, created_at FROM users WHERE id = ?')
      .get(req.user.id);
    res.json({ user: sanitizeUser(updated) });
  });

  return router;
}
