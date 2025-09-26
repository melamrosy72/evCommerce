import { Router } from "express";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { db } from "../db/client";
import { paymentMethods, users } from "../db/schema";
import { eq } from "drizzle-orm";
import { attachPaymentMethodToCustomer, getOrCreateCustomer, stripe } from "../services/stripe";

export const paymentMethodsRouter = Router();

paymentMethodsRouter.post("/users/me/payment-methods", requireAuth, async (req: AuthRequest, res) => {
	try {
		const { paymentMethodId, label } = req.body as { paymentMethodId: string; label?: string };
		if (!paymentMethodId) return res.status(400).json({ message: "paymentMethodId required" });

		const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
		if (!user) return res.status(404).json({ message: "User not found" });

		// Get or create Stripe customer
		const customer = await getOrCreateCustomer(user.id, user.email);
		const customerId = (customer as any).id;

		// Attach payment method to customer
		await attachPaymentMethodToCustomer(customerId, paymentMethodId);

		// Store in database
		const [inserted] = await db
			.insert(paymentMethods)
			.values({ 
				userId: user.id, 
				stripePaymentMethodId: paymentMethodId, 
				label: label || "Card ending in ****" 
			})
			.returning();

		return res.status(201).json(inserted);
	} catch (error: any) {
		console.error("Payment method creation error:", error);
		if (error.type === "StripeCardError") {
			return res.status(400).json({ message: "Invalid payment method", details: error.message });
		}
		return res.status(500).json({ message: "Failed to add payment method" });
	}
});

paymentMethodsRouter.get("/users/me/payment-methods", requireAuth, async (req: AuthRequest, res) => {
	try {
		const methods = await db
			.select()
			.from(paymentMethods)
			.where(eq(paymentMethods.userId, req.user!.id))
			.orderBy(paymentMethods.createdAt);
		return res.json(methods);
	} catch (error) {
		console.error("Get payment methods error:", error);
		return res.status(500).json({ message: "Failed to retrieve payment methods" });
	}
});

paymentMethodsRouter.delete("/users/me/payment-methods/:id", requireAuth, async (req: AuthRequest, res) => {
	try {
		const id = Number(req.params.id);
		if (!id) return res.status(400).json({ message: "Invalid id" });

		const [pm] = await db
			.select()
			.from(paymentMethods)
			.where(eq(paymentMethods.id, id))
			.limit(1);

		if (!pm || pm.userId !== req.user!.id) {
			return res.status(404).json({ message: "Payment method not found" });
		}

		// Detach from Stripe
		await stripe.paymentMethods.detach(pm.stripePaymentMethodId);

		// Remove from database
		await db.delete(paymentMethods).where(eq(paymentMethods.id, id));

		return res.status(204).send();
	} catch (error: any) {
		console.error("Payment method deletion error:", error);
		return res.status(500).json({ message: "Failed to delete payment method" });
	}
});
