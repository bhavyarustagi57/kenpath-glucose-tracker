import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { validateLoginInput, validateSignupInput } from '../validation.js';
import { clearSessionCookie, requireAuth, setSessionCookie, signSessionToken } from './session.js';

const router = Router();
const SALT_ROUNDS = 12;

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email };
}

router.post('/signup', async (req, res, next) => {
  const parsed = validateSignupInput(req.body);
  if (!parsed.ok) return res.status(400).json({ error: { message: 'Check the highlighted fields.', fields: parsed.errors } });
  const { name, email, password } = parsed.value;
  try {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const { rows } = await query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, passwordHash],
    );
    const user = publicUser(rows[0]);
    setSessionCookie(res, signSessionToken(user));
    return res.status(201).json({ user });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: { message: 'An account with that email already exists.', fields: { email: 'Email is already registered.' } } });
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  const parsed = validateLoginInput(req.body);
  if (!parsed.ok) return res.status(400).json({ error: { message: 'Enter your email and password.', fields: parsed.errors } });
  try {
    const { rows } = await query('SELECT id, name, email, password_hash FROM users WHERE email = $1', [parsed.value.email]);
    const row = rows[0];
    if (!row || !(await bcrypt.compare(parsed.value.password, row.password_hash))) {
      return res.status(401).json({ error: { message: 'Email or password is incorrect.' } });
    }
    const user = publicUser(row);
    setSessionCookie(res, signSessionToken(user));
    return res.json({ user });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

export default router;
