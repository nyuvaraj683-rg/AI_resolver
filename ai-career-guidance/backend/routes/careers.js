import { Router } from 'express';
import db from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { scoreMatch } from '../utils/matcher.js';
const router = Router();

router.get('/', async (_req, res) => {
  const [rows] = await db.query('SELECT id,title,description,required_skills,learning_path FROM careers ORDER BY title');
  res.json({ careers: rows.map(c => ({ ...c, required_skills: typeof c.required_skills === 'string' ? JSON.parse(c.required_skills) : c.required_skills })) });
});

router.get('/recommendations', authenticate, async (req, res) => {
  const [profiles] = await db.query('SELECT skills, interests FROM student_profiles WHERE user_id=?', [req.user.id]);
  const profile = profiles[0] || {};
  const studentSkills = String(profile.skills || '').split(',').map(s => s.trim()).filter(Boolean);
  const [careers] = await db.query('SELECT * FROM careers');
  const results = careers.map(c => {
    const required = typeof c.required_skills === 'string' ? JSON.parse(c.required_skills) : c.required_skills;
    const match = scoreMatch(studentSkills, required);
    const interestText = String(profile.interests || '').toLowerCase();
    const interestBonus = interestText && (interestText.includes(c.title.toLowerCase().split(' ')[0])) ? 10 : 0;
    return {
      id: c.id, title: c.title, description: c.description, learning_path: c.learning_path,
      required_skills: required, matched_skills: match.matched, missing_skills: match.missing,
      score: Math.min(100, Math.round(match.score * 0.9 + interestBonus))
    };
  }).sort((a,b) => b.score - a.score);
  for (const item of results.slice(0, 5)) {
    await db.query('INSERT INTO recommendations (user_id,career_id,match_score) VALUES (?,?,?)', [req.user.id, item.id, item.score]);
  }
  res.json({ recommendations: results.slice(0, 5), note: 'Scores are rule-based matches between your profile and career skill requirements.' });
});
export default router;
