import Stripe from "stripe";
import dotenv from "dotenv";
import { db } from "../db/client";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";

dotenv.config();

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
	apiVersion: "2024-06-20" as any,
});

export async function getOrCreateCustomer(userId: number, email: string) {
	const existing = await db.select().from(users).where(eq(users.id, userId)).limit(1);
	const user = existing[0];
	if (!user) throw new Error("User not found");
	if (user.stripeCustomerId) {
		return await stripe.customers.retrieve(user.stripeCustomerId);
	}
	const customer = await stripe.customers.create({ email });
	await db.update(users).set({ stripeCustomerId: customer.id }).where(eq(users.id, userId));
	return customer;
}

export async function attachPaymentMethodToCustomer(customerId: string, paymentMethodId: string) {
	await stripe.paymentMethods.attach(paymentMethodId, { customer: customerId });
	
	// Set as default payment method if it's the first one
	const paymentMethods = await stripe.paymentMethods.list({ customer: customerId, type: "card" });
	if (paymentMethods.data.length === 1) {
		await stripe.customers.update(customerId, { 
			invoice_settings: { default_payment_method: paymentMethodId } 
		});
	}
}

export async function detachPaymentMethod(paymentMethodId: string) {
	await stripe.paymentMethods.detach(paymentMethodId);
}
