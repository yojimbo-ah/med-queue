import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { UserRole } from "@med-queue/common";
import { config } from "../config";

const ISSUER = "med-queue";
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

interface AccessClaims {
  sub: string;
  role: UserRole;
  iss: string;
  exp: number;
}

interface RefreshClaims {
  sub: string;
  jti: string;
  iss: string;
  exp: number;
}

function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function sign(payload: object, secret: string): string {
  const header = encode({ alg: "HS256", typ: "JWT" });
  const body = encode(payload);
  const signature = createHmac("sha256", secret)
    .update(`${header}.${body}`)
    .digest("base64url");

  return `${header}.${body}.${signature}`;
}

function verify(token: string, secret: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const [headerPart, payloadPart, signaturePart] = parts;
  const expectedSignature = createHmac("sha256", secret)
    .update(`${headerPart}.${payloadPart}`)
    .digest();
  let actualSignature: Buffer;
  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;

  try {
    actualSignature = Buffer.from(signaturePart, "base64url");
    header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (
    typeof header !== "object" ||
    header === null ||
    typeof payload !== "object" ||
    payload === null ||
    header.alg !== "HS256" ||
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature) ||
    payload.iss !== ISSUER ||
    typeof payload.exp !== "number" ||
    payload.exp <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }

  return payload;
}

export function createAccessToken(userId: string, role: UserRole): string {
  const now = Math.floor(Date.now() / 1000);
  const claims: AccessClaims = {
    sub: userId,
    role,
    iss: ISSUER,
    exp: now + ACCESS_TOKEN_TTL_SECONDS
  };

  return sign(claims, config.accessJwtKey);
}

export function createRefreshToken(userId: string, tokenId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const claims: RefreshClaims = {
    sub: userId,
    jti: tokenId,
    iss: ISSUER,
    exp: now + REFRESH_TOKEN_TTL_SECONDS
  };

  return sign(claims, config.refreshJwtKey);
}

export function verifyRefreshToken(token: string): RefreshClaims | null {
  const claims = verify(token, config.refreshJwtKey);
  if (
    !claims ||
    typeof claims.sub !== "string" ||
    typeof claims.jti !== "string" ||
    typeof claims.exp !== "number" ||
    !/^[0-9a-f-]{36}$/i.test(claims.jti)
  ) {
    return null;
  }

  return {
    sub: claims.sub,
    jti: claims.jti,
    iss: ISSUER,
    exp: claims.exp
  };
}

export function verifyAccessToken(token: string): AccessClaims | null {
  const claims = verify(token, config.accessJwtKey);
  if (
    !claims ||
    typeof claims.sub !== "string" ||
    typeof claims.role !== "string" ||
    !Object.values(UserRole).some((role) => role === claims.role) ||
    typeof claims.exp !== "number"
  ) {
    return null;
  }

  return {
    sub: claims.sub,
    role: claims.role as UserRole,
    iss: ISSUER,
    exp: claims.exp
  };
}

export function newRefreshTokenId(): string {
  return randomUUID();
}
