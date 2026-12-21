/**
 * Shown when a list or record could not be loaded, so a refused or failed request never looks like "nothing here"
 * (RBAC plan UX-02). Server-safe: the retry is a plain link back to the same page.
 */
export function LoadError({ what, status }: { what: string; status?: number }) {
  const reason =
    status === 401
      ? "Your session ended. Sign in again to continue."
      : status === 403
        ? "Your account does not have access to this."
        : status === 404
          ? "It may have been removed, or the link is out of date."
          : "Something went wrong on our side. Try again in a minute.";
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800" role="alert">
      <p className="font-semibold">Could not load {what}.</p>
      <p className="mt-1">{reason}</p>
      {status !== 403 && status !== 404 ? (
        <a href="" className="mt-3 inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4">
          Try again
        </a>
      ) : null}
    </div>
  );
}
