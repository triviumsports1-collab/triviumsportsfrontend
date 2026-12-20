/** Blog API shapes. Keep in step with triviumsportsbackend blog/dto, media/dto and gallery/dto. */

export type PostStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED" | "ARCHIVED";

/** The editor's JSON (TipTap). The API refuses block types it does not know. */
export type DocNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
};

export type SeoInput = {
  seoTitle: string | null;
  metaDescription: string | null;
  focusKeyword: string | null;
  secondaryKeywords: string[] | null;
  canonicalUrl: string | null;
  robotsIndex: boolean | null;
  robotsFollow: boolean | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogMediaId: string | null;
  ogImageAlt: string | null;
  twitterCard: "summary_large_image" | "summary" | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  breadcrumbTitle: string | null;
  schemaType: "BlogPosting" | "Article" | "NewsArticle" | null;
};

export type PostInput = {
  title: string | null;
  slug: string | null;
  excerpt: string | null;
  content: DocNode | null;
  featuredMediaId: string | null;
  featuredAlt: string | null;
  authorId: string | null;
  primaryCategoryId: string | null;
  tagIds: string[] | null;
  seo: SeoInput | null;
};

export type Issue = { field: string; message: string; path: string | null };
export type DenylistHit = { field: string; rule: string; phrase: string };
export type CheckResult = { missing: Issue[]; warnings: Issue[]; denylistHits: DenylistHit[] };

export type MediaItem = {
  id: string;
  path: string;
  contentType: string;
  byteSize: number;
  width: number;
  height: number;
  originalName: string | null;
  alt: string | null;
  caption: string | null;
  createdAt: string;
  duplicateOfId: string | null;
};

export type UploadTicket = { mediaId: string; uploadUrl: string; contentType: string; expiresAt: string };

export type PostActionKey =
  | "save"
  | "requestReview"
  | "publish"
  | "schedule"
  | "unpublish"
  | "archive"
  | "delete"
  | "restore";

export type Autosave = { baseVersion: number; savedAt: string; post: PostInput | null };

export type Post = {
  id: string;
  status: PostStatus;
  version: number;
  path: string;
  post: PostInput;
  check: CheckResult;
  suggestedLinks: { title: string; path: string }[];
  media: MediaItem[];
  wordCount: number;
  readingMinutes: number;
  reviewRequestedAt: string | null;
  scheduledAt: string | null;
  scheduledLocal: string | null;
  timeZone: string;
  scheduleError: string | null;
  publishedAt: string | null;
  modifiedAt: string | null;
  archivedAt: string | null;
  deletedAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
  actions: PostActionKey[];
  autosave: Autosave | null;
};

export type PostSummary = {
  id: string;
  title: string;
  path: string;
  status: PostStatus;
  authorName: string | null;
  categoryName: string | null;
  createdBy: string | null;
  mine: boolean;
  reviewRequestedAt: string | null;
  scheduledAt: string | null;
  scheduleError: string | null;
  publishedAt: string | null;
  updatedAt: string;
  deletedAt: string | null;
  version: number;
};

export type TermInput = {
  name: string;
  slug: string | null;
  intro: string | null;
  seoTitle: string | null;
  metaDescription: string | null;
  ogMediaId: string | null;
  robotsIndex: boolean | null;
};

export type Category = {
  id: string;
  version: number;
  parentId: string | null;
  path: string;
  /** The category posts fall back to. It cannot be deleted. */
  system: boolean;
  page: TermInput;
  posts: number;
  livePosts: number;
  children: Category[];
};

export type Tag = { id: string; version: number; path: string; page: TermInput; livePosts: number };

export type Author = {
  id: string;
  version: number;
  path: string;
  userId: string | null;
  roleTitle: string | null;
  credentials: string[];
  sameAs: string[];
  avatar: MediaItem | null;
  active: boolean;
  page: TermInput;
  livePosts: number;
};

export type AuthorInput = {
  userId: string | null;
  roleTitle: string | null;
  credentials: string[];
  sameAs: string[];
  avatarMediaId: string | null;
  active: boolean;
  page: TermInput;
};

export type BlogRole = "EDITOR" | "AUTHOR" | "MODERATOR";

export type BlogStaff = {
  userId: string;
  email: string;
  accountRole: string;
  blogRole: BlogRole | null;
  notifyComments: boolean;
  since: string | null;
};

export type Revision = {
  revisionNo: number;
  status: PostStatus;
  note: string | null;
  savedBy: string | null;
  savedAt: string;
  post: PostInput | null;
};

