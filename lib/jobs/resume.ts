/** Vercel refuses request bodies over 4.5 MB, so larger resumes cannot pass through this site. */
export const SITE_UPLOAD_BYTES = 4 * 1024 * 1024;

/**
 * Where the browser sends a resume: through this site, which works from every address the site has, or straight to the
 * API's signed address when the file is too large for that. The second way needs the site in CORS_ALLOWED_ORIGINS.
 */
export function resumeAddress(ticket: { objectId: string; uploadUrl: string }, bytes: number): string {
  if (bytes > SITE_UPLOAD_BYTES) {
    return ticket.uploadUrl;
  }
  const query = new URL(ticket.uploadUrl).searchParams;
  query.set("id", ticket.objectId);
  return `/api/jobs/resume?${query}`;
}
