import { users } from '../../generated/prisma';

export type SafeUser = Omit<users, 'password'>;

export function toSafeUser(user: users): SafeUser {
  const { password: _, ...safe } = user;
  return safe;
}