export type HistoryEntry = { at: string; action: string; actor: string | null };

export type SlugCheck = { slug: string; available: boolean; reason: string | null; suggestion: string | null };

export type GalleryItem = {
  id: string;
  mediaId: string;
  path: string;
  width: number;
  height: number;
  alt: string;
  caption: string | null;
};

export type ImageView = { path: string; width: number; height: number; alt: string; caption: string | null };
export type LinkView = { name: string; path: string };

export type AuthorView = {
  name: string;
  slug: string;
  path: string;
  roleTitle: string | null;
  bio: string | null;
  credentials: string[];
  sameAs: string[];
  avatar: ImageView | null;
};

/** Search and sharing values with every fallback filled in by the API. */
export type SeoView = {
  title: string;
  description: string;
  canonicalUrl: string;
  index: boolean;
  follow: boolean;
  ogTitle: string;
  ogDescription: string;
  ogImage: ImageView | null;
  twitterCard: "summary_large_image" | "summary";
  twitterTitle: string;
  twitterDescription: string;
  breadcrumbTitle: string | null;
  schemaType: "BlogPosting" | "Article" | "NewsArticle";
  keywords: string[];
};

export type PublicPost = {
  slug: string;
  path: string;
  title: string | null;
  excerpt: string | null;
  image: ImageView | null;
  author: AuthorView | null;
  /** Parent first. */
  categories: LinkView[];
  tags: LinkView[];
  publishedAt: string | null;
  modifiedAt: string | null;
  wordCount: number;
  readingMinutes: number;
  toc: { id: string; level: number; text: string }[];
  faq: { question: string; answer: string }[];
  segments: { type: "html" | "image" | "gallery"; html: string | null; images: ImageView[] }[];
  seo: SeoView;
};

export type PostCard = {
  slug: string;
  path: string;
  title: string;
  excerpt: string | null;
  image: ImageView | null;
  author: LinkView | null;
  category: LinkView | null;
  publishedAt: string;
  modifiedAt: string | null;
  readingMinutes: number;
};

/** A category, tag or author page. */
export type Archive = {
  name: string;
  slug: string;
  path: string;
  intro: string | null;
  seoTitle: string;
  metaDescription: string | null;
  ogImage: ImageView | null;
  indexable: boolean;
  posts: number;
  modifiedAt: string | null;
  parent: LinkView | null;
  children: Archive[];
  author: AuthorView | null;
};

/** One address for sitemap.xml. Paths start with "/"; `images` are the post's featured picture. */
export type SitemapEntry = { path: string; modifiedAt: string; images: string[] };

/** One post for /blog/feed.xml. `html` already uses full addresses. */
export type FeedItem = {
  path: string;
  title: string;
  excerpt: string;
  html: string;
  author: string;
  /** Parent first. */
  categories: string[];
  publishedAt: string;
  modifiedAt: string | null;
};

/** Old addresses with the current one, and addresses of pages that are gone for good. */
export type RedirectList = { redirects: Record<string, string>; gone: string[] };

export type Preview = { status: PostStatus; unsavedChanges: boolean; post: PublicPost };

/* Reader comments. Names and text are plain text: never render them as HTML. */

export type PublicComment = {
  id: string;
  name: string;
  /** Written by the Trivium Sports team. */
  staff: boolean;
  body: string;
  createdAt: string;
  /** False at the deepest level a conversation may reach. */
  canReply: boolean;
  replies: PublicComment[];
};

/** `open` is false while comments are switched off; then there is nothing to show. */
export type PublicComments = { open: boolean; total: number; comments: PublicComment[] };

export type CommentStatus = "PENDING" | "APPROVED" | "REJECTED" | "SPAM" | "TRASH";

/** A comment as moderators see it. `emails` says whether the writer asked for emails; the address never leaves the API. */
export type ModeratedComment = {
  id: string;
  version: number;
  status: CommentStatus;
  name: string;
  staff: boolean;
  body: string;
  canReply: boolean;
  emails: boolean;
  denylistHits: DenylistHit[];
  postId: string;
  postTitle: string;
  postPath: string | null;
  parent: { name: string; body: string; status: CommentStatus } | null;
  createdAt: string;
  editedAt: string | null;
  moderatedAt: string | null;
  moderatedBy: string | null;
};

export type CommentQueue = {
  content: ModeratedComment[];
  page: number;
  size: number;
  totalElements: number;
  counts: Partial<Record<CommentStatus, number>>;
};

/** One answer per comment of a bulk action; `problem` is null when it worked. */
export type CommentActionResult = { id: string; problem: string | null };
