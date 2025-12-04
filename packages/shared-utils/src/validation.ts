export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,30}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}

export function isValidTweetContent(content: string): boolean {
  return content.length > 0 && content.length <= 280;
}

export function sanitizeUsername(username: string): string {
  return username.toLowerCase().trim();
}

export function extractHashtags(content: string): string[] {
  const matches = content.match(/#\w+/g);
  return matches ? matches.map((tag) => tag.slice(1).toLowerCase()) : [];
}

export function extractMentions(content: string): string[] {
  const matches = content.match(/@\w+/g);
  return matches
    ? matches.map((mention) => mention.slice(1).toLowerCase())
    : [];
}
