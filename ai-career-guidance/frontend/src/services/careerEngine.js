// Local-first career matching, job scoring, resume analyzer, and career assistant engine
// Preserves all original PathFinder recommendation rules and catalog entries without requiring backend auth.

export const CAREERS_CATALOG = [
  {
    id: 1,
    title: 'Frontend Developer',
    description: 'Build responsive and accessible user interfaces.',
    required_skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Git'],
    learning_path: 'HTML and CSS → JavaScript → React → APIs → Git and portfolio projects'
  },
  {
    id: 2,
    title: 'Backend Developer',
    description: 'Build server-side applications, APIs and database systems.',
    required_skills: ['JavaScript', 'Node.js', 'Express', 'SQL', 'REST API'],
    learning_path: 'Programming fundamentals → Node.js → Express → SQL → API security'
  },
  {
    id: 3,
    title: 'Full Stack Developer',
    description: 'Develop both frontend and backend parts of web applications.',
    required_skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'SQL'],
    learning_path: 'HTML/CSS → JavaScript → React → Node.js/Express → SQL → deploy a project'
  },
  {
    id: 4,
    title: 'Data Analyst',
    description: 'Turn data into useful reports and business insights.',
    required_skills: ['Python', 'SQL', 'Excel', 'Statistics', 'Power BI'],
    learning_path: 'Excel → SQL → statistics → Python/pandas → dashboards'
  },
  {
    id: 5,
    title: 'UI/UX Designer',
    description: 'Research user needs and design easy-to-use digital products.',
    required_skills: ['Figma', 'Wireframing', 'Prototyping', 'UI Design', 'UX Research'],
    learning_path: 'Design principles → Figma → wireframes → prototypes → usability testing'
  },
  {
    id: 6,
    title: 'Java Developer',
    description: 'Create applications using Java and object-oriented programming.',
    required_skills: ['Java', 'OOP', 'SQL', 'Spring Boot', 'Git'],
    learning_path: 'Core Java → OOP → SQL → Spring Boot → testing and projects'
  },
  {
    id: 7,
    title: 'Cybersecurity Analyst',
    description: 'Help organizations identify and reduce security risks.',
    required_skills: ['Networking', 'Linux', 'Security Fundamentals', 'Python', 'SIEM'],
    learning_path: 'Networking → Linux → security basics → labs → monitoring fundamentals'
  }
];

export const JOBS_CATALOG = [
  {
    id: 1,
    title: 'Junior Frontend Developer',
    company: 'Demo Technologies',
    location: 'Chennai',
    description: 'Entry-level role building responsive web interfaces.',
    required_skills: ['HTML', 'CSS', 'JavaScript', 'React'],
    apply_url: 'https://example.com/jobs/frontend'
  },
  {
    id: 2,
    title: 'Node.js Intern',
    company: 'Sample Software',
    location: 'Remote',
    description: 'Internship working on REST APIs and SQL databases.',
    required_skills: ['JavaScript', 'Node.js', 'Express', 'SQL'],
    apply_url: 'https://example.com/jobs/node'
  },
  {
    id: 3,
    title: 'Data Analyst Trainee',
    company: 'Insight Labs',
    location: 'Bengaluru',
    description: 'Entry-level data reporting and dashboard role.',
    required_skills: ['SQL', 'Excel', 'Statistics', 'Power BI'],
    apply_url: 'https://example.com/jobs/data'
  },
  {
    id: 4,
    title: 'Associate UI/UX Designer',
    company: 'Canvas Studio',
    location: 'Hyderabad',
    description: 'Collaborate on wireframes, prototypes, and accessible component libraries.',
    required_skills: ['Figma', 'Wireframing', 'Prototyping', 'UI Design'],
    apply_url: 'https://example.com/jobs/uiux'
  },
  {
    id: 5,
    title: 'Junior Full Stack Engineer',
    company: 'Harbor Systems',
    location: 'Remote',
    description: 'Build end-to-end student portal features with React, Node.js, and SQL.',
    required_skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'SQL'],
    apply_url: 'https://example.com/jobs/fullstack'
  }
];

export function normalizeSkills(value) {
  if (Array.isArray(value)) {
    return value.map((x) => String(x).trim().toLowerCase()).filter(Boolean);
  }
  return String(value || '')
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
}

export function scoreMatch(studentSkills, requiredSkills) {
  const have = new Set(normalizeSkills(studentSkills));
  const reqRaw = Array.isArray(requiredSkills) ? requiredSkills : [];
  const requiredNorm = normalizeSkills(reqRaw);
  if (!requiredNorm.length) return { score: 0, matched: [], missing: [] };

  const matched = [];
  const missing = [];
  reqRaw.forEach((label, idx) => {
    const norm = requiredNorm[idx];
    if (have.has(norm)) matched.push(label);
    else missing.push(label);
  });

  return {
    score: Math.round((matched.length / requiredNorm.length) * 100),
    matched,
    missing
  };
}

