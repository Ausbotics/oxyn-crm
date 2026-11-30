import bcrypt from "bcryptjs";

/** Password hashing for email + password sign-in. bcrypt, so accounts from the old sign-in keep working. */
export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const verifyPassword = ({ hash, password }: { hash: string; password: string }) => bcrypt.compare(password, hash);
