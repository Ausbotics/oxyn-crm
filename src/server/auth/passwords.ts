import bcrypt from "bcryptjs";

/**
 * Password hashing for email + password sign-in. bcrypt, so accounts from the old sign-in keep working.
 * Cost 10. Raise it together with a re-hash when someone signs in: Better Auth hashes a made-up password at THIS
 * cost for an email that has no account, so while older accounts still verify at cost 10 the two answers would
 * take different times and tell a visitor which emails exist.
 */
export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const verifyPassword = ({ hash, password }: { hash: string; password: string }) => bcrypt.compare(password, hash);

/** What people see when a new password is too easy to guess (also the text for the PASSWORD_TOO_WEAK answer). */
export const WEAK_PASSWORD_MESSAGE = "That password is too easy to guess. Use something longer, or a few words that only you would put together.";

// Not a full breach list: just the passwords that every guessing attack tries first (8 or more characters,
// since shorter ones are refused for length already).
const COMMON = new Set(
  (
    "password password1 password12 password123 password1234 passw0rd p@ssw0rd p@ssword password@123 pass@123 admin123 admin@123 " +
    "administrator changeme changeme123 welcome1 welcome123 welcome@123 letmein1 letmein123 qwertyui qwertyuiop qwerty12 qwerty123 " +
    "1q2w3e4r 1q2w3e4r5t 1qaz2wsx zaq12wsx asdfghjk asdf1234 zxcvbnm1 abcd1234 abc12345 abcdefgh a1234567 aa123456 " +
    "12345678 123456789 1234567890 12345678910 123123123 12341234 87654321 987654321 11111111 00000000 " +
    "iloveyou sunshine football baseball superman princess trustno1 whatever internet computer master123 test1234 testing123 " +
    "default123 india123 india@123 oxyn1234 openrate"
  ).split(" "),
);

/**
 * True when a NEW password is one of the most guessed ones, one repeated character, or the person's own
 * email address (or the part before the @). Length is checked separately by Better Auth.
 */
export function isWeakPassword(password: string, email?: string): boolean {
  const p = password.trim().toLowerCase();
  if (COMMON.has(p) || /^(.)\1+$/.test(p)) return true;
  const mail = email?.trim().toLowerCase();
  return Boolean(mail && (p === mail || p === mail.split("@")[0]));
}
