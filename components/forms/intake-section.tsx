import { IntakeForm } from "@/components/forms/intake-form";
import { type AudiencePath, intakeSlugs } from "@/lib/forms/intake-paths";
import { publishedQuestions } from "@/lib/forms/published";

/**
 * The intake with its published questions: of one path, or of all three when the visitor chooses. The questions are
 * part of the HTML, so they show before the scripts have loaded and to readers that run none.
 */
export async function IntakeSection({
  lockedPath,
  initialPath,
  id,
}: {
  lockedPath?: AudiencePath;
  /** Chosen in advance by the link that was followed. The visitor can still change it. */
  initialPath?: AudiencePath;
  id?: string;
}) {
  const paths = lockedPath ? [lockedPath] : (Object.keys(intakeSlugs) as AudiencePath[]);
  const forms = Object.fromEntries(
    await Promise.all(paths.map(async (path) => [path, await publishedQuestions(intakeSlugs[path])] as const)),
  );
  return <IntakeForm key={initialPath} forms={forms} lockedPath={lockedPath} initialPath={initialPath} id={id} />;
}
