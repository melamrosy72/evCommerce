import { Router } from "express";
import { requireAuth, requireRole, AuthRequest } from "../middleware/auth";
import { db } from "../db/client";
import { orderItems, orders, products, users } from "../db/schema";
import { and, count, desc, eq, gte, ilike, lte, sql, sum } from "drizzle-orm";

export const adminRouter = Router();

// Create product
adminRouter.post(
  "/products",
  requireAuth,
  requireRole("admin"),
  async (req: AuthRequest, res) => {
    const { name, description, priceCents, stockQty, currency } =
      req.body || {};
    if (!name || !priceCents)
      return res.status(400).json({ message: "name and priceCents required" });
    const [inserted] = await db
      .insert(products)
      .values({
        name,
        description,
        priceCents: Number(priceCents),
        stockQty: Number(stockQty) || 0,
        currency: currency || "usd",
      })
      .returning();
    return res.status(201).json(inserted);
  }
);

// Update product
adminRouter.patch(
  "/products/:id",
  requireAuth,
  requireRole("admin"),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid id" });
    const updates: Partial<(typeof products)["$inferInsert"]> = {};
    const { name, description, priceCents, stockQty, currency, isDeleted } =
      req.body || {};
    if (name !== undefined) (updates as any).name = name;
    if (description !== undefined) (updates as any).description = description;
    if (priceCents !== undefined)
      (updates as any).priceCents = Number(priceCents);
    if (stockQty !== undefined) (updates as any).stockQty = Number(stockQty);
    if (currency !== undefined) (updates as any).currency = currency;
    if (isDeleted !== undefined) (updates as any).isDeleted = !!isDeleted;
    if (Object.keys(updates).length === 0)
      return res.status(400).json({ message: "No updates provided" });
    const [updated] = await db
      .update(products)
      .set(updates)
      .where(eq(products.id, id))
      .returning();
    if (!updated) return res.status(404).json({ message: "Product not found" });
    return res.json(updated);
  }
);

// Delete product (soft delete)
adminRouter.delete(
  "/products/:id",
  requireAuth,
  requireRole("admin"),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "Invalid id" });
    const [updated] = await db
      .update(products)
      .set({ isDeleted: true })
      .where(eq(products.id, id))
      .returning();
    if (!updated) return res.status(404).json({ message: "Product not found" });
    return res.status(204).send();
  }
);

// Sales report
adminRouter.get(
  "/sales",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    const { from, to, user_name } = req.query as {
      from?: string;
      to?: string;
      user_name?: string;
    };

    const conditions = [eq(orders.status, "paid") as any];
    if (from) conditions.push(gte(orders.createdAt, new Date(from)) as any);
    if (to) conditions.push(lte(orders.createdAt, new Date(to)) as any);

    // Join orders -> users to allow filtering by user_name (email contains)
    const baseWhere = and(...conditions);

    const revenueRow = await db
      .select({
        totalRevenueCents: sum(orders.totalAmountCents).mapWith(Number),
        totalOrders: count(orders.id),
      })
      .from(orders)
      .leftJoin(users, eq(users.id, orders.userId))
      .where(
        user_name ? and(baseWhere, eq(users.user_name, user_name)) : baseWhere
      );

    const topProducts = await db
      .select({
        productId: orderItems.productId,
        quantity: sum(orderItems.quantity).mapWith(Number),
        revenueCents: sum(orderItems.unitPriceCents).mapWith(Number),
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(baseWhere)
      .groupBy(orderItems.productId)
      .orderBy(desc(sum(orderItems.quantity)))
      .limit(5);

    return res.json({
      totalRevenueCents: revenueRow[0]?.totalRevenueCents || 0,
      totalOrders: revenueRow[0]?.totalOrders || 0,
      topProducts,
    });
  }
);
