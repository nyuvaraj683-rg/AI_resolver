import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Compass,
  BriefcaseBusiness,
  Sparkles,
  Bookmark,
  ChevronDown,
  ChevronUp,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getCareerRecommendations,
  getJobRecommendations,
  analyzeResumeText,
  answerCareerQuestion
} from '../services/careerEngine';
import { isSafeHref } from '../utils/validation';

function PageTitle({ eyebrow, title, desc, action }) {
  return (
    <div className="page-title">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="muted">{desc}</p>
      </div>
      {action}
    </div>
  );
}

function Stat({ label, value, note }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong className="tabular-nums">{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function Empty({ text, action }) {
  return (
    <div className="empty">
      <p>{text}</p>
      {action}
    </div>
  );
}

function CareerCard({ item, isSaved, onToggleSave, showMissingSkills = true, headingLevel = 'h3' }) {
  const [expanded, setExpanded] = useState(false);
  const HeadingTag = headingLevel;

  return (
    <div className="career-card">
      <div className="career-card-top">
        <span className="career-icon"><Compass size={20} /></span>
        <div className="card-top-actions">
          <span className="score tabular-nums">{item.score}% match</span>
          <button
            type="button"
            className={`save-btn ${isSaved ? 'saved' : ''}`}
            onClick={() => onToggleSave(item.id)}
            aria-label={isSaved ? `Remove ${item.title} from saved paths` : `Save ${item.title}`}
            title={isSaved ? 'Saved' : 'Save career path'}
          >
            <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <HeadingTag className="career-card-title">{item.title}</HeadingTag>
      <p>{item.description}</p>

      <progress
        className="progress-meter"
        max={100}
        value={item.score}
        aria-label={`Skill match ${item.score}%`}
      />

      <div className="mini-label">MATCHED SKILLS</div>
      <div className="tag-list">
        {item.matched_skills.length ? (
          item.matched_skills.slice(0, 4).map((s) => (
            <span className="tag tag-matched" key={s}>{s}</span>
          ))
        ) : (
          <span className="muted tiny">None matched yet</span>
        )}
      </div>

      {showMissingSkills && item.missing_skills.length > 0 && (
        <>
          <div className="mini-label">SKILLS TO BUILD</div>
          <div className="tag-list">
            {item.missing_skills.slice(0, 4).map((s) => (
              <span className="tag" key={s}>{s}</span>
            ))}
          </div>
        </>
      )}

      <div className="card-footer-row">
        <button
          type="button"
          className="link-btn"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          {expanded ? (
            <>Hide roadmap <ChevronUp size={14} /></>
          ) : (
            <>Learning path <ChevronDown size={14} /></>
          )}
        </button>
        <Link className="text-link" to="/jobs">Find jobs →</Link>
      </div>

      {expanded && (
        <div className="roadmap-drawer">
          <div className="mini-label">RECOMMENDED ROADMAP</div>
          <p className="roadmap-text">{item.learning_path}</p>
        </div>
      )}
    </div>
  );
}

export function DashboardPage() {
  const { user, profile, preferences, savedData, isAuthenticated, toggleSaveCareer, toggleSaveJob } = useAuth();
  const [guestSkills, setGuestSkills] = useState('HTML, CSS, JavaScript, React');
  const [saveError, setSaveError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const activeSkills = isAuthenticated ? (profile?.skills || '') : guestSkills;
  const activeInterests = isAuthenticated ? (profile?.interests || '') : '';
  const showDigest = preferences?.notificationPreferences?.careerDigest ?? true;
  const showMissing = preferences?.notificationPreferences?.skillReminders ?? true;

  const skillList = useMemo(
    () => activeSkills.split(',').map((s) => s.trim()).filter(Boolean),
    [activeSkills]
  );

  const { recommendations } = useMemo(
    () => getCareerRecommendations(activeSkills, activeInterests),
    [activeSkills, activeInterests]
  );

  const jobs = useMemo(
    () => getJobRecommendations(activeSkills).slice(0, 3),
    [activeSkills]
  );

  const savedCareers = savedData?.savedCareerIds || [];
  const savedJobs = savedData?.savedJobIds || [];
  const firstName = user?.displayName?.split(' ')[0];

  async function handleSaveCareer(careerId) {
    setSaveError('');
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    try {
      await toggleSaveCareer(careerId);
    } catch (err) {
      setSaveError(err.message || 'Could not update saved career path.');
    }
  }

  async function handleSaveJob(jobId) {
    setSaveError('');
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    try {
      await toggleSaveJob(jobId);
    } catch (err) {
      setSaveError(err.message || 'Could not update saved job.');
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="OVERVIEW"
        title={isAuthenticated ? `Good to see you, ${firstName || 'there'}!` : 'Explore your next career step'}
        desc="A clearer path to your next opportunity starts with understanding your current skills."
      />

      <div className="hero-card">
        <div>
          <span className="hero-tag"><Sparkles size={14} /> CAREER COMPASS</span>
          <h2>Your skills are the starting point.<br />Your next step is the opportunity.</h2>
          <p>
            {isAuthenticated
              ? 'Explore career paths matched to your saved profile skills and bookmark opportunities.'
              : 'Try matching skills right away as a guest, or create a local account to save your profile and bookmarks.'}
          </p>
          <div className="button-row">
            <Link className="btn light" to={isAuthenticated ? '/profile' : '/register'}>
              {isAuthenticated ? 'Update my profile' : 'Create local account'}
            </Link>
            {!isAuthenticated && (
              <Link className="btn hero-ghost" to="/careers">
                Explore paths
              </Link>
            )}
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="hero-symbol"><Compass size={70} /></div>
          <span className="float-chip chip-one">Skills</span>
          <span className="float-chip chip-two">Growth</span>
        </div>
      </div>

      {!isAuthenticated && (
        <div className="search-panel guest-skill-bar">
          <label htmlFor="guest-skills-input" className="grow">
            Quick skill preview <small className="muted">(try editing skills as a guest)</small>
            <input
              id="guest-skills-input"
              value={guestSkills}
              onChange={(e) => setGuestSkills(e.target.value)}
              placeholder="HTML, CSS, JavaScript, Python, SQL"
            />
          </label>
          <Link to="/login" className="btn secondary">
            Sign in to save
          </Link>
        </div>
      )}

      <div className="stats-grid">
        <Stat
          label="Skills listed"
          value={skillList.length}
          note={isAuthenticated ? 'In your saved profile' : 'In guest preview'}
        />
        <Stat
          label="Career paths"
          value={recommendations.length}
          note="Ranked by skill fit"
        />
        <Stat
          label="Saved items"
          value={savedCareers.length + savedJobs.length}
          note={isAuthenticated ? `${savedCareers.length} paths · ${savedJobs.length} jobs` : 'Sign in to bookmark'}
        />
      </div>

      {saveError && <div className="error compact-tip" role="alert">{saveError}</div>}

      {showDigest && isAuthenticated && !skillList.length && (
        <div className="tip">
          <Sparkles size={17} />
          <span>
            Your profile has no skills listed yet. <Link to="/profile" className="text-link">Add your skills</Link> to unlock personalized match percentages.
          </span>
        </div>
      )}

      <div className="section-heading">
        <div>
          <h2>Top career matches</h2>
          <p className="muted">Based on {isAuthenticated ? 'the skills in your profile' : 'your preview skills'}</p>
        </div>
        <Link to="/careers" className="text-link">View all →</Link>
      </div>

      <div className="card-grid">
        {recommendations.slice(0, 3).map((item) => (
          <CareerCard
            key={item.id}
            item={item}
            isSaved={savedCareers.includes(item.id)}
            onToggleSave={handleSaveCareer}
            showMissingSkills={showMissing}
          />
        ))}
      </div>

      <div className="section-heading">
        <div>
          <h2>Suggested opportunities</h2>
          <p className="muted">Example roles ranked by skill alignment</p>
        </div>
        <Link to="/jobs" className="text-link">Browse jobs →</Link>
      </div>

      <div className="list-card">
        {jobs.map((j) => {
          const isSaved = savedJobs.includes(j.id);
          return (
            <div className="job-row" key={j.id}>
              <div className="company-mark"><BriefcaseBusiness size={18} /></div>
              <div className="grow">
                <b>{j.title}</b>
                <p className="muted">{j.company} · {j.location}</p>
              </div>
              <span className="match-pill tabular-nums">{j.match_score ?? 0}% match</span>
              <button
                type="button"
                className={`save-btn ${isSaved ? 'saved' : ''}`}
                onClick={() => handleSaveJob(j.id)}
                aria-label={isSaved ? `Remove ${j.title} bookmark` : `Save ${j.title}`}
              >
                <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
              </button>
            </div>
          );
        })}
        {!jobs.length && <Empty text="Add skills to see tailored job matches." />}
      </div>
    </>
  );
}

export function CareersPage() {
  const { profile, preferences, savedData, isAuthenticated, toggleSaveCareer } = useAuth();
  const [skillInput, setSkillInput] = useState(null);
  const [filterMode, setFilterMode] = useState('all');
  const [saveError, setSaveError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const effectiveSkills = skillInput !== null ? skillInput : (profile?.skills || '');
  const showMissing = preferences?.notificationPreferences?.skillReminders ?? true;
  const savedIds = savedData?.savedCareerIds || [];

  const { recommendations, note } = useMemo(
    () => getCareerRecommendations(effectiveSkills, profile?.interests || ''),
    [effectiveSkills, profile?.interests]
  );

  const visibleItems = useMemo(() => {
    if (filterMode === 'saved') {
      return recommendations.filter((c) => savedIds.includes(c.id));
    }
    return recommendations;
  }, [filterMode, recommendations, savedIds]);

  async function handleSave(careerId) {
    setSaveError('');
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    try {
      await toggleSaveCareer(careerId);
    } catch (err) {
      setSaveError(err.message || 'Could not save career path.');
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="DISCOVER YOUR DIRECTION"
        title="Career matches"
        desc="Explore roles aligned with your skills, missing skill gaps, and learning roadmaps."
      />

      <div className="search-panel">
        <label htmlFor="career-skills-filter" className="grow">
          Test or match skills
          <input
            id="career-skills-filter"
            value={effectiveSkills}
            onChange={(e) => setSkillInput(e.target.value)}
            placeholder="HTML, CSS, JavaScript, React, Python, SQL"
          />
        </label>
        <div className="segmented-tabs" role="tablist" aria-label="Filter career paths">
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'all'}
            className={`seg-btn ${filterMode === 'all' ? 'active' : ''}`}
            onClick={() => setFilterMode('all')}
          >
            All paths ({recommendations.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'saved'}
            className={`seg-btn ${filterMode === 'saved' ? 'active' : ''}`}
            onClick={() => setFilterMode('saved')}
          >
            Saved ({savedIds.length})
          </button>
        </div>
      </div>

      <div className="tip">
        <Sparkles size={17} />
        <span>{note}</span>
      </div>

      {saveError && <div className="error compact-tip" role="alert">{saveError}</div>}

      {visibleItems.length ? (
        <div className="card-grid">
          {visibleItems.map((item) => (
            <CareerCard
              key={item.id}
              item={item}
              isSaved={savedIds.includes(item.id)}
              onToggleSave={handleSave}
              showMissingSkills={showMissing}
              headingLevel="h2"
            />
          ))}
        </div>
      ) : (
        <div className="list-card">
          <Empty
            text={
              isAuthenticated
                ? 'No saved career paths yet. Bookmark any path above to track it here.'
                : 'Sign in to save career paths to your local account.'
            }
            action={
              !isAuthenticated ? (
                <Link to="/login" state={{ from: location }} className="btn primary small-btn">
                  Sign in to save paths
                </Link>
              ) : (
                <button type="button" className="btn secondary small-btn" onClick={() => setFilterMode('all')}>
                  Browse all paths
                </button>
              )
            }
          />
        </div>
      )}
    </>
  );
}

export function JobsPage() {
  const { profile, savedData, isAuthenticated, toggleSaveJob } = useAuth();
  const [skills, setSkills] = useState(null);
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [saveError, setSaveError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const savedIds = savedData?.savedJobIds || [];
  const effectiveSkills = skills !== null ? skills : (profile?.skills || '');

  const jobs = useMemo(() => {
    const matched = getJobRecommendations(effectiveSkills, query);
    if (filterMode === 'saved') {
      return matched.filter((j) => savedIds.includes(j.id));
    }
    return matched;
  }, [effectiveSkills, query, filterMode, savedIds]);

  async function handleSave(jobId) {
    setSaveError('');
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    try {
      await toggleSaveJob(jobId);
    } catch (err) {
      setSaveError(err.message || 'Could not save job.');
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="OPPORTUNITIES"
        title="Job recommendations"
        desc="Compare role requirements with your skills and save opportunities you want to revisit."
      />

      <div className="search-panel jobs-filter-panel">
        <label htmlFor="jobs-skills-input" className="grow">
          Your skills
          <input
            id="jobs-skills-input"
            value={effectiveSkills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="React, JavaScript, SQL"
          />
        </label>
        <label htmlFor="jobs-query-input" className="grow">
          Search role, company, or location
          <input
            id="jobs-query-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Frontend, Remote, Bengaluru…"
          />
        </label>
        <div className="segmented-tabs" role="tablist" aria-label="Filter job listings">
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'all'}
            className={`seg-btn ${filterMode === 'all' ? 'active' : ''}`}
            onClick={() => setFilterMode('all')}
          >
            All ({getJobRecommendations(effectiveSkills, query).length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'saved'}
            className={`seg-btn ${filterMode === 'saved' ? 'active' : ''}`}
            onClick={() => setFilterMode('saved')}
          >
            Saved ({savedIds.length})
          </button>
        </div>
      </div>

      {saveError && <div className="error compact-tip" role="alert">{saveError}</div>}

      <div className="list-card">
        {jobs.map((j) => {
          const isSaved = savedIds.includes(j.id);
          return (
            <div className="job-card" key={j.id}>
              <div className="job-row">
                <div className="company-mark"><BriefcaseBusiness size={18} /></div>
                <div className="grow">
                  <h2 className="job-card-title">{j.title}</h2>
                  <p className="muted">{j.company} · {j.location}</p>
                </div>
                {j.match_score !== null && (
                  <span className="match-pill tabular-nums">{j.match_score}% skill match</span>
                )}
                <button
                  type="button"
                  className={`save-btn ${isSaved ? 'saved' : ''}`}
                  onClick={() => handleSave(j.id)}
                  aria-label={isSaved ? `Remove ${j.title} from saved jobs` : `Save ${j.title}`}
                >
                  <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
                </button>
              </div>
              <p>{j.description}</p>
              <div className="tag-list">
                {j.required_skills.map((s) => (
                  <span className="tag" key={s}>{s}</span>
                ))}
              </div>
              {isSafeHref(j.apply_url) && (
                <a className="text-link" href={j.apply_url} target="_blank" rel="noopener noreferrer">
                  View opportunity →
                </a>
              )}
            </div>
          );
        })}

        {!jobs.length && (
          <Empty
            text={
              filterMode === 'saved'
                ? isAuthenticated
                  ? 'No saved jobs match your current filters.'
                  : 'Sign in to save jobs to your local account.'
                : 'No job listings match your search.'
            }
            action={
              filterMode === 'saved' && !isAuthenticated ? (
                <Link to="/login" state={{ from: location }} className="btn primary small-btn">
                  Sign in to save jobs
                </Link>
              ) : null
            }
          />
        )}
      </div>
    </>
  );
}

export function ResumePage() {
  const { profile, isAuthenticated, updateUserProfile } = useAuth();
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [syncMessage, setSyncMessage] = useState('');

  function readFile(file) {
    setError('');
    setSyncMessage('');
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.txt')) {
      setError('This tool supports .txt files. You can also paste your resume text below.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setError('Text file is too large (1 MB max).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result || ''));
    reader.onerror = () => setError('Could not read the selected file.');
    reader.readAsText(file);
  }

  function handleAnalyze(e) {
    e.preventDefault();
    setError('');
    setSyncMessage('');
    setResult(null);
    try {
      const analysis = analyzeResumeText(text);
      setResult(analysis);
    } catch (err) {
      setError(err.message || 'Analysis failed.');
    }
  }

  async function handleAddSkillsToProfile() {
    if (!result?.detected_skills?.length || !isAuthenticated) return;
    setError('');
    setSyncMessage('');
    try {
      const currentSkills = String(profile?.skills || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const existingLower = new Set(currentSkills.map((s) => s.toLowerCase()));
      const additions = result.detected_skills.filter((s) => !existingLower.has(s.toLowerCase()));
      const merged = [...currentSkills, ...additions].join(', ');
      await updateUserProfile({ skills: merged });
      setSyncMessage(
        additions.length
          ? `Added ${additions.length} newly detected skill(s) to your local profile.`
          : 'All detected skills are already in your profile.'
      );
    } catch (err) {
      setError(err.message || 'Could not update profile skills.');
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="PROFILE REVIEW"
        title="Resume analyzer"
        desc="Get an instant local text review, skill extraction, and practical improvement suggestions."
      />

      <form className="panel form-stack" onSubmit={handleAnalyze}>
        <label htmlFor="resume-file">
          Upload a text resume (.txt)
          <input
            id="resume-file"
            type="file"
            accept=".txt,text/plain"
            onChange={(e) => readFile(e.target.files?.[0])}
          />
        </label>

        <label htmlFor="resume-text">
          Or paste your resume text
          <textarea
            id="resume-text"
            rows="10"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste your resume content here (processed locally in your browser)…"
          />
        </label>

        <div className="button-row">
          <button className="btn primary">Analyze resume</button>
          {text && (
            <button
              type="button"
              className="btn secondary"
              onClick={() => {
                setText('');
                setResult(null);
                setError('');
                setSyncMessage('');
              }}
            >
              Clear
            </button>
          )}
        </div>

        {error && <div className="error" role="alert">{error}</div>}
      </form>

      {result && (
        <div className="panel result-panel">
          <div className="eyebrow">ANALYSIS RESULT</div>
          <h2>{result.summary}</h2>

          <h3>Detected skills</h3>
          <div className="tag-list">
            {result.detected_skills.map((s) => (
              <span className="tag tag-matched" key={s}>{s}</span>
            ))}
            {!result.detected_skills.length && (
              <span className="muted">No recognised skills found.</span>
            )}
          </div>

          {isAuthenticated && result.detected_skills.length > 0 && (
            <div className="sync-skills-row">
              <button type="button" className="btn secondary small-btn" onClick={handleAddSkillsToProfile}>
                <CheckCircle2 size={15} /> Add detected skills to my profile
              </button>
              {syncMessage && <span className="success-inline">{syncMessage}</span>}
            </div>
          )}

          <h3>Suggestions</h3>
          {result.suggestions.length ? (
            <ul>
              {result.suggestions.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">Your resume covers education, projects, experience, portfolio links, and core technical skills.</p>
          )}
        </div>
      )}
    </>
  );
}

const QUICK_PROMPTS = [
  'What should I learn for a frontend developer role?',
  'How do I structure my resume for internships?',
  'How should I prepare for technical interviews?',
  'What skills do I need for data analysis?'
];

export function AssistantPage() {
  const { profile, isAuthenticated } = useAuth();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      from: 'bot',
      text: 'Hello! I can help with career paths, skills, resumes, interviews, and internships. What would you like to explore?'
    }
  ]);
  const [error, setError] = useState('');

  function askQuestion(rawQ) {
    setError('');
    const q = String(rawQ || '').trim();
    if (!q) return;
    try {
      const answer = answerCareerQuestion(q, isAuthenticated ? profile?.skills : '');
      setMessages((m) => [...m, { from: 'you', text: q }, { from: 'bot', text: answer }]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Unable to process question.');
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    askQuestion(question);
  }

  return (
    <>
      <PageTitle
        eyebrow="CAREER SUPPORT"
        title="Career assistant"
        desc="Ask questions about learning paths, resumes, interviews, and job preparation."
      />

      <div className="quick-prompts">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="prompt-btn"
            onClick={() => askQuestion(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="chat-panel">
        <div className="chat-head">
          <span className="chat-avatar"><Sparkles size={18} /></span>
          <div>
            <b>PathFinder Assistant</b>
            <small>Local FAQ guidance · Runs offline in your browser</small>
          </div>
        </div>

        <div className="chat-messages">
          {messages.map((m, i) => (
            <div key={i} className={`message ${m.from}`}>
              {m.text}
            </div>
          ))}
        </div>

        <form className="chat-form" onSubmit={handleSubmit}>
          <label htmlFor="assistant-question" className="sr-only">
            Ask a career question
          </label>
          <input
            id="assistant-question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about a career or skill…"
            maxLength={1000}
          />
          <button className="btn primary" disabled={!question.trim()}>
            Send
          </button>
        </form>
        {error && <div className="error chat-error">{error}</div>}
      </div>

      <p className="muted tiny assistant-note">
        This starter assistant uses predefined rule-based career guidance responses locally in your browser. It is not a live generative AI model.
      </p>
    </>
  );
}
