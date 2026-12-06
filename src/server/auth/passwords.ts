import bcrypt from "bcryptjs";

export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const verifyPassword = ({
  hash,
  password,
}: {
  hash: string;
  password: string;
}) => bcrypt.compare(password, hash);

export const WEAK_PASSWORD_MESSAGE =
  "That password is too easy to guess. Use something longer, or a few words that only you would put together.";

const COMMON = new Set(
  (
    "password password1 password12 password123 password1234 passw0rd p@ssw0rd p@ssword password@123 pass@123 admin123 admin@123 " +
    "administrator changeme changeme123 welcome1 welcome123 welcome@123 letmein1 letmein123 qwertyui qwertyuiop qwerty12 qwerty123 " +
    "1q2w3e4r 1q2w3e4r5t 1qaz2wsx zaq12wsx asdfghjk asdf1234 zxcvbnm1 abcd1234 abc12345 abcdefgh a1234567 aa123456 " +
    "12345678 123456789 1234567890 12345678910 123123123 12341234 87654321 987654321 11111111 00000000 " +
    "iloveyou sunshine football baseball superman princess trustno1 whatever internet computer master123 test1234 testing123 " +
    "default123 india123 india@123 oxyn1234 oxyn123 oxyn@123"
  ).split(" "),
);

export function isWeakPassword(password: string, email?: string): boolean {
  const p = password.trim().toLowerCase();
  if (COMMON.has(p) || /^(.)\1+$/.test(p)) return true;
  const mail = email?.trim().toLowerCase();
  return Boolean(mail && (p === mail || p === mail.split("@")[0]));
}
