import { Router, raw } from "express";
import Stripe from "stripe";
import dotenv from "dotenv";

dotenv.config();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
  apiVersion: "2024-06-20" as any,
});

export const paymentRouter = Router();

paymentRouter.post("/create-intent", async (req, res) => {
  const { amount, currency } = req.body as {
    amount: number;
    currency?: string;
  };
  if (!amount || amount <= 0)
    return res.status(400).json({ message: "Invalid amount" });
  const intent = await stripe.paymentIntents.create({
    amount,
    currency: currency || "usd",
  });
  return res.json({ clientSecret: intent.client_secret });
});

// paymentRouter.post(
//   "/webhook",
//   raw({ type: "application/json" }),
//   (req, res) => {
//     const sig = req.headers["stripe-signature"];
//     const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
//     let event;

//     try {
//       event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
//     } catch (err)  {
//       console.error("Webhook signature verification failed.", err.message);
//       return res.status(400).send(`Webhook Error: ${err.message}`);
//     }


//     switch (event.type) {
//       case "payment_intent.succeeded":
//         const pi = event.data.object;

//         console.log("PaymentIntent was successful!", pi.id);
//         break;
//       default:
//         console.log(`Unhandled event type ${event.type}`);
//     }

//     res.json({ received: true });
//   }
// );