export function getCareerRecommendations(skillsInput = '', interestsInput = '') {
  const studentSkills = normalizeSkills(skillsInput);
  const interestText = String(interestsInput || '').toLowerCase();

  const results = CAREERS_CATALOG.map((career) => {
    const match = scoreMatch(studentSkills, career.required_skills);
    const titleKeyword = career.title.toLowerCase().split(' ')[0];
    const interestBonus = interestText && interestText.includes(titleKeyword) ? 10 : 0;
    return {
      ...career,
      matched_skills: match.matched,
      missing_skills: match.missing,
      score: Math.min(100, Math.round(match.score * 0.9 + interestBonus))
    };
  }).sort((a, b) => b.score - a.score);

  return {
    recommendations: results,
    note: studentSkills.length
      ? 'Scores reflect transparent skill-overlap matching and interest alignment.'
      : 'Add skills in My Profile (or test skills below) to personalize your match percentages.'
  };
}

export function getJobRecommendations(skillsInput = '', query = '') {
  const studentSkills = normalizeSkills(skillsInput);
  const q = String(query || '').trim().toLowerCase();

  return JOBS_CATALOG.filter((job) => {
    if (!q) return true;
    return (
      job.title.toLowerCase().includes(q) ||
      job.company.toLowerCase().includes(q) ||
      job.location.toLowerCase().includes(q) ||
      job.description.toLowerCase().includes(q) ||
      job.required_skills.some((s) => s.toLowerCase().includes(q))
    );
  })
    .map((job) => ({
      ...job,
      match_score: studentSkills.length ? scoreMatch(studentSkills, job.required_skills).score : null
    }))
    .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));
}

export function analyzeResumeText(rawText) {
  const text = String(rawText || '').slice(0, 15000);
  if (text.trim().length < 30) {
    throw new Error('Paste at least 30 characters of resume text.');
  }

  const vocabulary = [
    'HTML',
    'CSS',
    'JavaScript',
    'React',
    'Node.js',
    'Express',
    'MySQL',
    'SQL',
    'Python',
    'Java',
    'Spring Boot',
    'Figma',
    'Wireframing',
    'Prototyping',
    'Excel',
    'Power BI',
    'Git',
    'Linux',
    'Networking',
    'Communication',
    'Teamwork',
    'Problem Solving',
    'Statistics'
  ];

  const lower = text.toLowerCase();
  const found = vocabulary.filter((skill) => lower.includes(skill.toLowerCase()));
  const suggestions = [];
  if (!/education|qualification|university|college|b\.sc|b\.tech|degree/i.test(text)) {
    suggestions.push('Add a clear Education section with your degree and graduation timeline.');
  }
  if (!/project/i.test(text)) {
    suggestions.push('Include academic or personal projects and explain your specific contribution.');
  }
  if (!/intern|experience|work|volunteer/i.test(text)) {
    suggestions.push('Add relevant internship, volunteering, or practical project experience.');
  }
  if (!/github|portfolio|linkedin/i.test(text)) {
    suggestions.push('Include a GitHub, portfolio, or LinkedIn link so reviewers can inspect your work.');
  }
  if (found.length < 4) {
    suggestions.push('Add a focused Technical Skills section listing tools you can demonstrate in interviews.');
  }

  return {
    detected_skills: found,
    suggestions,
    summary: `Detected ${found.length} recognised skills. This is a local text-based review, not an employer assessment.`
  };
}

export function answerCareerQuestion(question, profileSkills = '') {
  const text = String(question || '').trim();
  if (!text || text.length > 1000) {
    throw new Error('Enter a question up to 1000 characters.');
  }

  const q = text.toLowerCase();
  const skillHint = profileSkills
    ? ` Based on your listed skills (${profileSkills.split(',').slice(0, 4).map((s) => s.trim()).filter(Boolean).join(', ')}), focus on projects that combine those strengths with one missing role skill.`
    : '';

  if (q.includes('resume') || q.includes('cv')) {
    return 'Keep your resume clear and concise. Include education, projects, technical skills, internships, and measurable achievements. Tailor the skills section to each role.' + skillHint;
  }
  if (q.includes('frontend')) {
    return 'For frontend development, learn HTML, CSS, JavaScript, responsive design, React, Git, and REST API integration. Build and publish at least two portfolio projects.' + skillHint;
  }
  if (q.includes('backend') || q.includes('node')) {
    return 'For backend development, learn JavaScript fundamentals, Node.js, Express, REST APIs, SQL, authentication, validation, and deployment.' + skillHint;
  }
  if (q.includes('interview')) {
    return 'Prepare a concise self-introduction, revise core concepts, practise explaining architecture choices in your projects, and use concrete examples of how you solved bugs.';
  }
  if (q.includes('skill') || q.includes('learn')) {
    return 'Choose one target role first. Compare its required skills with your current skills on the Career Matches page, then learn the highest-impact missing skill and build a small project to demonstrate it.' + skillHint;
  }
  if (q.includes('job') || q.includes('intern')) {
    return 'Create a focused resume, build a portfolio, practise interviews, and apply through verified company career pages and trusted job portals. Always inspect external URLs before sharing personal information.';
  }
  if (q.includes('data')) {
    return 'For data analysis, start with Excel, SQL, statistics, Python, and visualization tools such as Power BI. Practise cleaning and presenting insights from public datasets.' + skillHint;
  }
  return 'I can help with career paths, skills, resumes, interviews, internships, and job preparation. Try asking: "What should I learn for a frontend developer role?"' + skillHint;
}
