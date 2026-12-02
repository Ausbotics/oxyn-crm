/** Better Auth's answers, in plain words. Used by the sign-in, sign-up and invite screens (browser side). */
export type AuthProblem = { code?: string; message?: string; status?: number } | null | undefined;

const WORDS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match. Check them and try again.",
  USER_ALREADY_EXISTS: "There's already an account with this email. Sign in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "There's already an account with this email. Sign in instead.",
  PASSWORD_TOO_SHORT: "Your password needs at least 8 characters.",
  PASSWORD_TOO_LONG: "That password is too long. Use 128 characters or fewer.",
  PASSWORD_TOO_WEAK: "That password is too easy to guess. Use something longer, or a few words that only you would put together.",
  INVALID_EMAIL: "That email address doesn't look right. It should look like riya@acme.com.",
  BANNED_USER: "This account has been blocked. If you think that's a mistake, contact the people who run OxynCRM.",
  INVITATION_NOT_FOUND: "This invite link doesn't work any more. Ask your admin for a new one.",
  YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "This invite was sent to a different email address.",
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: "You're already in this organization.",
  ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: "This organization is full. Ask its admin to make room.",
};

export function authErrorText(e: AuthProblem): string {
  if (!e) return "Something went wrong just now. Please try again.";
  if (e.code && WORDS[e.code]) return WORDS[e.code];
  if (e.status === 429) return "Too many tries in a row. Wait a few minutes, then try again.";
  if (e.message && /paused/i.test(e.message)) return e.message;
  if (e.status === 0 || e.status === undefined) return "We couldn't reach OxynCRM. Check your internet connection and try again.";
  return e.message ? `${e.message.replace(/\.?$/, ".")}` : "Something went wrong just now. Please try again.";
}
