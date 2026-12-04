const AppError = require('../core/errors/AppError');

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
}

/**
 * Bellek içi, IP bazlı hız sınırlayıcı.
 * IP, Express'in `req.ip` değerinden alınır (proxy ayarı server.js'de TRUST_PROXY ile yapılır).
 * Süresi dolan kayıtlar periyodik olarak silinir.
 */
function createRateLimiter({
  windowMs,
  max,
  message = 'Çok fazla istek gönderildi. Lütfen kısa süre sonra tekrar deneyin.',
  key = (req) => req.ip || 'unknown'
}) {
  const requests = new Map();

  setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [requestKey, bucket] of requests) {
      if (!bucket.some(timestamp => timestamp > cutoff)) requests.delete(requestKey);
    }
  }, Math.min(windowMs, 5 * 60 * 1000)).unref();

  return (req, res, next) => {
    const now = Date.now();
    const requestKey = key(req);
    const bucket = (requests.get(requestKey) || []).filter(timestamp => now - timestamp < windowMs);

    if (bucket.length >= max) {
      requests.set(requestKey, bucket);
      res.setHeader('Retry-After', Math.ceil((bucket[0] + windowMs - now) / 1000));
      return next(new AppError(message, 429));
    }

    bucket.push(now);
    requests.set(requestKey, bucket);
    next();
  };
}

module.exports = { securityHeaders, createRateLimiter };
