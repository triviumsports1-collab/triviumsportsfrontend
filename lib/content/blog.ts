/** Fixed wording of the public blog and gallery. Waits for the owner's approval before launch. */
export const blogCopy = {
  title: "Trivium Sports blog",
  lede: "Articles for tennis coaches, players and U.S. clubs.",
  seoTitle: "Tennis Blog for Coaches, Players and U.S. Clubs",
  description:
    "Articles from Trivium Sports for tennis coaches, players and U.S. clubs: coaching on court, club life and tennis in the United States.",
  empty: "The first articles are on their way.",
} as const;

export const galleryCopy = {
  title: "Gallery",
  lede: "Tennis moments from Trivium Sports.",
  seoTitle: "Tennis Photo Gallery",
  description: "Photos from Trivium Sports: tennis coaches, players and courts in the United States.",
  empty: "The first pictures are on their way.",
} as const;

/** Reader comments, emails and the stop-emails page. Waits for the owner's approval, and comments stay off until the Privacy page covers them. */
export const commentCopy = {
  heading: "Comments",
  none: "No comments yet.",
  formHeading: "Leave a comment",
  rules:
    "Our team reads every comment before it appears. Plain text only, with up to two links. Please keep it about tennis and be kind.",
  nameLabel: "Name",
  nameHint: "Shown with your comment.",
  bodyLabel: "Comment",
  notifyLabel: "Email me when my comment appears or someone replies",
  emailLabel: "Email",
  emailHint: "Never shown. Used only for these emails, and each one has a link to stop them.",
  ageLabel: "I am 18 or older",
  privacyBefore: "How we handle your name and email is in our",
  privacyLink: "Privacy Policy",
  submit: "Post comment",
  sending: "Sending…",
  sent: "Thank you. Your comment is awaiting moderation and will appear once our team approves it.",
  another: "Write another comment",
  team: "Trivium Sports",
  teamBadge: "Team",
  reply: "Reply",
  replyingTo: "Replying to",
  cancelReply: "Cancel reply",
  stopTitle: "Stop comment emails",
  stopLede: "Stop all emails about your comments on the Trivium Sports blog. We will also forget the email address you gave with them.",
  stopButton: "Stop emails",
  stopDone: "Done. You will get no more emails about your comments.",
  stopMissing: "This page needs the link from one of our emails. Open the link again from the email.",
} as const;
