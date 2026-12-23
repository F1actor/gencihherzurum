const express = require('express');
const { query } = require('../../config/database');
const { authenticateToken, requireRole } = require('../../middleware/authMiddleware');
const { verifyRecaptcha, createStrictLimiter } = require('../../middleware/botProtection');
const locations = require('../../data/turkeyLocations.json');

const router = express.Router();
const statuses = ['NEW', 'CALLED', 'POSITIVE', 'NEGATIVE'];
const clean = (value, max = 255) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '');

/** "İbrahim Sinan Akbulut" -> "İbrahim Sinan A." */
function toDisplayName(fullName) {
  const parts = fullName.split(' ').filter(Boolean);
  if (parts.length < 2) return fullName;
  const surname = parts.pop();
  return `${parts.join(' ')} ${Array.from(surname)[0].toLocaleUpperCase('tr-TR')}.`;
}

const formLimiter = createStrictLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Çok fazla başvuru denemesi yapıldı. Lütfen 15 dakika bekleyin.'
});

router.get('/locations', (req, res) => {
  res.set('Cache-Control', 'public, max-age=86400');
  res.json(locations);
});

router.post('/', formLimiter, verifyRecaptcha, async (req, res, next) => {
  const fullName = clean(req.body?.fullName);
  const phoneInput = clean(req.body?.phoneNumber, 50);
  const phoneDigits = phoneInput.replace(/\D/g, '');
  const city = clean(req.body?.city, 60);
  const district = clean(req.body?.district, 60);

  if (fullName.split(' ').length < 2) return res.status(400).json({ message: 'Lütfen adınızı ve soyadınızı girin.' });
  if (!/^[\d\s()+-]+$/.test(phoneInput) || phoneDigits.length !== 11) {
    return res.status(400).json({ message: 'Lütfen 11 haneli geçerli bir telefon numarası girin.' });
  }
  if (!Object.hasOwn(locations, city) || !locations[city].includes(district)) {
    return res.status(400).json({ message: 'Lütfen listeden il ve ilçe seçin.' });
  }
  if (req.body?.regularSponsor !== true) return res.status(400).json({ message: 'Lütfen düzenli yetim sponsoru olmak istediğinizi onaylayın.' });
  if (req.body?.kvkkAccepted !== true) return res.status(400).json({ message: 'Lütfen KVKK aydınlatma metnini onaylayın.' });

  // Tek biçimde saklanır ki aynı numara farklı yazımla ikinci kez kaydedilemesin.
  const phoneNumber = `${phoneDigits.slice(0, 4)} ${phoneDigits.slice(4, 7)} ${phoneDigits.slice(7)}`;

  try {
    // Kişi telefonuyla ayırt edilir; aynı ada sahip farklı kişiler engellenmez.
    const result = await query.run(
      `INSERT INTO orphan_sponsor_applications (fullName, phoneNumber, city, district, regularSponsor, kvkkAccepted)
       SELECT ?, ?, ?, ?, 1, 1 FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM orphan_sponsor_applications WHERE phoneNumber = ?)`,
      [fullName, phoneNumber, city, district, phoneNumber]
    );
    if (!result.changes) {
      return res.status(409).json({ message: 'Bu telefon numarasıyla daha önce başvuru yapılmış. Başvurunuz listemizde, tekrar göndermenize gerek yok.' });
    }
    return res.status(201).json({ message: 'Yetim sponsorluğu başvurunuz alındı.', displayName: toDisplayName(fullName) });
  } catch (error) { return next(error); }
});

router.use(authenticateToken, requireRole('SUPER_ADMIN'));

// Pano başkalarının görebileceği bir ekranda açılabilir: telefon ve tam soyad bu yanıta hiç konmaz.
router.get('/board', async (req, res, next) => {
  const afterId = Math.max(0, Number.parseInt(req.query.afterId, 10) || 0);
  try {
    // Tekrar engelinden önce girilmiş mükerrer kayıtların yalnızca ilki gösterilir.
    const rows = await query.all(
      `SELECT a.id, a.fullName, a.city, a.district, a.createdAt FROM orphan_sponsor_applications a
       WHERE a.id > ? AND NOT EXISTS (
         SELECT 1 FROM orphan_sponsor_applications b WHERE b.phoneNumber = a.phoneNumber AND b.id < a.id
       ) ORDER BY a.id ASC`,
      [afterId]
    );
    return res.json(rows.map(({ fullName, ...row }) => ({ ...row, displayName: toDisplayName(fullName) })));
  } catch (error) { return next(error); }
});

router.get('/', async (req, res, next) => {
  try {
    return res.json(await query.all('SELECT id, fullName, phoneNumber, city, district, applicationStatus, statusNote, createdAt FROM orphan_sponsor_applications ORDER BY id DESC'));
  } catch (error) { return next(error); }
});

// Durum ve not birbirinden bağımsız güncellenir; gönderilmeyen alan değişmez.
router.patch('/:id', async (req, res, next) => {
  const updates = [];
  const params = [];
  if (req.body?.status !== undefined) {
    if (!statuses.includes(req.body.status)) return res.status(400).json({ message: 'Geçersiz başvuru durumu.' });
    updates.push('applicationStatus = ?');
    params.push(req.body.status);
  }
  if (typeof req.body?.note === 'string') {
    updates.push('statusNote = ?');
    params.push(req.body.note.trim().slice(0, 1000) || null);
  }
  if (!updates.length) return res.status(400).json({ message: 'Güncellenecek bilgi gönderilmedi.' });
  try {
    const result = await query.run(`UPDATE orphan_sponsor_applications SET ${updates.join(', ')} WHERE id = ?`, [...params, req.params.id]);
    if (!result.changes) return res.status(404).json({ message: 'Başvuru bulunamadı.' });
    return res.json({ message: 'Başvuru güncellendi.' });
  } catch (error) { return next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const result = await query.run('DELETE FROM orphan_sponsor_applications WHERE id = ?', [req.params.id]);
    if (!result.changes) return res.status(404).json({ message: 'Başvuru bulunamadı.' });
    return res.json({ message: 'Başvuru silindi.' });
  } catch (error) { return next(error); }
});

module.exports = router;
