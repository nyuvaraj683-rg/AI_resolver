import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
const router = Router();

function answerQuestion(question) {
  const q = question.toLowerCase();
  if (q.includes('resume') || q.includes('cv')) return 'Keep your resume clear and concise. Include education, projects, technical skills, internships and measurable achievements. Tailor the skills section to each role.';
  if (q.includes('frontend')) return 'For frontend development, learn HTML, CSS, JavaScript, responsive design, React, Git and REST API integration. Build and publish at least two projects.';
  if (q.includes('backend') || q.includes('node')) return 'For backend development, learn JavaScript fundamentals, Node.js, Express, REST APIs, SQL, authentication, validation and deployment.';
  if (q.includes('interview')) return 'Prepare a short self-introduction, revise core concepts, practise explaining your projects, and use examples to describe how you solved problems.';
  if (q.includes('skill') || q.includes('learn')) return 'Choose one target role first. Compare its required skills with your current skills, then learn the most important missing skill and build a small project to demonstrate it.';
  if (q.includes('job') || q.includes('intern')) return 'Create a focused resume, build a portfolio, practise interviews and apply through verified company career pages and trusted job portals. Check each listing before sharing personal information.';
  if (q.includes('data')) return 'For data analysis, start with Excel, SQL, statistics, Python and data visualization tools such as Power BI. Practise with small public datasets.';
  return 'I can help with career paths, skills, resumes, interviews, internships and job preparation. Try asking: “What should I learn for a frontend developer role?”';
}

router.post('/chat', authenticate, (req, res) => {
  const question = String(req.body.question || '').trim();
  if (!question || question.length > 1000) return res.status(400).json({ message: 'Enter a question up to 1000 characters.' });
  res.json({ answer: answerQuestion(question), mode: 'local-career-assistant' });
});

router.post('/analyze-resume', authenticate, (req, res) => {
  const text = String(req.body.text || '').slice(0, 15000);
  if (text.trim().length < 30) return res.status(400).json({ message: 'Paste at least 30 characters of resume text.' });
  const vocabulary = ['html','css','javascript','react','node.js','express','mysql','sql','python','java','figma','excel','power bi','git','communication','teamwork','problem solving','statistics'];
  const lower = text.toLowerCase();
  const found = vocabulary.filter(skill => lower.includes(skill));
  const suggestions = [];
  if (!/education|qualification/i.test(text)) suggestions.push('Add a clear Education section.');
  if (!/project/i.test(text)) suggestions.push('Include academic or personal projects and explain your contribution.');
  if (!/intern|experience/i.test(text)) suggestions.push('Add relevant internship, volunteering or practical experience if you have it.');
  if (!/github|portfolio|linkedin/i.test(text)) suggestions.push('Add a professional portfolio or GitHub link if available.');
  if (found.length < 4) suggestions.push('Add a focused Technical Skills section with skills you can confidently demonstrate.');
  res.json({ detected_skills: found, suggestions, summary: `Detected ${found.length} recognised skills. This is a basic text-based review, not an employer assessment.` });
});
export default router;
