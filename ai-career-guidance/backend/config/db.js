import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

// In-memory MySQL fallback seeded with schema.sql data (used when MySQL is unavailable)
const store = {
  users: [],
  student_profiles: [],
  recommendations: [],
  careers: [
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
  ],
  jobs: [
    {
      id: 1,
      title: 'Junior Frontend Developer',
      company: 'Demo Technologies',
      location: 'Chennai',
      description: 'Entry-level role building responsive web interfaces.',
      required_skills: ['HTML', 'CSS', 'JavaScript', 'React'],
      apply_url: 'https://example.com/jobs/frontend',
      created_at: new Date('2025-01-03T10:00:00Z')
    },
    {
      id: 2,
      title: 'Node.js Intern',
      company: 'Sample Software',
      location: 'Remote',
      description: 'Internship working on REST APIs and SQL databases.',
      required_skills: ['JavaScript', 'Node.js', 'Express', 'SQL'],
      apply_url: 'https://example.com/jobs/node',
      created_at: new Date('2025-01-02T10:00:00Z')
    },
    {
      id: 3,
      title: 'Data Analyst Trainee',
      company: 'Insight Labs',
      location: 'Bengaluru',
      description: 'Entry-level data reporting and dashboard role.',
      required_skills: ['SQL', 'Excel', 'Statistics', 'Power BI'],
      apply_url: 'https://example.com/jobs/data',
      created_at: new Date('2025-01-01T10:00:00Z')
    }
  ]
};

let nextIds = { users: 1, student_profiles: 1, jobs: 4, recommendations: 1 };

async function mockQuery(sql, params = []) {
  const q = sql.replace(/\s+/g, ' ').trim();

  if (/^SELECT 1$/i.test(q)) {
    return [[{ 1: 1 }], []];
  }

  // Users queries
  if (/^SELECT id FROM users WHERE email = \?$/i.test(q)) {
    const email = String(params[0] || '').toLowerCase();
    const rows = store.users.filter(u => u.email === email).map(u => ({ id: u.id }));
    return [rows, []];
  }

  if (/^INSERT INTO users \(name,email,password_hash\) VALUES \(\?,\?,\?\)$/i.test(q)) {
    const [name, email, password_hash] = params;
    const id = nextIds.users++;
    store.users.push({ id, name, email, password_hash, role: 'student', created_at: new Date() });
    return [{ insertId: id, affectedRows: 1 }, []];
  }

  if (/^SELECT \* FROM users WHERE email = \?$/i.test(q)) {
    const email = String(params[0] || '').toLowerCase();
    const rows = store.users.filter(u => u.email === email);
    return [rows, []];
  }

  if (/FROM users u LEFT JOIN student_profiles p ON p\.user_id=u\.id WHERE u\.id=\?/i.test(q)) {
    const userId = Number(params[0]);
    const user = store.users.find(u => u.id === userId);
    if (!user) return [[], []];
    const profile = store.student_profiles.find(p => p.user_id === userId) || {};
    return [[{
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      education: profile.education ?? '',
      interests: profile.interests ?? '',
      skills: profile.skills ?? ''
    }], []];
  }

  // Student profiles queries
  if (/^INSERT INTO student_profiles \(user_id\) VALUES \(\?\)$/i.test(q)) {
    const user_id = Number(params[0]);
    const id = nextIds.student_profiles++;
    if (!store.student_profiles.some(p => p.user_id === user_id)) {
      store.student_profiles.push({ id, user_id, education: '', interests: '', skills: '', updated_at: new Date() });
    }
    return [{ insertId: id, affectedRows: 1 }, []];
  }

  if (/^SELECT education, interests, skills FROM student_profiles WHERE user_id=\?$/i.test(q)) {
    const userId = Number(params[0]);
    const p = store.student_profiles.find(x => x.user_id === userId);
    return [p ? [{ education: p.education, interests: p.interests, skills: p.skills }] : [], []];
  }

  if (/^SELECT skills, interests FROM student_profiles WHERE user_id=\?$/i.test(q)) {
    const userId = Number(params[0]);
    const p = store.student_profiles.find(x => x.user_id === userId);
    return [p ? [{ skills: p.skills, interests: p.interests }] : [], []];
  }

  if (/^INSERT INTO student_profiles \(user_id,education,interests,skills\) VALUES \(\?,\?,\?,\?\) ON DUPLICATE KEY UPDATE/i.test(q)) {
    const [user_id, education, interests, skills] = params;
    const uid = Number(user_id);
    const existing = store.student_profiles.find(p => p.user_id === uid);
    if (existing) {
      existing.education = education;
      existing.interests = interests;
      existing.skills = skills;
      existing.updated_at = new Date();
    } else {
      store.student_profiles.push({
        id: nextIds.student_profiles++,
        user_id: uid,
        education,
        interests,
        skills,
        updated_at: new Date()
      });
    }
    return [{ affectedRows: 1 }, []];
  }

  // Careers queries
  if (/^SELECT id,title,description,required_skills,learning_path FROM careers ORDER BY title$/i.test(q)) {
    const rows = [...store.careers].sort((a, b) => a.title.localeCompare(b.title));
    return [rows, []];
  }

  if (/^SELECT \* FROM careers$/i.test(q)) {
    return [[...store.careers], []];
  }

  // Recommendations queries
  if (/^INSERT INTO recommendations \(user_id,career_id,match_score\) VALUES \(\?,\?,\?\)$/i.test(q)) {
    const [user_id, career_id, match_score] = params;
    const id = nextIds.recommendations++;
    store.recommendations.push({ id, user_id, career_id, match_score, created_at: new Date() });
    return [{ insertId: id, affectedRows: 1 }, []];
  }

  // Jobs queries
  if (/^SELECT \* FROM jobs ORDER BY created_at DESC$/i.test(q)) {
    const rows = [...store.jobs].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return [rows, []];
  }

  if (/^INSERT INTO jobs \(title,company,location,description,required_skills,apply_url\) VALUES \(\?,\?,\?,\?,\?,\?\)$/i.test(q)) {
    const [title, company, location, description, required_skills, apply_url] = params;
    const id = nextIds.jobs++;
    const parsedSkills = typeof required_skills === 'string' ? JSON.parse(required_skills) : required_skills;
    store.jobs.push({
      id,
      title,
      company,
      location,
      description,
      required_skills: parsedSkills,
      apply_url,
      created_at: new Date()
    });
    return [{ insertId: id, affectedRows: 1 }, []];
  }

  if (/^DELETE FROM jobs WHERE id=\?$/i.test(q)) {
    const id = Number(params[0]);
    const idx = store.jobs.findIndex(j => j.id === id);
    if (idx !== -1) store.jobs.splice(idx, 1);
    return [{ affectedRows: idx !== -1 ? 1 : 0 }, []];
  }

  return [[], []];
}

let realPool = null;
let useMock = !process.env.DB_HOST;

if (!useMock) {
  try {
    realPool = mysql.createPool({
      host: process.env.DB_HOST,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'career_guidance',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 2000
    });
  } catch {
    useMock = true;
  }
} else {
  console.warn('[AI Studio] DB_HOST not configured — using in-memory MySQL mock');
}

const db = {
  isMock: () => useMock,
  async query(sql, params = []) {
    if (useMock || !realPool) {
      return mockQuery(sql, params);
    }
    try {
      return await realPool.query(sql, params);
    } catch (err) {
      console.warn('[AI Studio] MySQL connection failed — falling back to in-memory mock:', err.code || err.message);
      useMock = true;
      return mockQuery(sql, params);
    }
  }
};

export default db;
