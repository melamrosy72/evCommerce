import { Router } from "express";
import { db } from "../db/client";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { signJwt } from "../utils/jwt";

export const authRouter = Router();

authRouter.post("/signup", async (req, res) => {
  const { email, user_name, password } = req.body as { email: string; user_name: string; password: string };
  if (!email || !password)
    return res.status(400).json({ message: "Email and password required" });
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing.length > 0)
    return res.status(409).json({ message: "Email already in use" });
  const passwordHash = await bcrypt.hash(password, 10);
  const inserted = await db
    .insert(users)
    .values({ email, user_name, passwordHash })
    .returning();
  const user = inserted[0];
  const token = signJwt({
    id: user.id,
    email: user.email,
    role: user.role as any,
  });
  return res.status(201).json({ token });
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = req.body as { email: string; password: string };
  if (!email || !password)
    return res.status(400).json({ message: "Email and password required" });
  const found = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (found.length === 0)
    return res.status(401).json({ message: "Invalid credentials" });
  const user = found[0];
  const validUser = await bcrypt.compare(password, user.passwordHash);
  if (!validUser)
    return res.status(401).json({ message: "Invalid credentials" });
  const token = signJwt({
    id: user.id,
    email: user.email,
    role: user.role as any,
  });
  return res.json({ token });
});
