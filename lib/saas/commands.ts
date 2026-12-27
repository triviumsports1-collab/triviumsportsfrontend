import type { DetailPage, MenuGroup } from "@/lib/auth/access";

/** One line of the page search: a page this person may open. */
export type Command = { href: string; label: string; group: string | null; fullLoad?: boolean };

const SECURITY: Command = { href: "/dashboard/security", label: "Security", group: "Your account" };

/** What the page search offers. It adds nothing of its own: `menu` and `details` hold only pages the person may open. */
export function commandsOf(menu: MenuGroup[], details: DetailPage[], security: boolean): Command[] {
  const pages = menu.flatMap(({ label: group, items }) => items.map((item) => ({ ...item, group })));
  const quick = details
    .filter((page) => page.quick && pages.some((item) => item.href === page.parent))
    .map((page) => ({ href: page.route, label: page.label, group: "Create" }));
  return [...pages, ...quick, ...(security ? [SECURITY] : [])];
}

/** 0: the name starts with the text. 1: a later word of the name does. 2: found elsewhere. */
function rank(command: Command, text: string): number {
  const label = command.label.toLowerCase();
  if (label.startsWith(text)) return 0;
  return label.includes(` ${text}`) ? 1 : 2;
}

/** Commands with every typed word in their name, or starting a word of their heading. The best names come first, else in menu order. */
export function findCommands(commands: Command[], typed: string): Command[] {
  const text = typed.trim().toLowerCase().replace(/\s+/g, " ");
  if (!text) return commands;
  const words = text.split(" ");
  return commands
    .filter((command) => {
      const label = command.label.toLowerCase();
      const heading = ` ${command.group ?? ""}`.toLowerCase();
      return words.every((word) => label.includes(word) || heading.includes(` ${word}`));
    })
    .sort((a, b) => rank(a, text) - rank(b, text));
}
