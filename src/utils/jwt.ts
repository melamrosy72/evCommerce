import jwt from "jsonwebtoken";

export type UserRole = "user" | "admin";

export interface JwtPayloadCustom {
  id: number;
  email: string;
  role: UserRole;
}

const JWT_SECRET: string = process.env.JWT_SECRET || "anySecret";
const JWT_EXPIRES_IN: string = process.env.JWT_EXPIRES_IN || "1d";

export function signJwt(payload: JwtPayloadCustom): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  } as jwt.SignOptions);
}

export function verifyJwt(token: string): JwtPayloadCustom {
  return jwt.verify(token, JWT_SECRET) as JwtPayloadCustom;
}
