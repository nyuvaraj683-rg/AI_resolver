export function normalizeSkills(value) {
  if (Array.isArray(value)) return value.map(x => String(x).trim().toLowerCase()).filter(Boolean);
  return String(value || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
}

export function scoreMatch(studentSkills, requiredSkills) {
  const have = new Set(normalizeSkills(studentSkills));
  const required = normalizeSkills(requiredSkills);
  if (!required.length) return { score: 0, matched: [], missing: [] };
  const matched = required.filter(skill => have.has(skill));
  const missing = required.filter(skill => !have.has(skill));
  return { score: Math.round((matched.length / required.length) * 100), matched, missing };
}
