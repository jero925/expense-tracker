import type { ExecutionContext } from '@nestjs/common';
import { seconds, type ThrottlerOptions } from '@nestjs/throttler';
import { emailSchema, loginSchema } from '../credentials/credentials';

const windowMs = seconds(60);

export const loginThrottle: ThrottlerOptions[] = [
  // Keep the IP check first to limit account buckets created by one address.
  // The default tracker uses request.ip; Express proxy trust is not enabled.
  { name: 'ip', limit: 10, ttl: windowMs },
  {
    name: 'account',
    limit: 5,
    ttl: windowMs,
    skipIf: (context: ExecutionContext) => !loginSchema.safeParse(context.switchToHttp().getRequest().body).success,
    getTracker: (request) => emailSchema.parse(request.body.email),
  },
];
