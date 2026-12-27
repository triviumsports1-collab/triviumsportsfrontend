import "server-only";
import { resolveSpringBase } from "@/lib/api/spring-base";
import type { FormDefinition } from "@/lib/api/types";
import { builtInForm, questionsOf, type PublicForm, type Question } from "@/lib/forms/questions";

/** Expired when a new version is published on the Forms page. */
export const formTag = (slug: string) => `form:${slug}`;

/**
 * The published questions, kept for five minutes. While the API cannot be reached the built-in ones are shown, so the
 * page always has a form; the API checks the answers in any case.
 */
export async function publishedQuestions(slug: PublicForm): Promise<Question[]> {
  try {
    const response = await fetch(`${resolveSpringBase()}/api/v1/forms/${slug}`, {
      next: { revalidate: 300, tags: [formTag(slug)] },
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      const { schemaJson } = (await response.json()) as FormDefinition;
      const questions = questionsOf(schemaJson, slug);
      if (questions.length > 0) return questions;
    } else {
      console.error(`Form ${slug}: the API answered ${response.status}, showing the built-in questions`);
    }
  } catch (error) {
    console.error(`Form ${slug}: showing the built-in questions`, error instanceof Error ? error.message : error);
  }
  return questionsOf(builtInForm(slug), slug);
}
