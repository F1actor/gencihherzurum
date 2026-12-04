const express = require('express');
const router = express.Router();
const authController = require('./authController');
const authValidator = require('./authValidator');
const { authenticateToken } = require('../../middleware/authMiddleware');
const {
  verifyRecaptcha,
  createStrictLimiter
} = require('../../middleware/botProtection');

// Katı Hız Sınırları (Brute-force ve Spam Koruması)
const registerLimiter = createStrictLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Kısa süre içinde çok fazla kayıt denemesi yapıldı. Lütfen 15 dakika bekleyin.'
});

const forgotLimiter = createStrictLimiter({
  windowMs: 15 * 60 * 1000,
  max: 4,
  message: 'Şifre sıfırlama talebi sınırına ulaşıldı. Lütfen bir süre sonra tekrar deneyin.'
});

const resendLimiter = createStrictLimiter({
  windowMs: 10 * 60 * 1000,
  max: 3,
  message: 'Çok fazla doğrulama kodu talep edildi. Lütfen 10 dakika sonra tekrar deneyin.'
});

const loginLimiter = createStrictLimiter({
  windowMs: 10 * 60 * 1000,
  max: 10,
  message: 'Çok fazla giriş denemesi. Lütfen 10 dakika sonra tekrar deneyin.'
});

const otpLimiter = createStrictLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Çok fazla kod denemesi yapıldı. Lütfen 15 dakika sonra tekrar deneyin.'
});

// Herkese açık, e-posta gönderen veya hesap açan uçlar: hız sınırı + reCAPTCHA
router.post('/register', registerLimiter, verifyRecaptcha, authValidator.validateRegister, authController.register);
router.post('/forgot-password', forgotLimiter, verifyRecaptcha, authValidator.validateForgotPassword, authController.forgotPassword);
router.post('/login', loginLimiter, verifyRecaptcha, authValidator.validateLogin, authController.login);

// Kod uçları: reCAPTCHA yerine sıkı hız sınırı + e-posta bazlı bekleme süresi
router.post('/resend-otp', resendLimiter, authValidator.validateForgotPassword, authController.resendOtp);
router.post('/verify-otp', otpLimiter, authValidator.validateVerifyOtp, authController.verifyOtp);
router.post('/reset-password', otpLimiter, authValidator.validateResetPassword, authController.resetPassword);

// Oturumlu uçlar
router.get('/me', authenticateToken, authController.getMe);
router.post('/refresh', authenticateToken, authController.refreshSession);
router.put('/update-profile', authenticateToken, authController.updateProfile);

module.exports = router;
