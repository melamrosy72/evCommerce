import { Router } from "express";
import { db } from "../db/client";
import { products } from "../db/schema";
import { eq } from "drizzle-orm";

export const productsRouter = Router();

productsRouter.get("/", async (_req, res) => {
	const items = await db.select().from(products).where(eq(products.isDeleted, false));
	return res.json(items);
});
