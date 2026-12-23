import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_URL = 'https://genc.erzurumihh.org.tr';
const SITE_NAME = 'Genç İHH Erzurum';
const DEFAULT_TITLE = 'Genç İHH Erzurum | Bir İyilik Hikâyesinin Gençlik Heyecanıyız';

// Sayfa başlıkları (arama sonuçlarında görünen başlık)
const TITLES = {
  '/hakkimizda': 'Kurumsal',
  '/calismalarimiz': 'Çalışmalarımız',
  '/basarilarimiz': 'Başarılarımız',
  '/haberler': 'Haberler',
  '/gonullu': 'Gönüllü Başvurusu',
  '/yetim-sponsoru': 'Yetim Sponsoru Ol',
  '/basvuru': 'Muhabbet Okulu Başvurusu',
  '/etkinlikler': 'Etkinlikler',
  '/kvkk': 'KVKK Aydınlatma Metni',
  '/muhabbet': 'Muhabbet Okulu'
};

// Arama sonuçlarında sadece ana sayfa (genc.erzurumihh.org.tr) görünür.
// Diğer sayfalar "noindex, follow" alır: dizine eklenmez ama içlerindeki bağlantılar takip edilir.
// Bir sayfanın da aramada çıkmasını isterseniz yolunu bu listeye ekleyin, örn. '/haberler'.
const INDEXED_PATHS = ['/'];
const PRIVATE_PREFIXES = ['/yonetim'];

function setMeta(selector, attribute, value) {
  const element = document.head.querySelector(selector);
  if (element) element.setAttribute(attribute, value);
}

/**
 * Her sayfa geçişinde canonical, og:url, başlık ve robots etiketlerini günceller.
 * Tek sayfa (SPA) uygulamada index.html'deki sabit canonical tüm sayfaları ana sayfanın
 * kopyası gibi gösterip alt sayfaların dizine eklenmesini engelliyordu.
 */
export default function SeoManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
    const url = `${SITE_URL}${cleanPath === '/' ? '/' : cleanPath}`;
    const isPrivate = PRIVATE_PREFIXES.some(prefix => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`));

    setMeta('link[rel="canonical"]', 'href', url);
    setMeta('meta[property="og:url"]', 'content', url);
    const robots = isPrivate ? 'noindex, nofollow' : INDEXED_PATHS.includes(cleanPath) ? 'index, follow' : 'noindex, follow';
    setMeta('meta[name="robots"]', 'content', robots);

    // Haber detayı gibi sayfalar kendi başlığını kendisi ayarlayabilir; burada sadece bilinen sayfalar
    const pageTitle = isPrivate ? 'Yönetim Paneli' : TITLES[cleanPath];
    document.title = pageTitle ? `${pageTitle} | ${SITE_NAME}` : DEFAULT_TITLE;
  }, [pathname]);

  return null;
}
