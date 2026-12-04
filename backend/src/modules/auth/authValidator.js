const AppError = require('../../core/errors/AppError');

/**
 * Auth modülü giriş doğrulama katmanı.
 * Controller'a ulaşmadan önce tüm zorunlu alanları, tiplerini ve uzunluklarını kontrol eder.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;

exports.validateRegister = (req, res, next) => {
  const { fullName, email, password, phoneNumber } = req.body || {};
  if (!isText(fullName, 120) || !isText(email, 254) || !isText(password, 128) || !isText(phoneNumber, 30)) {
    return next(new AppError('Lütfen tüm alanları doğru şekilde doldurun.', 400));
  }
  if (!EMAIL_PATTERN.test(email.trim())) {
    return next(new AppError('Geçerli bir e-posta adresi girin.', 400));
  }
  if (password.length < 6) {
    return next(new AppError('Şifre en az 6 karakter olmalıdır.', 400));
  }
  next();
};

exports.validateLogin = (req, res, next) => {
  const { email, password } = req.body || {};
  if (!isText(email, 254) || !isText(password, 128)) {
    return next(new AppError('E-posta ve şifre zorunludur.', 400));
  }
  next();
};

exports.validateVerifyOtp = (req, res, next) => {
  const { email, otpCode } = req.body || {};
  if (!isText(email, 254) || !isText(String(otpCode ?? ''), 10)) {
    return next(new AppError('E-posta ve doğrulama kodu zorunludur.', 400));
  }
  next();
};

exports.validateForgotPassword = (req, res, next) => {
  const { email } = req.body || {};
  if (!isText(email, 254) || !EMAIL_PATTERN.test(email.trim())) {
    return next(new AppError('Geçerli bir e-posta adresi girin.', 400));
  }
  next();
};

exports.validateResetPassword = (req, res, next) => {
  const { email, otpCode, newPassword } = req.body || {};
  if (!isText(email, 254) || !isText(String(otpCode ?? ''), 10) || !isText(newPassword, 128)) {
    return next(new AppError('E-posta, doğrulama kodu ve yeni şifre zorunludur.', 400));
  }
  if (newPassword.length < 6) {
    return next(new AppError('Yeni şifre en az 6 karakter olmalıdır.', 400));
  }
  next();
};
