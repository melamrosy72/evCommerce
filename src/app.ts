import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { StatusCodes } from "http-status-codes";
import { authRouter } from "./routes/auth";
import dotenv from "dotenv";
import { productsRouter } from "./routes/products";
import { paymentMethodsRouter } from "./routes/paymentMethods";
import { ordersRouter } from "./routes/orders";
import { adminRouter } from "./routes/admin";

export const app = express();
dotenv.config();
app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan("dev"));

app.get("/health", (_req, res) => {
  res.status(StatusCodes.OK).json({ ok: true });
});

app.use("/api/v1/auth", authRouter);
app.use('/api/v1/products', productsRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/api/v1/orders', ordersRouter);
app.use('/api/v1/payment', paymentMethodsRouter);

app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error(err);
    res
      .status(err.status || 500)
      .json({ message: err.message || "Internal Server Error" });
  }
);
