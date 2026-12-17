import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Upload, Trash2, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { processProfileImageFile } from '../utils/validation';
import { Avatar } from './AuthGuards';

export function ProfilePage() {
  const { user, profile, preferences, updateUserProfile, updateUserPreferences } = useAuth();
  const [form, setForm] = useState({
    displayName: '',
    username: '',
    profilePicture: '',
    biography: '',
    location: '',
    website: '',
    education: '',
    interests: '',
    skills: ''
  });
  const [prefs, setPrefs] = useState({
    careerDigest: true,
    skillReminders: true,
    showProfileInWorkspace: true
  });
  const [busy, setBusy] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (profile) {
      setForm({
        displayName: profile.displayName || user?.displayName || '',
        username: profile.username || '',
        profilePicture: profile.profilePicture || '',
        biography: profile.biography || '',
        location: profile.location || '',
        website: profile.website || '',
        education: profile.education || '',
        interests: profile.interests || '',
        skills: profile.skills || ''
      });
    }
    if (preferences) {
      setPrefs({
        careerDigest: preferences.notificationPreferences?.careerDigest ?? true,
        skillReminders: preferences.notificationPreferences?.skillReminders ?? true,
        showProfileInWorkspace: preferences.privacyPreferences?.showProfileInWorkspace ?? true
      });
    }
  }, [profile, preferences, user]);

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setMessage('');
    setImageBusy(true);
    try {
      const resizedDataUrl = await processProfileImageFile(file);
      setForm((prev) => ({ ...prev, profilePicture: resizedDataUrl }));
      setMessage('Profile picture prepared. Click "Save profile" to store it locally.');
    } catch (err) {
      setError(err.message || 'Could not process image.');
    } finally {
      setImageBusy(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    setBusy(true);
    try {
      await updateUserProfile(form);
      await updateUserPreferences({
        notificationPreferences: {
          careerDigest: prefs.careerDigest,
          skillReminders: prefs.skillReminders
        },
        privacyPreferences: {
          showProfileInWorkspace: prefs.showProfileInWorkspace,
          localOnlyNoticeAccepted: true
        }
      });
      setMessage('Profile and preferences saved locally in IndexedDB.');
    } catch (err) {
      setError(err.message || 'Could not save profile.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-title">
        <div>
          <div className="eyebrow">YOUR FOUNDATION</div>
          <h1>My profile</h1>
          <p className="muted">
            Personalize your identity and list your education, interests, and skills to power career recommendations.
          </p>
        </div>
        <Link to="/settings" className="btn secondary">
          <Settings size={15} /> Account settings
        </Link>
      </div>

      <form className="panel form-stack" onSubmit={handleSave} noValidate>
        <div className="avatar-editor">
          <Avatar src={form.profilePicture} name={form.displayName || user?.displayName} size={72} />
          <div className="avatar-editor-actions">
            <strong>Profile photo</strong>
            <small className="muted">
              PNG, JPEG, WebP, or GIF up to 5 MB. Resized locally and never uploaded externally.
            </small>
            <div className="button-row">
              <label className="btn secondary small-btn upload-label">
                <Upload size={14} /> {imageBusy ? 'Processing…' : 'Choose image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAvatarChange}
                  disabled={imageBusy}
                  hidden
                />
              </label>
              {form.profilePicture && (
                <button
                  type="button"
                  className="btn ghost small-btn"
                  onClick={() => setForm((prev) => ({ ...prev, profilePicture: '' }))}
                >
                  <Trash2 size={14} /> Remove photo
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="form-grid-2">
          <label htmlFor="prof-display-name">
            Display name
            <input
              id="prof-display-name"
              required
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              placeholder="Your full or display name"
            />
          </label>

          <label htmlFor="prof-username">
            Username
            <input
              id="prof-username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="your-handle"
            />
          </label>
        </div>

        <label htmlFor="prof-bio">
          Biography <small className="muted">(optional)</small>
          <textarea
            id="prof-bio"
            rows="2"
            value={form.biography}
            onChange={(e) => setForm({ ...form, biography: e.target.value })}
            placeholder="Brief introduction, learning goals, or projects you enjoy building"
          />
        </label>

        <div className="form-grid-2">
          <label htmlFor="prof-location">
            Location <small className="muted">(optional)</small>
            <input
              id="prof-location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Bengaluru, Remote"
            />
          </label>

          <label htmlFor="prof-website">
            Portfolio or GitHub URL <small className="muted">(optional)</small>
            <input
              id="prof-website"
              type="url"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://github.com/username"
            />
          </label>
        </div>

        <label htmlFor="prof-education">
          Education
          <input
            id="prof-education"
            value={form.education}
            onChange={(e) => setForm({ ...form, education: e.target.value })}
            placeholder="e.g. B.Sc. Computer Science"
          />
        </label>

        <label htmlFor="prof-interests">
          Career interests
          <textarea
            id="prof-interests"
            rows="3"
            value={form.interests}
            onChange={(e) => setForm({ ...form, interests: e.target.value })}
            placeholder="e.g. Frontend development, building accessible apps, data analysis"
          />
        </label>

        <label htmlFor="prof-skills">
          Technical and soft skills <small className="muted">(separate with commas)</small>
          <textarea
            id="prof-skills"
            rows="3"
            value={form.skills}
            onChange={(e) => setForm({ ...form, skills: e.target.value })}
            placeholder="HTML, CSS, JavaScript, React, SQL, Git, communication"
          />
        </label>

        <div className="prefs-block">
          <div className="mini-label">WORKSPACE PREFERENCES</div>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={prefs.careerDigest}
              onChange={(e) => setPrefs((p) => ({ ...p, careerDigest: e.target.checked }))}
            />
            <span>Show personalized career match tips on Dashboard</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={prefs.skillReminders}
              onChange={(e) => setPrefs((p) => ({ ...p, skillReminders: e.target.checked }))}
            />
            <span>Highlight missing skills on Career Matches cards</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={prefs.showProfileInWorkspace}
              onChange={(e) => setPrefs((p) => ({ ...p, showProfileInWorkspace: e.target.checked }))}
            />
            <span>Display my name and avatar in the workspace header</span>
          </label>
        </div>

        <div className="tip">
          <Sparkles size={17} />
          <span>Tip: List skills you can explain or demonstrate in a project. All profile data stays on this device.</span>
        </div>

        {message && <div className="success" role="status">{message}</div>}
        {error && <div className="error" role="alert">{error}</div>}

        <button className="btn primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </>
  );
}
