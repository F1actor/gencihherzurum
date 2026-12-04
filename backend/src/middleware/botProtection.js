const AppError = require('../core/errors/AppError');
const { createRateLimiter } = require('./securityMiddleware');

/**
 * İstemci IP adresi.
 * Ham başlıklar (X-Forwarded-For, CF-Connecting-IP vb.) KULLANILMAZ; bunları
 * saldırgan her istekte değiştirerek tüm hız sınırlarını atlatabilir.
 * Proxy arkasında doğru IP için server.js'deki `trust proxy` (TRUST_PROXY) ayarı kullanılır.
 */
function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * Google reCAPTCHA v2 ("Ben robot değilim") sunucu tarafı doğrulaması.
 * - Production ortamında RECAPTCHA_SECRET_KEY yoksa form KAPALI kalır (fail-closed).
 * - Geliştirme ortamında anahtar yoksa uyarı verip geçer.
 * - Token tek kullanımlıktır; Google'a sorulduktan sonra istek gövdesinden silinir.
 */
let missingKeyWarned = false;

async function verifyRecaptcha(req, res, next) {
  const secretKey = (process.env.RECAPTCHA_SECRET_KEY || '').trim();

  if (!secretKey) {
    if (process.env.NODE_ENV === 'production') {
      console.error('[RECAPTCHA] RECAPTCHA_SECRET_KEY tanımlı değil! Korumalı formlar kapalı tutuluyor.');
      return next(new AppError('Güvenlik doğrulaması şu anda yapılandırılmamış. Lütfen daha sonra tekrar deneyin.', 503));
    }
    if (!missingKeyWarned) {
      console.warn('[RECAPTCHA] RECAPTCHA_SECRET_KEY tanımlı değil; geliştirme ortamında doğrulama atlanıyor.');
      missingKeyWarned = true;
    }
    return next();
  }

  const token = req.body?.recaptchaToken || req.body?.['g-recaptcha-response'];
  if (req.body) {
    delete req.body.recaptchaToken;
    delete req.body['g-recaptcha-response'];
  }

  if (!token || typeof token !== 'string' || token.length > 4000) {
    return next(new AppError('Lütfen "Ben robot değilim" onay kutusunu işaretleyin.', 400));
  }

  const clientIp = getClientIp(req);
  try {
    const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: secretKey, response: token, remoteip: clientIp }).toString(),
      signal: AbortSignal.timeout(8000)
    });
    const data = await response.json();

    if (!data.success) {
      console.warn(`[RECAPTCHA BAŞARISIZ] IP: ${clientIp} - Kodlar:`, data['error-codes']);
      return next(new AppError('Robot doğrulaması başarısız oldu veya süresi doldu. Lütfen kutucuğu tekrar işaretleyin.', 400));
    }

    return next();
  } catch (error) {
    console.error('[RECAPTCHA] Google ile iletişim hatası:', error.message);
    return next(new AppError('Güvenlik doğrulaması şu anda yapılamıyor. Lütfen biraz sonra tekrar deneyin.', 503));
  }
}

/**
 * Sistemin kendi gönderici / yönetici adresiyle kayıt olunmasını engeller
 * (saldırganın SMTP adresini yazıp sunucunun kendine mail atmasını önler).
 */
function checkSystemEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const cleanEmail = email.toLowerCase().trim();

  const systemMails = [
    process.env.SMTP_USER?.toLowerCase().trim(),
    process.env.BOOTSTRAP_ADMIN_EMAIL?.toLowerCase().trim(),
  ].filter(Boolean);

  if (process.env.SMTP_FROM) {
    const match = process.env.SMTP_FROM.match(/<([^>]+)>/);
    if (match && match[1]) systemMails.push(match[1].toLowerCase().trim());
  }

  return systemMails.includes(cleanEmail);
}

/**
 * Hedef e-posta adresine göre bekleme süresi: aynı adrese art arda mail gitmesini önler.
 */
const EMAIL_WINDOW_MS = 15 * 60 * 1000;
const emailSendLog = new Map();

function checkEmailCooldown(targetEmail, cooldownSeconds = 60, maxPer15Min = 3) {
  const email = targetEmail.toLowerCase().trim();
  const now = Date.now();
  const history = (emailSendLog.get(email) || []).filter(ts => now - ts < EMAIL_WINDOW_MS);

  if (history.length > 0) {
    const remaining = Math.ceil((cooldownSeconds * 1000 - (now - history[history.length - 1])) / 1000);
    if (remaining > 0) {
      throw new AppError(`Bu e-posta adresine kısa süre önce kod gönderildi. Lütfen ${remaining} saniye bekleyin.`, 429);
    }
  }

  if (history.length >= maxPer15Min) {
    throw new AppError('Bu e-posta adresine çok fazla deneme yapıldı. Lütfen 15 dakika sonra tekrar deneyin.', 429);
  }

  history.push(now);
  emailSendLog.set(email, history);
}

// Süresi dolan kayıtları periyodik olarak temizle (bellek şişmesini önler)
setInterval(() => {
  const cutoff = Date.now() - EMAIL_WINDOW_MS;
  for (const [key, list] of emailSendLog) {
    if (!list.some(ts => ts > cutoff)) emailSendLog.delete(key);
  }
}, 5 * 60 * 1000).unref();

/**
 * Route bazlı IP hız sınırı (securityMiddleware.createRateLimiter üzerine kurulu).
 */
function createStrictLimiter({ windowMs, max, message }) {
  return createRateLimiter({ windowMs, max, message });
}

module.exports = {
  getClientIp,
  verifyRecaptcha,
  checkSystemEmail,
  checkEmailCooldown,
  createStrictLimiter
};
