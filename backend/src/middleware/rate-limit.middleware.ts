import rateLimit from 'express-rate-limit';
import { RATE_LIMIT } from '../config/constants';

export const rateLimitMiddleware = rateLimit({
  windowMs: RATE_LIMIT.windowMs,
  max: RATE_LIMIT.max,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
