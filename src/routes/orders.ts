import { Router } from "express";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { db } from "../db/client";
import { orders, orderItems, products, users, paymentMethods } from "../db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { getOrCreateCustomer, stripe } from "../services/stripe";

export const ordersRouter = Router();

ordersRouter.post("/orders", requireAuth, async (req: AuthRequest, res) => {
	try {
		const items = (req.body?.items as { productId: number; quantity: number }[]) || [];
		const { paymentMethodId } = req.body as { paymentMethodId?: string };
		
		if (!Array.isArray(items) || items.length === 0) {
			return res.status(400).json({ message: "items required" });
		}

		// Validate products exist and are not deleted
		const productIds = items.map((i) => i.productId);
		const rows = await db
			.select()
			.from(products)
			.where(and(inArray(products.id, productIds), eq(products.isDeleted, false)));
		
		if (rows.length !== productIds.length) {
			return res.status(400).json({ message: "Some products not found or deleted" });
		}

		// Calculate total and validate stock
		let total = 0;
		const productById = new Map(rows.map((p) => [p.id, p]));
		for (const { productId, quantity } of items) {
			if (quantity <= 0) {
				return res.status(400).json({ message: "Invalid quantity" });
			}
			const p = productById.get(productId)!;
			total += p.priceCents * quantity;
			if (p.stockQty < quantity) {
				return res.status(400).json({ 
					message: `Insufficient stock for product ${p.name}. Available: ${p.stockQty}, Requested: ${quantity}` 
				});
			}
		}

		// Get user and customer
		const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
		if (!user) return res.status(404).json({ message: "User not found" });
		
		const customer = await getOrCreateCustomer(user.id, user.email);
		const customerId = (customer as any).id;

		// Get payment method
		let selectedPaymentMethod = paymentMethodId;
		if (!selectedPaymentMethod) {
			// Use default payment method
			const [defaultPm] = await db
				.select()
				.from(paymentMethods)
				.where(and(eq(paymentMethods.userId, user.id), eq(paymentMethods.isDefault, true)))
				.limit(1);
			
			if (!defaultPm) {
				return res.status(400).json({ message: "No payment method found. Please add a payment method first." });
			}
			selectedPaymentMethod = defaultPm.stripePaymentMethodId;
		}

		// Create and confirm payment intent
		const paymentIntent = await stripe.paymentIntents.create({
			amount: total,
			currency: rows[0].currency || "usd",
			customer: customerId,
			payment_method: selectedPaymentMethod,
			confirmation_method: "manual",
			confirm: true,
			return_url: process.env.FRONTEND_URL || "http://localhost:3000",
		});

		// Handle payment intent status
		if (paymentIntent.status === "requires_action") {
			return res.status(200).json({ 
				requiresAction: true, 
				clientSecret: paymentIntent.client_secret,
				message: "Additional authentication required" 
			});
		}

		if (paymentIntent.status !== "succeeded" && paymentIntent.status !== "requires_capture") {
			return res.status(402).json({ 
				message: "Payment failed", 
				status: paymentIntent.status,
				error: paymentIntent.last_payment_error?.message 
			});
		}

		// Create order record
		const [order] = await db
			.insert(orders)
			.values({ 
				userId: req.user!.id, 
				totalAmountCents: total, 
				currency: rows[0].currency, 
				status: paymentIntent.status === "succeeded" ? "paid" : "pending" 
			})
			.returning();

		// Create order items
		const orderItemValues = items.map(({ productId, quantity }) => ({
			orderId: order.id,
			productId,
			quantity,
			unitPriceCents: productById.get(productId)!.priceCents,
		}));
		await db.insert(orderItems).values(orderItemValues);

		// Update stock quantities
		for (const { productId, quantity } of items) {
			const p = productById.get(productId)!;
			await db
				.update(products)
				.set({ stockQty: p.stockQty - quantity })
				.where(eq(products.id, productId));
		}

		return res.status(201).json({ 
			orderId: order.id, 
			paymentStatus: paymentIntent.status,
			totalAmountCents: total,
			currency: rows[0].currency
		});

	} catch (error: any) {
		console.error("Order creation error:", error);
		
		if (error.type === "StripeCardError") {
			return res.status(400).json({ 
				message: "Payment failed", 
				details: error.message,
				code: error.code 
			});
		}
		
		if (error.type === "StripeInvalidRequestError") {
			return res.status(400).json({ 
				message: "Invalid payment request", 
				details: error.message 
			});
		}

		return res.status(500).json({ 
			message: "Failed to create order", 
			error: process.env.NODE_ENV === "development" ? error.message : "Internal server error" 
		});
	}
});

ordersRouter.get("/users/me/orders", requireAuth, async (req: AuthRequest, res) => {
	try {
		const myOrders = await db
			.select()
			.from(orders)
			.where(eq(orders.userId, req.user!.id))
			.orderBy(orders.createdAt);
		
		if (myOrders.length === 0) return res.json([]);
		
		const orderIds = myOrders.map((o) => o.id);
		const items = await db
			.select()
			.from(orderItems)
			.where(inArray(orderItems.orderId, orderIds));
		
		// Group items by order
		const itemsByOrder = items.reduce((acc, item) => {
			if (!acc[item.orderId]) acc[item.orderId] = [];
			acc[item.orderId].push(item);
			return acc;
		}, {} as Record<number, typeof items>);

		const ordersWithItems = myOrders.map(order => ({
			...order,
			items: itemsByOrder[order.id] || []
		}));

		return res.json(ordersWithItems);
	} catch (error) {
		console.error("Get orders error:", error);
		return res.status(500).json({ message: "Failed to retrieve orders" });
	}
});
