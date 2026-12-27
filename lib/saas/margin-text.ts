import type { PayAdjustment, UnpaidClubWork } from "@/lib/api/types";
import { formatMinor } from "@/lib/saas/money";
import { dayText } from "@/lib/saas/payment-text";

/** Why Trivium pays for a correction itself, or null when the club's bill covers it. */
export function clubWarning(row: Pick<PayAdjustment, "clubCheck" | "currency" | "status">): string | null {
  const check = row.clubCheck;
  if (!check) return null;
  const pay = formatMinor(check.payAfterMinor, row.currency);
  if (check.kind === "NOT_BILLED") {
    return `No club is billed for this ${pay}, so Trivium pays it.`;
  }
  const club = formatMinor(check.clubPaysMinor, row.currency);
  const gap = formatMinor(check.payAfterMinor - check.clubPaysMinor, row.currency);
  return row.status === "APPROVED"
    ? `Coach pay for this entry is ${pay}, but the club pays ${club}. Trivium pays the ${gap} difference.`
    : `This takes coach pay for this entry to ${pay}, but the club pays ${club}. Trivium would pay the ${gap} difference.`;
}

/** "Invoice INV-1042, overdue since Dec 1, 2026" */
export function unpaidItemText(item: UnpaidClubWork["clubs"][number]["items"][number]): string {
  if (item.state === "NOT_BILLED") return "Amounts no club is billed for";
  if (item.state === "NOT_INVOICED") return "Hours not invoiced yet";
  const invoice = item.invoiceNumber ? `Invoice ${item.invoiceNumber}` : "Invoice without a number";
  if (item.state === "OVERDUE") return item.dueOn ? `${invoice}, overdue since ${dayText(item.dueOn)}` : `${invoice}, overdue`;
  return item.dueOn ? `${invoice}, not paid, due ${dayText(item.dueOn)}` : `${invoice}, not paid`;
}
