import bcrypt from "bcrypt";

const SALT_ROUNDS = 12;

export class Password {
  static async toHash(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  static async toCompare(
    hashedPassword: string,
    suppliedPassword: string
  ): Promise<boolean> {
    return bcrypt.compare(suppliedPassword, hashedPassword);
  }
}
