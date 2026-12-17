import { Router } from 'express';
import db from '../config/db.js';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { scoreMatch } from '../utils/matcher.js';
const router = Router();

router.get('/', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM jobs ORDER BY created_at DESC');
  const skills = String(req.query.skills || '').split(',').filter(Boolean);
  const jobs = rows.map(j => {
    const required = typeof j.required_skills === 'string' ? JSON.parse(j.required_skills) : j.required_skills;
    return { ...j, required_skills: required, match_score: skills.length ? scoreMatch(skills, required).score : null };
  }).sort((a,b) => (b.match_score ?? 0) - (a.match_score ?? 0));
  res.json({ jobs });
});

router.post('/', authenticate, adminOnly, async (req, res) => {
  const { title, company, location = '', description = '', required_skills = [], apply_url = '' } = req.body;
  if (!title || !company || !Array.isArray(required_skills)) return res.status(400).json({ message: 'Title, company and skills are required.' });
  const [result] = await db.query(
    'INSERT INTO jobs (title,company,location,description,required_skills,apply_url) VALUES (?,?,?,?,?,?)',
    [title, company, location, description, JSON.stringify(required_skills), apply_url]
  );
  res.status(201).json({ message: 'Job added.', id: result.insertId });
});

router.delete('/:id', authenticate, adminOnly, async (req, res) => {
  await db.query('DELETE FROM jobs WHERE id=?', [req.params.id]);
  res.json({ message: 'Job deleted.' });
});
export default router;
