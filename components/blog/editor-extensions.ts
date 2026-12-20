import { mergeAttributes, Node } from "@tiptap/core";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { ReactNodeViewRenderer } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Document } from "@tiptap/extension-document";
import { Heading } from "@tiptap/extension-heading";
import { Link } from "@tiptap/extension-link";
import { Placeholder } from "@tiptap/extensions";
import { FaqView, GalleryView, ImageView } from "@/components/blog/editor-blocks";
import { isAllowedLink } from "@/lib/blog/links";

/**
 * Exactly the blocks and formatting the API accepts (ContentRenderer.java). Anything else, for example from a
 * pasted page, is dropped here so saving never fails because of it.
 */

/** Pictures, galleries and questions stand on their own, never inside a list, table or quote. */
const PostDocument = Document.extend({ content: "(block | standalone)+" });

/** The id is the heading's address in the contents list. The API makes it once and it then stays. */
const PostHeading = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      id: { default: null, parseHTML: () => null, renderHTML: () => ({}), keepOnSplit: false },
    };
  },
}).configure({ levels: [2, 3] });

const PostLink = Link.extend({
  addAttributes() {
    return {
      href: { default: null },
      nofollow: {
        default: false,
        parseHTML: (element) => (element.getAttribute("rel") ?? "").includes("nofollow"),
        renderHTML: (attributes) => (attributes.nofollow ? { rel: "nofollow" } : {}),
      },
    };
  },
}).configure({
  autolink: false,
  openOnClick: false,
  linkOnPaste: true,
  defaultProtocol: "https",
  HTMLAttributes: { target: null, rel: null },
  isAllowedUri: (url) => isAllowedLink(url),
});

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      kind: {
        default: "info",
        parseHTML: (element) => element.getAttribute("data-kind") ?? "info",
        renderHTML: (attributes) => ({
          "data-kind": attributes.kind as string,
          class: `callout callout-${attributes.kind as string}`,
        }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "aside[data-kind]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { role: "note" }), 0];
  },
});

function jsonAttribute(name: string, fallback: unknown) {
  return {
    default: fallback,
    parseHTML: (element: HTMLElement) => {
      try {
        return JSON.parse(element.getAttribute(`data-${name}`) ?? "") as unknown;
      } catch {
        return fallback;
      }
    },
    renderHTML: (attributes: Record<string, unknown>) => ({ [`data-${name}`]: JSON.stringify(attributes[name]) }),
  };
}

const PostImage = Node.create({
  name: "image",
  group: "standalone",
  atom: true,
  addAttributes() {
    return { mediaId: jsonAttribute("mediaId", ""), alt: jsonAttribute("alt", ""), caption: jsonAttribute("caption", "") };
  },
  parseHTML() {
    return [{ tag: "div[data-post-image]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-post-image": "" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
});

const PostGallery = Node.create({
  name: "gallery",
  group: "standalone",
  atom: true,
  addAttributes() {
    return { images: jsonAttribute("images", []) };
  },
  parseHTML() {
    return [{ tag: "div[data-post-gallery]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-post-gallery": "" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(GalleryView);
  },
});

const PostFaq = Node.create({
  name: "faq",
  group: "standalone",
  atom: true,
  addAttributes() {
    return { items: jsonAttribute("items", [{ question: "", answer: "" }]) };
  },
  parseHTML() {
    return [{ tag: "div[data-post-faq]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-post-faq": "" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(FaqView);
  },
});

export const postExtensions = [
  StarterKit.configure({ document: false, heading: false, link: false, codeBlock: false, trailingNode: false }),
  PostDocument,
  PostHeading,
  PostLink,
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader,
  TableCell,
  Callout,
  PostImage,
  PostGallery,
  PostFaq,
  Placeholder.configure({ placeholder: "Write the post…" }),
];
