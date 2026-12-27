const block = "rounded-2xl bg-line/60 motion-safe:animate-pulse";

/** The rough shape of a page, so little moves when the real one arrives. */
export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <p role="status" className="sr-only">
        Loading…
      </p>
      <div aria-hidden="true">
        <div className={`h-8 w-56 ${block}`} />
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className={`h-24 ${block}`} />
          <div className={`h-24 ${block}`} />
          <div className={`h-24 ${block}`} />
        </div>
        <div className={`mt-6 h-64 ${block}`} />
      </div>
    </div>
  );
}
