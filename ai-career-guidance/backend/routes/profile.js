import { Router } from 'express';
import db from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
const router = Router();

router.get('/', authenticate, async (req, res) => {
  const [rows] = await db.query('SELECT education, interests, skills FROM student_profiles WHERE user_id=?', [req.user.id]);
  res.json({ profile: rows[0] || { education: '', interests: '', skills: '' } });
});

router.put('/', authenticate, async (req, res) => {
  const { education = '', interests = '', skills = '' } = req.body;
  await db.query(
    `INSERT INTO student_profiles (user_id,education,interests,skills) VALUES (?,?,?,?)
     ON DUPLICATE KEY UPDATE education=VALUES(education),interests=VALUES(interests),skills=VALUES(skills)`,
    [req.user.id, String(education).slice(0,150), String(interests).slice(0,2000), String(skills).slice(0,2000)]
  );
  res.json({ message: 'Profile saved successfully.' });
});
export default router;
