import { createElement, type ReactNode } from "react";
import type { DocNode } from "@/lib/blog/types";
import "./prose.css";

const TAGS: Record<string, string> = {
  paragraph: "p",
  bulletList: "ul",
  orderedList: "ol",
  listItem: "li",
  blockquote: "blockquote",
  tableRow: "tr",
  tableHeader: "th",
  tableCell: "td",
};
const MARKS: Record<string, string> = { bold: "strong", italic: "em", underline: "u", strike: "s", code: "code" };

function list(value: unknown): Record<string, string>[] {
  return Array.isArray(value) ? (value as Record<string, string>[]) : [];
}

function view(node: DocNode, key: number): ReactNode {
  const children = node.content?.map(view);
  switch (node.type) {
    case "text":
      return (node.marks ?? []).reduce<ReactNode>(
        (inner, mark, index) => (MARKS[mark.type] ? createElement(MARKS[mark.type], { key: `${key}-${index}` }, inner) : inner),
        node.text,
      );
    case "hardBreak":
      return <br key={key} />;
    case "horizontalRule":
      return <hr key={key} />;
    case "heading":
      // The page has its own headings, so these sit one level lower.
      return node.attrs?.level === 3 ? (
        <h4 key={key} className="font-semibold">
          {children}
        </h4>
      ) : (
        <h3 key={key}>{children}</h3>
      );
    case "callout":
      return (
        <div key={key} className={`callout callout-${String(node.attrs?.kind)}`}>
          {children}
        </div>
      );
    case "table":
      return (
        <div key={key} className="table-scroll" role="region" aria-label="Table" tabIndex={0}>
          <table>
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    case "image":
      return <p key={key}>[Picture: {String(node.attrs?.alt || "no description")}]</p>;
    case "gallery":
      return <p key={key}>[Gallery: {list(node.attrs?.images).map((image) => image.alt || "no description").join("; ")}]</p>;
    case "faq":
      return (
        <dl key={key}>
          {list(node.attrs?.items).map((item, index) => (
            <div key={index}>
              <dt className="font-semibold">{item.question}</dt>
              <dd>{item.answer}</dd>
            </div>
          ))}
        </dl>
      );
    default:
      return TAGS[node.type] ? createElement(TAGS[node.type], { key }, children) : null;
  }
}

/** An old version as plain, readable text. The public page uses the HTML the API makes. */
export function DocView({ doc }: { doc: DocNode | null }) {
  return <div className="post-prose">{doc?.content?.length ? doc.content.map(view) : <p>No text yet.</p>}</div>;
}
