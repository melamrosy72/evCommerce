import { Request, Response, NextFunction } from "express";
import { verifyJwt, UserRole } from "../utils/jwt";

export interface AuthRequest extends Request {
	user?: { id: number; email: string; role: UserRole };
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
	try {
		const auth = req.headers.authorization;
		if (!auth || !auth.startsWith("Bearer ")) {
			return res.status(401).json({ message: "Unauthorized" });
		}
		const token = auth.substring("Bearer ".length);
		const payload = verifyJwt(token);
		req.user = { id: payload.id, email: payload.email, role: payload.role };
		return next();
	} catch (err) {
		return res.status(401).json({ message: "Unauthorized" });
	}
}

export function requireRole(role: UserRole) {
	return (req: AuthRequest, res: Response, next: NextFunction) => {
		if (!req.user) return res.status(401).json({ message: "Unauthorized" });
		if (req.user.role !== role) return res.status(403).json({ message: "Forbidden" });
		return next();
	};
}
