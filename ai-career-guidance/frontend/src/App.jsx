import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { Compass, LayoutDashboard, UserRound, BriefcaseBusiness, FileText, MessageCircle, LogOut, Sparkles, Menu, X } from 'lucide-react';
import api from './api';

function Protected({ children }) {
  return localStorage.getItem('career_token') ? children : <Navigate to="/login" replace />;
}
function Shell({ children, user, onLogout }) {
  const [open, setOpen] = useState(false);
  const links = [
    ['/dashboard','Dashboard',LayoutDashboard], ['/profile','My Profile',UserRound],
    ['/careers','Career Matches',Compass], ['/jobs','Jobs',BriefcaseBusiness],
    ['/resume','Resume Review',FileText], ['/assistant','Career Assistant',MessageCircle]
  ];
  return <div className="app-shell">
    <aside className={`sidebar ${open?'show':''}`}>
      <Link to="/dashboard" className="brand"><span className="brand-icon"><Compass size={22}/></span> PathFinder</Link>
      <p className="side-label">WORKSPACE</p>
      {links.map(([path,label,Icon])=><Link onClick={()=>setOpen(false)} className="nav-link" to={path} key={path}><Icon size={18}/>{label}</Link>)}
      <div className="sidebar-bottom"><div className="user-mini"><div className="avatar">{user?.name?.[0]?.toUpperCase() || 'S'}</div><div><b>{user?.name}</b><small>Student account</small></div></div><button className="logout" onClick={onLogout}><LogOut size={17}/> Sign out</button></div>
    </aside>
    {open && <button className="mobile-shade" onClick={()=>setOpen(false)} aria-label="Close menu"/>}
    <main className="main-area"><header className="topbar"><button className="mobile-menu" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button><span>Career development workspace</span><div className="top-user"><span className="online-dot"/> {user?.name}</div></header><div className="page-wrap">{children}</div></main>
  </div>;
}
function Auth({ mode, onAuth }) {
  const [form,setForm]=useState({name:'',email:'',password:''});
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const nav=useNavigate();
  const register=mode==='register';
  async function submit(e){
    e.preventDefault();setError('');setBusy(true);
    try{const {data}=await api.post(`/auth/${register?'register':'login'}`,form);localStorage.setItem('career_token',data.token);onAuth(data.user);nav('/dashboard');}
    catch(err){setError(err.response?.data?.message || 'Unable to connect to server.');}
    finally{setBusy(false);}
  }
  return <div className="auth-page"><div className="auth-card"><Link to="/" className="brand"><span className="brand-icon"><Compass/></span> PathFinder</Link><div className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</div><h1>{register?'Create your account':'Welcome back'}</h1><p className="muted">{register?'Build a career plan around your strengths.':'Continue exploring your career possibilities.'}</p>
    <form onSubmit={submit} className="form-stack">{register&&<label>Full name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Your name"/></label>}<label>Email address<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@example.com"/></label><label>Password<input required minLength="8" type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="At least 8 characters"/></label>{error&&<div className="error">{error}</div>}<button className="btn primary full" disabled={busy}>{busy?'Please wait…':register?'Create account':'Sign in'}</button></form>
    <p className="auth-switch">{register?'Already have an account?':'New to PathFinder?'} <Link to={register?'/login':'/register'}>{register?'Sign in':'Create an account'}</Link></p><small className="muted center">Your profile information is stored in your project database.</small></div></div>;
}
function PageTitle({eyebrow,title,desc,action}){return <div className="page-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="muted">{desc}</p></div>{action}</div>}
function Dashboard({user}) {
  const [profile,setProfile]=useState({education:'',interests:'',skills:''});
  const [matches,setMatches]=useState([]);
  const [jobs,setJobs]=useState([]);
  const [error,setError]=useState('');
  useEffect(()=>{(async()=>{try{const [p,c]=await Promise.all([api.get('/profile'),api.get('/careers/recommendations')]);setProfile(p.data.profile);setMatches(c.data.recommendations);const j=await api.get('/jobs',{params:{skills:p.data.profile.skills}});setJobs(j.data.jobs.slice(0,3));}catch(e){setError(e.response?.data?.message||'Could not load dashboard.')}})();},[]);
  const skills=profile.skills?.split(',').map(s=>s.trim()).filter(Boolean)||[];
  return <><PageTitle eyebrow="OVERVIEW" title={`Good to see you, ${user?.name?.split(' ')[0]||'there'}!`} desc="A clearer path to your next opportunity starts with one step."/><div className="hero-card"><div><span className="hero-tag"><Sparkles size={14}/> CAREER COMPASS</span><h2>Your skills are the starting point.<br/>Your next step is the opportunity.</h2><p>Explore career paths matched to your interests and current skills.</p><Link className="btn light" to="/profile">Update my profile</Link></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-symbol"><Compass size={70}/></div><span className="float-chip chip-one">Skills</span><span className="float-chip chip-two">Growth</span></div></div>
  {error&&<div className="error">{error}</div>}<div className="stats-grid"><Stat label="Skills listed" value={skills.length} note="In your profile"/><Stat label="Career paths" value={matches.length} note="Recommended matches"/><Stat label="Job listings" value={jobs.length} note="Featured opportunities"/></div>
  <div className="section-heading"><div><h2>Career matches</h2><p className="muted">Based on the skills in your profile</p></div><Link to="/careers" className="text-link">View all <span>→</span></Link></div>
  <div className="card-grid">{matches.slice(0,3).map(m=><CareerCard key={m.id} item={m}/>)}</div>
  <div className="section-heading"><div><h2>Suggested opportunities</h2><p className="muted">Explore example listings and their skill fit</p></div><Link to="/jobs" className="text-link">Browse jobs →</Link></div>
  <div className="list-card">{jobs.map(j=><div className="job-row" key={j.id}><div className="company-mark"><BriefcaseBusiness/></div><div className="grow"><b>{j.title}</b><p className="muted">{j.company} · {j.location}</p></div><span className="match-pill">{j.match_score??0}% match</span></div>)}{!jobs.length&&<Empty text="Add your skills in My Profile to see job matches."/>}</div>
  </>;
}
function Stat({label,value,note}){return <div className="stat-card"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>}
function CareerCard({item}){return <div className="career-card"><div className="career-card-top"><span className="career-icon"><Compass/></span><span className="score">{item.score}% match</span></div><h3>{item.title}</h3><p>{item.description}</p><div className="progress"><span style={{width:`${item.score}%`}}/></div><div className="mini-label">MATCHED SKILLS</div><div className="tag-list">{(item.matched_skills||[]).slice(0,4).map(s=><span className="tag" key={s}>{s}</span>)}</div><Link className="text-link" to="/careers">Explore path →</Link></div>}
function Empty({text}){return <div className="empty">{text}</div>}
function Profile() {
  const [form,setForm]=useState({education:'',interests:'',skills:''});const [message,setMessage]=useState('');const [error,setError]=useState('');
  useEffect(()=>{api.get('/profile').then(r=>setForm(r.data.profile)).catch(()=>setError('Could not load profile.'));},[]);
  async function save(e){e.preventDefault();setMessage('');setError('');try{await api.put('/profile',form);setMessage('Profile saved successfully.');}catch(e){setError(e.response?.data?.message||'Save failed.');}}
  return <><PageTitle eyebrow="YOUR FOUNDATION" title="My profile" desc="Tell us about your education, interests and skills. These details power your recommendations."/><form className="panel form-stack" onSubmit={save}><label>Education<input value={form.education||''} onChange={e=>setForm({...form,education:e.target.value})} placeholder="e.g. B.Sc. Computer Science"/></label><label>Career interests<textarea rows="3" value={form.interests||''} onChange={e=>setForm({...form,interests:e.target.value})} placeholder="e.g. Web development, building useful apps, data"/></label><label>Technical and soft skills <small className="muted">(separate with commas)</small><textarea rows="4" value={form.skills||''} onChange={e=>setForm({...form,skills:e.target.value})} placeholder="HTML, CSS, JavaScript, React, Java, communication"/></label><div className="tip"><Sparkles size={17}/> Tip: List skills you can explain or demonstrate in a project.</div>{message&&<div className="success">{message}</div>}{error&&<div className="error">{error}</div>}<button className="btn primary">Save profile</button></form></>;
}
function Careers() {
 const [items,setItems]=useState([]);const [note,setNote]=useState('');const [loading,setLoading]=useState(true);
 useEffect(()=>{api.get('/careers/recommendations').then(r=>{setItems(r.data.recommendations);setNote(r.data.note);}).catch(()=>setNote('Unable to calculate recommendations. Add profile skills and try again.')).finally(()=>setLoading(false));},[]);
 return <><PageTitle eyebrow="DISCOVER YOUR DIRECTION" title="Career matches" desc="Explore roles that align with your current skill set."/><div className="tip"><Sparkles size={17}/> {note||'Your matches are calculated from your profile.'}</div>{loading?<p>Calculating matches…</p>:<div className="card-grid">{items.map(item=><CareerCard key={item.id} item={item}/>)}</div>}</>;
}
function Jobs() {
 const [jobs,setJobs]=useState([]);const [skills,setSkills]=useState('');const [searched,setSearched]=useState('');
 async function load(s=''){const r=await api.get('/jobs',{params:{skills:s}});setJobs(r.data.jobs);}
 useEffect(()=>{api.get('/profile').then(r=>{const s=r.data.profile.skills||'';setSkills(s);load(s);}).catch(()=>load());},[]);
 async function submit(e){e.preventDefault();setSearched(skills);load(skills);}
 return <><PageTitle eyebrow="OPPORTUNITIES" title="Job recommendations" desc="Review example roles and compare their required skills with yours."/><form className="search-panel" onSubmit={submit}><label className="grow">Your skills<input value={skills} onChange={e=>setSkills(e.target.value)} placeholder="React, JavaScript, SQL"/></label><button className="btn primary">Find matches</button></form><div className="list-card">{jobs.map(j=><div className="job-card" key={j.id}><div className="job-row"><div className="company-mark"><BriefcaseBusiness/></div><div className="grow"><h3>{j.title}</h3><p className="muted">{j.company} · {j.location}</p></div>{j.match_score!==null&&<span className="match-pill">{j.match_score}% skill match</span>}</div><p>{j.description}</p><div className="tag-list">{j.required_skills.map(s=><span className="tag" key={s}>{s}</span>)}</div><a className="text-link" href={j.apply_url||'#'} target="_blank" rel="noreferrer">View opportunity →</a></div>)}{!jobs.length&&<Empty text="No listings yet. Please check again later."/ >}</div>{searched&&<p className="muted tiny">Matching against: {searched}</p>}</>;
}
function Resume() {
 const [text,setText]=useState('');const [result,setResult]=useState(null);const [error,setError]=useState('');
 function readFile(file){if(!file)return;if(!file.name.toLowerCase().endsWith('.txt')){setError('This starter supports .txt files. You can also paste resume text below.');return;}const reader=new FileReader();reader.onload=()=>setText(String(reader.result||''));reader.readAsText(file);}
 async function analyze(e){e.preventDefault();setError('');setResult(null);try{const r=await api.post('/assistant/analyze-resume',{text});setResult(r.data);}catch(e){setError(e.response?.data?.message||'Analysis failed.');}}
 return <><PageTitle eyebrow="PROFILE REVIEW" title="Resume analyzer" desc="Get a basic text-based review and practical improvement suggestions."/><form className="panel form-stack" onSubmit={analyze}><label>Upload a text resume (.txt)<input type="file" accept=".txt,text/plain" onChange={e=>readFile(e.target.files?.[0])}/></label><label>Or paste your resume text<textarea rows="12" value={text} onChange={e=>setText(e.target.value)} placeholder="Paste your resume content here…"/></label><button className="btn primary">Analyze resume</button>{error&&<div className="error">{error}</div>}</form>{result&&<div className="panel result-panel"><div className="eyebrow">ANALYSIS RESULT</div><h2>{result.summary}</h2><h3>Detected skills</h3><div className="tag-list">{result.detected_skills.map(s=><span className="tag" key={s}>{s}</span>)}{!result.detected_skills.length&&<span className="muted">No recognised skills found.</span>}</div><h3>Suggestions</h3><ul>{result.suggestions.map(s=><li key={s}>{s}</li>)}</ul></div>}</>;
}
function Assistant() {
 const [question,setQuestion]=useState('');const [messages,setMessages]=useState([{from:'bot',text:'Hello! I can help with career paths, skills, resumes, interviews and internships. What would you like to explore?'}]);const [busy,setBusy]=useState(false);
 async function send(e){e.preventDefault();if(!question.trim()||busy)return;const q=question.trim();setMessages(m=>[...m,{from:'you',text:q}]);setQuestion('');setBusy(true);try{const r=await api.post('/assistant/chat',{question:q});setMessages(m=>[...m,{from:'bot',text:r.data.answer}]);}catch{setMessages(m=>[...m,{from:'bot',text:'Sorry, I could not reach the assistant. Please try again.'}]);}finally{setBusy(false);}}
 return <><PageTitle eyebrow="CAREER SUPPORT" title="Career assistant" desc="Ask questions about learning paths, resumes, interviews and job preparation."/><div className="chat-panel"><div className="chat-head"><span className="chat-avatar"><Sparkles/></span><div><b>PathFinder Assistant</b><small>Career guidance · Starter FAQ mode</small></div><span className="online-dot"/></div><div className="chat-messages">{messages.map((m,i)=><div key={i} className={`message ${m.from}`}>{m.text}</div>)}{busy&&<div className="message bot">Thinking…</div>}</div><form className="chat-form" onSubmit={send}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask about a career or skill…" maxLength="1000"/><button className="btn primary" disabled={busy||!question.trim()}>Send</button></form></div><p className="muted tiny">This starter assistant uses predefined career guidance responses. It is not a live generative AI model.</p></>;
}
export default function App(){
 const [user,setUser]=useState(null);const nav=useNavigate();
 useEffect(()=>{if(localStorage.getItem('career_token'))api.get('/auth/me').then(r=>setUser(r.data.user)).catch(()=>{localStorage.removeItem('career_token');setUser(null);});},[]);
 function logout(){localStorage.removeItem('career_token');setUser(null);nav('/login');}
 return <Routes><Route path="/login" element={<Auth mode="login" onAuth={setUser}/>}/><Route path="/register" element={<Auth mode="register" onAuth={setUser}/>}/><Route path="*" element={<Protected><Shell user={user} onLogout={logout}><Routes><Route path="/dashboard" element={<Dashboard user={user}/>}/><Route path="/profile" element={<Profile/>}/><Route path="/careers" element={<Careers/>}/><Route path="/jobs" element={<Jobs/>}/><Route path="/resume" element={<Resume/>}/><Route path="/assistant" element={<Assistant/>}/><Route path="*" element={<Navigate to="/dashboard" replace/>}/></Routes></Shell></Protected>}/></Routes>;
}
