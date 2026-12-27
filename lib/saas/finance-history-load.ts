import "server-only";
import { loadJson } from "@/lib/api/server";
import type { FinanceHistoryEntry, FinanceRecordKind } from "@/lib/api/types";
import type { HistoryByRecord } from "@/lib/saas/finance-history";

/** The API takes this many records at once. */
const AT_ONCE = 50;

/**
 * Who did what to these records. `failed` when part of it did not load: the records themselves are still complete, so
 * a page shows them and says that the names are missing.
 */
export async function loadFinanceHistory(
  kind: FinanceRecordKind,
  ids: readonly string[],
): Promise<{ of: HistoryByRecord; failed: boolean }> {
  const wanted = [...new Set(ids)];
  const groups = Array.from({ length: Math.ceil(wanted.length / AT_ONCE) }, (_, index) =>
    wanted.slice(index * AT_ONCE, (index + 1) * AT_ONCE),
  );
  const loaded = await Promise.all(
    groups.map((group) =>
      loadJson<FinanceHistoryEntry[]>(
        `/api/v1/finance/history?${new URLSearchParams([["kind", kind], ...group.map((id) => ["id", id])])}`,
      ),
    ),
  );
  const of: HistoryByRecord = {};
  for (const part of loaded) {
    if (!part.ok) continue;
    for (const entry of part.data) (of[entry.recordId] ??= []).push(entry);
  }
  return { of, failed: loaded.some((part) => !part.ok) };
}
