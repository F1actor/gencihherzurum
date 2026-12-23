import React from 'react';

const LOGOS = '/images/birimler';

// Kendi logosu bulunmayan birimlerde İHH amblemi ve birim adı birlikte kullanılır.
const UNITS = [
  { name: 'Genç İHH Erzurum', logo: 'genc-ihh-erzurum.png' },
  { name: 'Erzurum İHH', logo: 'erzurum-ihh.png' },
  { name: 'Erzurum İHH Çocuk', logo: 'cocuk-ihh.png' },
  { name: 'Erzurum İHH Arama Kurtarma', logo: 'arama-kurtarma.png' },
  { name: 'Erzurum İHH Kadın', logo: 'kadin-ihh.png' },
  { name: 'Erzurum İHH Yetim', logo: 'ihh-amblem.svg' },
  { name: 'Genç İHH Atom Erzurum', logo: 'atom.png' }
];

/** Panonun üst ortasındaki yapımcı imzası. */
export function BoardCredit() {
  return <div className="os-credit">
    <p>Created by Genç İHH</p>
    <img src={`${LOGOS}/atom.png`} alt="Genç İHH Atom" />
    <strong>ERZURUM</strong>
  </div>;
}

/** Haber alt yazısı gibi akan birim logoları. Üzerine gelince durur. */
export function UnitTicker() {
  // Şerit yarısı kadar kayıp başa döner; geniş ekranlarda boşluk kalmasın diye liste dört kez basılır.
  return <div className="os-ticker">
    <span className="os-ticker-label">Erzurum İHH</span>
    <div className="os-ticker-window">
      <div className="os-ticker-track">
        {[0, 1, 2, 3].map(copy => <ul key={copy} aria-hidden={copy > 0 || undefined} aria-label="Erzurum İHH birimleri">
          {UNITS.map(unit => <li key={unit.name}><img src={`${LOGOS}/${unit.logo}`} alt="" /><span>{unit.name}</span></li>)}
        </ul>)}
      </div>
    </div>
  </div>;
}
