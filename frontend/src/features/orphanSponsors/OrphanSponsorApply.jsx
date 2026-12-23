import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, HeartHandshake } from 'lucide-react';
import { Link } from 'react-router-dom';
import { API_URL, safeJson } from '../../shared/config/api';
import { formatPhone } from '../../shared/config/educationCatalog';
import KvkkConsent from '../../shared/ui/KvkkConsent';
import GoogleRecaptcha, { RECAPTCHA_ENABLED } from '../../shared/ui/GoogleRecaptcha';
import ThanksCard from './ThanksCard';

const empty = { fullName: '', phoneNumber: '', city: '', district: '', regularSponsor: false, kvkkAccepted: false };

// Başvuruların çoğu Erzurum'dan geldiği için listenin başında gösterilir.
const citiesWithErzurumFirst = locations => ['Erzurum', ...Object.keys(locations).filter(city => city !== 'Erzurum')];

export default function OrphanSponsorApply() {
  const [form, setForm] = useState(empty);
  const [locations, setLocations] = useState(null);
  const [locationsFailed, setLocationsFailed] = useState(false);
  const [error, setError] = useState('');
  const [thanksName, setThanksName] = useState('');
  const [loading, setLoading] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState('');
  const recaptchaRef = useRef(null);

  const update = value => setForm(old => ({ ...old, ...value }));

  const loadLocations = async () => {
    setLocationsFailed(false);
    try {
      const response = await fetch(`${API_URL}/orphan-sponsors/locations`);
      const data = await safeJson(response);
      if (!response.ok) throw new Error();
      setLocations(data);
    } catch {
      setLocationsFailed(true);
    }
  };

  useEffect(() => { loadLocations(); }, []);

  const submit = async event => {
    event.preventDefault();
    if (RECAPTCHA_ENABLED && !recaptchaToken) {
      setError('Lütfen "Ben robot değilim" onay kutusunu işaretleyin.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      let response;
      try {
        response = await fetch(`${API_URL}/orphan-sponsors`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...form, recaptchaToken })
        });
      } catch {
        throw new Error('Sunucuya şu anda ulaşılamıyor. Lütfen daha sonra tekrar deneyin.');
      }
      const data = await safeJson(response);
      if (!response.ok) throw new Error(data.message);
      setThanksName(data.displayName);
      window.scrollTo({ top: 0 });
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      recaptchaRef.current?.reset();
      setLoading(false);
    }
  };

  return <main className="os-page"><div className="os-page-inner">
    <Link to="/" className="os-back"><ArrowLeft size={17} /> Ana sayfaya dön</Link>
    <section className="os-sheet">
      <header className="os-sheet-header">
        <p>GENÇ İHH ERZURUM</p>
        <h1>Yetim Sponsoru Ol</h1>
        <span>Bir yetimin hayatına düzenli destek ol. Formu doldur, ekibimiz seninle iletişime geçsin.</span>
      </header>
      {thanksName ? <div className="os-success">
        <ThanksCard name={thanksName}><p className="os-thanks-text">Başvurunuz için teşekkür ederiz. Ekibimiz en kısa sürede sizinle iletişime geçecek.</p></ThanksCard>
        <Link className="btn btn-primary" to="/">Ana sayfaya dön</Link>
      </div> : <form onSubmit={submit} className="os-form">
        <div className="os-fields">
          <label>Ad Soyad *<input required maxLength={255} autoComplete="name" value={form.fullName} onChange={event => update({ fullName: event.target.value })} /></label>
          <label>Telefon Numarası *<input required type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="05XX XXX XXXX" value={form.phoneNumber} onChange={event => update({ phoneNumber: formatPhone(event.target.value) })} /></label>
          <label>İl *<select required disabled={!locations} value={form.city} onChange={event => update({ city: event.target.value, district: '' })}>
            <option value="">{locations || locationsFailed ? 'İl seçin' : 'Yükleniyor...'}</option>
            {locations && citiesWithErzurumFirst(locations).map(city => <option key={city}>{city}</option>)}
          </select></label>
          <label>İlçe *<select required disabled={!form.city} value={form.district} onChange={event => update({ district: event.target.value })}>
            <option value="">{form.city ? 'İlçe seçin' : 'Önce il seçin'}</option>
            {(locations?.[form.city] || []).map(district => <option key={district}>{district}</option>)}
          </select></label>
        </div>
        {locationsFailed && <p className="os-error" role="alert">İl listesi yüklenemedi. <button type="button" onClick={loadLocations}>Tekrar dene</button></p>}
        <label className="os-pledge">
          <input required type="checkbox" checked={form.regularSponsor} onChange={event => update({ regularSponsor: event.target.checked })} />
          <HeartHandshake size={20} aria-hidden="true" /> Düzenli yetim sponsoru olmak istiyorum.
        </label>
        <KvkkConsent checked={form.kvkkAccepted} onChange={event => update({ kvkkAccepted: event.target.checked })} />
        <GoogleRecaptcha ref={recaptchaRef} onChange={setRecaptchaToken} />
        {error && <p className="os-error" role="alert">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Gönderiliyor...' : 'Başvuruyu gönder'}</button>
      </form>}
    </section>
  </div></main>;
}
