export type AuthProblem =
  | { code?: string; message?: string; status?: number }
  | null
  | undefined;

const WORDS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD:
    "That email and password don't match. Check them and try again.",
  USER_ALREADY_EXISTS:
    "There's already an account with this email. Sign in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "There's already an account with this email. Sign in instead.",
  PASSWORD_TOO_SHORT: "Your password needs at least 8 characters.",
  PASSWORD_TOO_LONG: "That password is too long. Use 128 characters or fewer.",
  PASSWORD_TOO_WEAK:
    "That password is too easy to guess. Use something longer, or a few words that only you would put together.",
  INVALID_EMAIL:
    "That email address doesn't look right. It should look like riya@acme.com.",
  BANNED_USER:
    "This account has been blocked. If you think that's a mistake, contact the people who run OxynCRM.",
  INVITATION_NOT_FOUND:
    "This invite link doesn't work any more. Ask your admin for a new one.",
  YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
    "This invite was sent to a different email address.",
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
    "You're already in this organization.",
  ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
    "This organization is full. Ask its admin to make room.",
};

export function authErrorText(e: AuthProblem): string {
  if (!e) return "Something went wrong just now. Please try again.";
  if (e.code && WORDS[e.code]) return WORDS[e.code];
  if (e.status === 429)
    return "Too many tries in a row. Wait a few minutes, then try again.";
  if (e.message && /paused/i.test(e.message)) return e.message;
  if (e.status === 0 || e.status === undefined)
    return "We couldn't reach OxynCRM. Check your internet connection and try again.";
  return e.message
    ? `${e.message.replace(/\.?$/, ".")}`
    : "Something went wrong just now. Please try again.";
}

/**
 * Words for the ?error= code a provider sign-in (Google) comes back with. Only known codes get their own words;
 * anything else, including text someone put in the link, gets the general message. error_description from the
 * link is never shown, since anyone can write one into a URL.
 */
const PROVIDER_WORDS: Record<string, string> = {
  access_denied: "Google sign-in was cancelled. Try again whenever you're ready.",
  signup_disabled:
    "There's no OxynCRM account for that Google address yet. Start your organization to make one, or sign in with your password.",
  unable_to_get_user_info:
    "We couldn't confirm that Google account. Use a Google account with a confirmed email address, or try again.",
  email_not_found: "Google didn't share an email address for that account. Try a different Google account.",
  EMAIL_NOT_VERIFIED: "Google hasn't confirmed that account's email address. Try a different Google account.",
  account_not_linked:
    "That Google account can't be connected to the OxynCRM account with the same email. Sign in with your password instead.",
  unable_to_link_account:
    "That Google account can't be connected to the OxynCRM account with the same email. Sign in with your password instead.",
  account_already_linked_to_different_user: "That Google account is already connected to a different OxynCRM account.",
  TERMS_NOT_ACCEPTED: "Agree to the Terms of Service and Privacy Policy to create an account.",
  ACCOUNT_SWITCHED_OFF: "Your account is switched off. Ask your organization's owner to turn it back on.",
  BANNED_USER: WORDS.BANNED_USER,
  please_restart_the_process: "That sign-in took too long or was already used. Please start again.",
  state_mismatch: "That sign-in took too long or was already used. Please start again.",
  state_not_found: "That sign-in took too long or was already used. Please start again.",
  invalid_code: "That sign-in took too long or was already used. Please start again.",
  no_code: "That sign-in took too long or was already used. Please start again.",
};

/** The error code is checked for shape first, so a crafted link can't do more than pick the fallback. */
export function providerErrorText(code: unknown): string | null {
  if (typeof code !== "string" || !code) return null;
  if (code.length > 64 || !/^[A-Za-z0-9_]+$/.test(code)) return "Signing in with Google didn't work. Please try again.";
  return PROVIDER_WORDS[code] ?? "Signing in with Google didn't work. Please try again.";
}
