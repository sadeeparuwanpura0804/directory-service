import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

/**
 * Platform Admin authentication.
 *
 * A single shared key in `x-admin-key`, held by whoever operates the platform.
 * Deliberately *not* a device token or a tenant session: these endpoints span
 * every tenant, so no tenant's credential could ever be the right key for them.
 *
 * One shared secret is a real limitation — it cannot be attributed to a person,
 * and rotating it signs every operator out at once. That is an accepted trade
 * for a tool used by a handful of people; the upgrade path is per-operator
 * accounts, and only this class would change.
 *
 * Set `ADMIN_API_KEY` to something long and random in any deployed environment.
 */
@Injectable()
export class AdminKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.ADMIN_API_KEY ?? '';
    const provided = String(context.switchToHttp().getRequest().headers['x-admin-key'] ?? '');

    // An unset key must never mean "let everyone in".
    if (!expected || !safeEqual(provided, expected)) {
      throw new UnauthorizedException('Invalid admin key');
    }
    return true;
  }
}

/**
 * Constant-time comparison that does not leak the expected length.
 *
 * `timingSafeEqual` throws on mismatched lengths, so a plain length check in
 * front of it would answer "wrong length" measurably faster than "wrong key" —
 * enough to recover how long the key is, which is a useful head start on
 * guessing it.
 */
function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);

  if (left.length !== right.length) {
    // Burn an equal-length comparison so a length miss costs the same as a
    // content miss.
    timingSafeEqual(right, right);
    return false;
  }
  return timingSafeEqual(left, right);
}
