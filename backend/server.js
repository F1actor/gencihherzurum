require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { uploadDirectory } = require('./src/config/uploads');
const { initDatabase } = require('./src/config/database');
const { initCronJobs } = require('./src/services/cronService');
const errorMiddleware = require('./src/middleware/errorMiddleware');
const { securityHeaders, createRateLimiter } = require('./src/middleware/securityMiddleware');

const authRoutes = require('./src/modules/auth/authRoutes');
const adminRoutes = require('./src/modules/admin/adminRoutes');
const eventRoutes = require('./src/modules/events/eventsRoutes');
const reportsRoutes = require('./src/modules/reports/reportsRoutes');
const systemRoutes = require('./src/modules/system/systemRoutes');
const llmRoutes = require('./src/modules/llm/llmRoutes');
const muhabbetRoutes = require('./src/modules/muhabbet/muhabbetRoutes');
const volunteerRoutes = require('./src/modules/volunteer/volunteerRoutes');
const orphanSponsorRoutes = require('./src/modules/orphanSponsors/orphanSponsorRoutes');
const publicPostRoutes = require('./src/modules/publicPosts/publicPostRoutes');
const newsRoutes = require('./src/modules/news/newsRoutes');
const applicationEventRoutes = require('./src/modules/applicationEvents/applicationEventRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';
const allowedOrigins = (process.env.CLIENT_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);

// Reverse proxy (Nginx, cPanel/Passenger, Cloudflare) arkasında doğru istemci IP tespiti için.
// Sadece gerçekten bir proxy arkasındaysa açın; aksi halde X-Forwarded-For sahteleştirilip hız sınırları atlatılabilir.
// TRUST_PROXY=1 -> tek proxy, TRUST_PROXY=2 -> iki katman (ör. Cloudflare + Nginx)
const trustProxyHops = Number.parseInt(process.env.TRUST_PROXY || '0', 10);
if (trustProxyHops > 0) app.set('trust proxy', trustProxyHops);

// CORS Yapılandırması (React ön yüzü ile iletişim için)
app.use(cors({
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  origin(origin, callback) {
    if (!origin || (!isProduction && allowedOrigins.length === 0) || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Bu origin için CORS izni yok.'));
  }
}));

// Middlewares
app.use(securityHeaders);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
// Genel hız sınırları yalnızca oturumsuz POST isteklerini (herkese açık formlar) sayar.
// Oturum yenileme ve admin paneli istekleri etkilenmez; herkese açık formların ayrıca
// kendi route bazlı sınırları vardır (botProtection.createStrictLimiter).
const publicPostsOnly = limiter => (req, res, next) => (
  req.method === 'POST' && !req.headers.authorization ? limiter(req, res, next) : next()
);
app.use('/api/auth', publicPostsOnly(createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 })));
app.use('/api/muhabbet/apply', publicPostsOnly(createRateLimiter({ windowMs: 60 * 60 * 1000, max: 10 })));
app.use('/api/volunteers', publicPostsOnly(createRateLimiter({ windowMs: 60 * 60 * 1000, max: 30 })));
app.use('/api/orphan-sponsors', publicPostsOnly(createRateLimiter({ windowMs: 60 * 60 * 1000, max: 30 })));
app.use('/api/application-events', publicPostsOnly(createRateLimiter({ windowMs: 60 * 60 * 1000, max: 30 })));

// Uploads (kanıt resimleri) static olarak sun
app.use('/uploads', express.static(uploadDirectory));

// API Rotaları
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/system', systemRoutes);
app.use('/api/llm', llmRoutes);
app.use('/api/muhabbet', muhabbetRoutes);
app.use('/api/volunteers', volunteerRoutes);
app.use('/api/orphan-sponsors', orphanSponsorRoutes);
app.use('/api/public-posts', publicPostRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/application-events', applicationEventRoutes);

// Sağlık kontrolü
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Global Hata Yakalama Middleware'i (errorMiddleware)
app.use(errorMiddleware);

// Sunucuyu Başlat
async function startServer() {
  try {
    // 1. Veritabanını ilklendir
    await initDatabase();
    
    // 2. Cron Job'ları başlat
    initCronJobs();

    // 3. Portu dinle
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`\n=============================================================`);
      console.log(`🚀 Genç İHH Erzurum Portalı arka yüzü ${PORT} portunda yayında.`);
      console.log(`🔗 Sağlık Kontrolü: http://localhost:${PORT}/health`);
      console.log(`=============================================================\n`);
    });
  } catch (error) {
    console.error('Sunucu başlatılamadı:', error);
    process.exit(1);
  }
}

startServer();
