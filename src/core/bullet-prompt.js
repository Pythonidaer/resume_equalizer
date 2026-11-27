export function checkedKeywordGroups(state) {
  return (state.analysis?.groups ?? []).filter(group => state.visible.has(group.tag) && group.words.length);
}

export function buildBulletPrompt(state) {
  const groups = checkedKeywordGroups(state);
  if (!state.analysis || !groups.length) return '';
  const terms = groups.map(group => `${group.label}: ${group.words.map(word => word.value).join(', ')}`).join('\n');
  return `Use the résumé I attach and the job description below to build concrete, polished résumé bullet points using the role’s exact words and phrases.

First ask which mode I want:
1. Perfect resume for role: an ideal-role benchmark with the closest possible job-description phrasing, including clearly labeled future skill and accomplishment targets.
2. Maximum resume for my experience: the broadest useful set of bullets my experience can support, including relevant skills or accomplishments I confirm that are missing from the attached résumé.
3. Optimal resume for my experience: the strongest, most relevant set of supported bullets for this particular role.
4. Add to global resume: reusable master-résumé bullets grouped by skill or accomplishment, with role-specific variants. Consolidate overlapping bullets while keeping distinct experience.

After I choose:
- Build bullet points from the job description’s wording and the checked-category terms below. Start with as much exact phrasing as possible; when I ask, progressively dial the wording toward more natural phrasing while preserving the facts.
- A skill missing from the attached résumé may still be something I have done. Ask me to confirm relevant experience before ruling it out or treating it as established.
- Use bracketed placeholders for details or measurable results I need to confirm.
- Draft ideal or future bullets even when I have not yet gained the skill or accomplishment. Put these under “Future master résumé” and identify what experience or accomplishment I would need to add them as factual achievements. Keep them separate from current-experience bullets.
- Focus on bullet-specific drafts I can test and refine. Use the documents below as reference material.

WORDS AND PHRASES FROM CHECKED CATEGORIES
${terms}

BEGIN JOB DESCRIPTION
${state.analysis.sourceText}
END JOB DESCRIPTION`;
}
