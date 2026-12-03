import { PROFILE } from '@shared/data/portfolio.data';

/** Generated next to the résumé PDFs by scripts/resume/build.mjs. */
export const LLMS_INDEX_URL = `${PROFILE.siteUrl}/llms.txt`;

export const LLMS_PROFILE_URL = `${PROFILE.siteUrl}${$localize`:@@hero.ai.file:/llms-full.txt`}`;

export const ASK_AI_PROMPT = $localize`:@@hero.ai.prompt:Read ${LLMS_PROFILE_URL}:url: and answer my questions about Alexey Popov as a candidate. Use only facts from that file; if something is not there, say so.`;

export const ASK_AI_QUESTIONS: readonly string[] = [
  $localize`:@@hero.ai.q1:Is he a fit for a Tech Lead role on an Angular team?`,
  $localize`:@@hero.ai.q2:What has he shipped for Smart TV and mobile?`,
  $localize`:@@hero.ai.q3:How does he approach testing and code review?`,
];

export const COPIED_RESET_MS = 2000;
