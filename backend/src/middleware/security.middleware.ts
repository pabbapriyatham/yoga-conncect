import { Request, Response, NextFunction } from "express";

export function originAllowed(origin: string | undefined, env = process.env): boolean {
  if (!origin) return true;
  const configured = (env.FRONTEND_URL || "").split(",").map(value => value.trim()).filter(Boolean);
  if (configured.includes(origin)) return true;
  if (env.NODE_ENV === "production") return false;
  try {
    const url = new URL(origin);
    return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.origin === origin;
  } catch { return false; }
}

// Single-process protection. Distributed deployments need a shared rate store.
export function createAuthLimiter(limit = 30, windowMs = 15 * 60 * 1000) {
  const attempts = new Map<string, { count: number; expires: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    for (const [key, value] of attempts) if (value.expires <= now) attempts.delete(key);
    const key = req.ip || req.socket.remoteAddress || "unknown";
    let value = attempts.get(key);
    if (!value) {
      if (attempts.size >= 10000) return res.status(429).json({success:false,message:"Too many requests. Please try again later."});
      value = {count:0,expires:now+windowMs}; attempts.set(key,value);
    }
    value.count++;
    if (value.count > limit) {
      res.setHeader("Retry-After", Math.ceil((value.expires-now)/1000));
      return res.status(429).json({success:false,message:"Too many authentication attempts. Please try again later."});
    }
    next();
  };
}
