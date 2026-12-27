import { Suspense } from "react";
import { IntakeForm } from "@/components/forms/intake-form";
import { type AudiencePath, intakeSlugs } from "@/lib/forms/intake-paths";
import { publishedQuestions } from "@/lib/forms/published";

/** The intake with its published questions: of one path, or of all three when the visitor chooses. */
export async function IntakeSection({ lockedPath, id }: { lockedPath?: AudiencePath; id?: string }) {
  const paths = lockedPath ? [lockedPath] : (Object.keys(intakeSlugs) as AudiencePath[]);
  const forms = Object.fromEntries(
    await Promise.all(paths.map(async (path) => [path, await publishedQuestions(intakeSlugs[path])] as const)),
  );
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-line bg-canvas-elevated p-8 text-ink-muted">
          Loading intake…
        </div>
      }
    >
      <IntakeForm forms={forms} lockedPath={lockedPath} id={id} />
    </Suspense>
  );
}
