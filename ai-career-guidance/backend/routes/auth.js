import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password || password.length < 8) {
      return res.status(400).json({ message: 'Enter your name, valid email and a password of at least 8 characters.' });
    }
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (existing.length) return res.status(409).json({ message: 'This email is already registered.' });

    const hash = await bcrypt.hash(password, 12);
    const [result] = await db.query(
      'INSERT INTO users (name,email,password_hash) VALUES (?,?,?)',
      [name.trim(), email.toLowerCase(), hash]
    );
    await db.query('INSERT INTO student_profiles (user_id) VALUES (?)', [result.insertId]);
    const token = jwt.sign({ id: result.insertId, name: name.trim(), role: 'student' }, process.env.JWT_SECRET || 'pathfinder-dev-jwt-secret', { expiresIn: '1d' });
    res.status(201).json({ token, user: { id: result.insertId, name: name.trim(), email: email.toLowerCase(), role: 'student' } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Could not create account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [String(email || '').toLowerCase()]);
    if (!rows.length || !(await bcrypt.compare(password || '', rows[0].password_hash))) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }
    const user = rows[0];
    const token = jwt.sign({ id: user.id, name: user.name, role: user.role }, process.env.JWT_SECRET || 'pathfinder-dev-jwt-secret', { expiresIn: '1d' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Could not log in.' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  const [rows] = await db.query(
    `SELECT u.id,u.name,u.email,u.role,p.education,p.interests,p.skills
     FROM users u LEFT JOIN student_profiles p ON p.user_id=u.id WHERE u.id=?`,
    [req.user.id]
  );
  if (!rows.length) return res.status(404).json({ message: 'User not found.' });
  res.json({ user: rows[0] });
});

export default router;
