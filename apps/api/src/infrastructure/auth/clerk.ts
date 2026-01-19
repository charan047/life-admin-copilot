/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createClerkClient, verifyToken } from '@clerk/backend';
import type { Request } from 'express';

type ClerkEmailAddress = { id: string; emailAddress: string };
type ClerkUser = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string | null;
  primaryEmailAddressId: string | null;
  emailAddresses: ClerkEmailAddress[];
};

export type ClerkAuth = {
  clerkUserId: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  imageUrl?: string | null;
};

export type AuthedRequest = Request & { clerkAuth?: ClerkAuth };

function getBearerToken(req: Request): string | null {
  const header = req.header('authorization') || req.header('Authorization');
  if (!header) return null;

  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;

  return token.trim();
}

function isClerkUser(v: unknown): v is ClerkUser {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;

  return (
    typeof o.id === 'string' &&
    'firstName' in o &&
    'lastName' in o &&
    'imageUrl' in o &&
    'primaryEmailAddressId' in o &&
    Array.isArray((o as any).emailAddresses)
  );
}

function pickPrimaryEmail(user: ClerkUser): string | null {
  const primaryId = user.primaryEmailAddressId;
  if (!primaryId) return null;

  const primary = user.emailAddresses.find((e) => e.id === primaryId);
  return primary?.emailAddress ?? null;
}

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY ?? '',
});

async function buildClerkAuth(req: Request): Promise<ClerkAuth> {
  const token = getBearerToken(req);
  if (!token) throw new UnauthorizedException('Missing Authorization token');

  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) throw new UnauthorizedException('CLERK_SECRET_KEY not set');

  // verifyToken() is the stable low-level primitive for backend verification
  const payload = await verifyToken(token, { secretKey });

  // `sub` contains the user id for Clerk session JWTs
  const clerkUserId =
    typeof payload?.sub === 'string' ? payload.sub : undefined;

  if (!clerkUserId) throw new UnauthorizedException('Invalid token subject');

  // Enrich with email/profile (needed to create/find user in your DB)
  const rawUser = await clerkClient.users.getUser(clerkUserId);
  if (!isClerkUser(rawUser)) {
    throw new UnauthorizedException('Unexpected Clerk user payload');
  }

  const email = pickPrimaryEmail(rawUser);
  if (!email) throw new UnauthorizedException('No verified primary email');

  return {
    clerkUserId,
    email,
    firstName: rawUser.firstName,
    lastName: rawUser.lastName,
    imageUrl: rawUser.imageUrl,
  };
}

@Injectable()
export class ClerkAuthGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    req.clerkAuth = await buildClerkAuth(req);
    return true;
  }
}

// Optional helper if you want to call it manually somewhere
export async function getClerkAuth(req: Request): Promise<ClerkAuth> {
  return buildClerkAuth(req);
}
