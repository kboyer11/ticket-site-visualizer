import { decodeJwt, jwtVerify, SignJWT } from "jose";
import type { User } from "./sessions.js";
import { record, shorten, timed } from "./trace.js";

// A JWT carries the user inside it, signed. No server has to remember it.
export const TOKEN_SECONDS = 60 * 60;

const ALGORITHM = "HS256";
const text = process.env.JWT_SECRET ?? "";
if (text.length < 32) throw new Error("JWT_SECRET needs at least 32 characters");
const secret = new TextEncoder().encode(text);

export async function createToken(user: User, seconds = TOKEN_SECONDS): Promise<string> {
  const [token, ms] = await timed(() =>
    new SignJWT({ id: user.id, username: user.username })
      .setProtectedHeader({ alg: ALGORITHM })
      .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
      .sign(secret),
  );
  record({ type: "token.signed", ok: true, ms, username: user.username, code: show(token) });
  return token;
}

export async function readToken(token: string): Promise<User | null> {
  const [payload, ms] = await timed(() =>
    // Naming the algorithm stops a forged token from choosing a weaker one.
    jwtVerify<User>(token, secret, { algorithms: [ALGORITHM], requiredClaims: ["exp"] }).then(
      (result) => result.payload,
      () => null,
    ),
  );
  record({ type: "token.checked", ok: payload !== null, ms, username: payload?.username, code: show(token) });
  return payload && { id: payload.id, username: payload.username };
}

// The payload is readable by anyone. The signature is shortened, so a trace can't be used to log in.
function show(token: string): string {
  try {
    const signature = token.split(".")[2] ?? "";
    return `header     {"alg":"${ALGORITHM}"}\npayload    ${JSON.stringify(decodeJwt(token))}\nsignature  ${shorten(signature, 6)}`;
  } catch {
    return "Not a readable token";
  }
}
