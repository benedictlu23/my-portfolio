import type { PortfolioData } from '../types/portfolio';

export function lookupPortfolioFacts(question: string, data: PortfolioData): string {
  const q = question.toLowerCase();
  const tokens = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const sections: string[] = [];

  // Check custom Admin AI knowledge notes first
  for (const note of data.aiKnowledgeNotes) {
    if (!note.published) continue;
    const hay = `${note.topic} ${note.answer}`.toLowerCase();
    if (tokens.some((t) => hay.includes(t))) {
      sections.push(`${note.topic}: ${note.answer}`);
    }
  }

  // Match projects
  const matchedProjects = data.projects.filter((p) => {
    if (!p.published) return false;
    const hay = `${p.title} ${p.category} ${p.summary} ${p.description} ${p.stack.join(' ')} ${p.highlights.join(' ')}`.toLowerCase();
    return tokens.some((t) => hay.includes(t));
  });

  if (matchedProjects.length > 0 || q.includes('project') || q.includes('build') || q.includes('work')) {
    const list = matchedProjects.length > 0 ? matchedProjects : data.projects.filter((p) => p.published);
    sections.push(
      'Projects:\n' +
        list
          .map(
            (p) =>
              `• ${p.title} (${p.category}): ${p.summary}${p.repoUrl ? ` [${p.repoUrl}]` : ''}`
          )
          .join('\n')
    );
  }

  // Match experience
  const matchedExp = data.experiences.filter((e) => {
    if (!e.published) return false;
    const hay = `${e.role} ${e.organization} ${e.location || ''} ${e.period} ${e.details}`.toLowerCase();
    return tokens.some((t) => hay.includes(t));
  });

  if (
    matchedExp.length > 0 ||
    q.includes('experience') ||
    q.includes('career') ||
    q.includes('job') ||
    q.includes('history')
  ) {
    const list = matchedExp.length > 0 ? matchedExp : data.experiences.filter((e) => e.published);
    sections.push(
      'Work Experience:\n' +
        list
          .map((e) => `• ${e.role} — ${e.organization} (${e.period}): ${e.details}`)
          .join('\n')
    );
  }

  // Match education & certifications
  const matchedCreds = data.credentials.filter((c) => {
    if (!c.published) return false;
    const hay = `${c.title} ${c.issuer} ${c.period} ${c.details || ''} ${c.kind}`.toLowerCase();
    return tokens.some((t) => hay.includes(t));
  });

  if (
    matchedCreds.length > 0 ||
    q.includes('degree') ||
    q.includes('education') ||
    q.includes('school') ||
    q.includes('college') ||
    q.includes('tesda') ||
    q.includes('cert')
  ) {
    const list = matchedCreds.length > 0 ? matchedCreds : data.credentials.filter((c) => c.published);
    sections.push(
      'Education & Certifications:\n' +
        list
          .map(
            (c) =>
              `• ${c.title} — ${c.issuer} (${c.period})${c.details ? ` — ${c.details}` : ''}`
          )
          .join('\n')
    );
  }

  // Match skills
  const matchedSkills = data.skillGroups.filter((s) => {
    if (!s.published) return false;
    const hay = `${s.category} ${s.items.join(' ')}`.toLowerCase();
    return tokens.some((t) => hay.includes(t));
  });

  if (matchedSkills.length > 0 || q.includes('skill') || q.includes('stack') || q.includes('tech')) {
    const list = matchedSkills.length > 0 ? matchedSkills : data.skillGroups.filter((s) => s.published);
    sections.push(
      'Skills:\n' + list.map((s) => `• ${s.category}: ${s.items.join(', ')}`).join('\n')
    );
  }

  // Match profile/bio/location/github
  if (
    q.includes('who') ||
    q.includes('benedict') ||
    q.includes('location') ||
    q.includes('where') ||
    q.includes('github') ||
    q.includes('bio') ||
    q.includes('contact')
  ) {
    sections.unshift(
      `${data.profile.fullName} (${data.profile.roleTitle}) — ${data.profile.location}. ${data.profile.bio} GitHub: ${data.profile.githubAccounts.join(', ')}`
    );
  }

  if (sections.length === 0) {
    return `No exact match for "${question}" was found in ${data.profile.displayName}'s verified portfolio records. Try asking about his Laravel ERP migration, Agro Inland Resort Reservation System, DeskPantry, PawLedger, LYR Marketing experience, BSIT degree, TESDA certifications, or technical skills.`;
  }

  return sections.join('\n\n');
}
