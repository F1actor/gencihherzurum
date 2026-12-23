import React, { forwardRef } from 'react';
import { HeartHandshake } from 'lucide-react';
import './orphanSponsors.css';

const PETALS = Array.from({ length: 14 }, (_, index) => ({
  '--angle': `${(360 / 14) * index}deg`,
  '--distance': `${150 + (index % 3) * 38}px`,
  '--delay': `${280 + (index % 4) * 60}ms`
}));

const COLORS = ['#f6c65b', '#ff5d73', '#35c9b4', '#5aa9ff', '#ff9548', '#b684ff', '#8ade6b'];

// Konumlar sabittir; böylece her render'da parçacıklar yer değiştirmez.
const CONFETTI = Array.from({ length: 56 }, (_, index) => {
  const angle = index * 2.39996;
  const distance = 210 + ((index * 47) % 270);
  return {
    '--x': `${Math.round(Math.cos(angle) * distance * 1.25)}px`,
    '--y': `${Math.round(Math.sin(angle) * distance - 60)}px`,
    '--spin': `${360 + ((index * 83) % 540)}deg`,
    '--delay': `${120 + (index % 5) * 30}ms`,
    '--color': COLORS[index % COLORS.length]
  };
});

const FIREWORKS = [
  { left: '16%', top: '24%', delay: 550 },
  { left: '84%', top: '20%', delay: 850 },
  { left: '20%', top: '76%', delay: 1200 },
  { left: '82%', top: '74%', delay: 1500 }
].map(({ left, top, delay }, burst) => ({
  position: { left, top },
  sparks: Array.from({ length: 12 }, (_, index) => ({
    '--angle': `${index * 30}deg`,
    '--delay': `${delay}ms`,
    '--color': COLORS[(burst * 2 + (index % 2)) % COLORS.length]
  }))
}));

/** Yönetim panosundaki kutlama: ışık, halkalar, konfeti ve köşe havai fişekleri. */
function Burst() {
  return <div className="os-burst" aria-hidden="true">
    <b className="os-burst-rays" />
    <b className="os-burst-flash" />
    <b className="os-burst-ring" /><b className="os-burst-ring" /><b className="os-burst-ring" />
    {CONFETTI.map((style, index) => <i key={index} className="os-confetti" style={style} />)}
    {FIREWORKS.map(({ position, sparks }, index) => <div key={index} className="os-firework" style={position}>
      {sparks.map((style, spark) => <i key={spark} style={style} />)}
    </div>)}
  </div>;
}

/** "Teşekkürler Emre A." kartı: hem başvuran ekranında hem yönetim panosunda kullanılır. */
const ThanksCard = forwardRef(function ThanksCard({ name, children, burst = false, label = 'Teşekkürler', announce = true }, ref) {
  return <div className="os-thanks" role={announce ? 'status' : undefined}>
    {burst && <Burst />}
    <div className="os-petals" aria-hidden="true">{PETALS.map((style, index) => <i key={index} style={style} />)}</div>
    <div className="os-thanks-card" ref={ref}>
      <span className="os-thanks-icon"><HeartHandshake size={38} aria-hidden="true" /></span>
      <p className="os-thanks-label">{label}</p>
      <p className="os-thanks-name">{name}</p>
      {children}
    </div>
  </div>;
});

export default ThanksCard;
