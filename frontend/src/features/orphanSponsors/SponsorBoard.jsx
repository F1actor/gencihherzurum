import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, Maximize, Minimize, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../../shared/context/AuthContext';
import ThanksCard from './ThanksCard';
import { BoardCredit, UnitTicker } from './BoardBranding';
import { pickAmbient, slotText } from './pickAmbient';

const POLL_MS = 4000;
const MIN_SLOTS = 12;
const slotCountFor = memberCount => Math.max(4, MIN_SLOTS - memberCount);
const AMBIENT_MEMBER_MS = 4500;
const AMBIENT_INVITE_MS = 9000; // QR kodu okutmaya yetecek süre
const ambientDelay = () => 30000 + Math.random() * 30000;

/** Kutuyu, ortadaki kartın ekrandaki yerinden kendi yuvasına uçurur. */
function flyIntoPlace(tile, from) {
  tile.scrollIntoView({ block: 'nearest' });
  if (!from || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Giriş animasyonu ölçümü bozmasın diye uçuştan önce kapatılır.
  tile.style.animation = 'none';
  const to = tile.getBoundingClientRect();
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  const scale = from.width / to.width;
  tile.animate([
    { transform: `translate(${x}px, ${y}px) scale(${scale})`, zIndex: 30, boxShadow: '0 30px 70px rgba(20, 50, 28, .35)' },
    { transform: `translate(${x * 0.35}px, ${y * 0.35 - 40}px) scale(${1 + (scale - 1) * 0.4}) rotate(-2deg)`, zIndex: 30, offset: 0.55 },
    { transform: 'translate(0, 0) scale(.95)', zIndex: 30, offset: 0.86 },
    { transform: 'none', zIndex: 30 }
  ], { duration: 950, easing: 'cubic-bezier(.4, 0, .2, 1)' });
}

/**
 * Canlı başvuru panosu. Yeni başvuran önce ekranın ortasında karşılanır,
 * sonra kartı listedeki ilk boş yere uçarak yerleşir.
 * Sunucu bu ekrana telefon ve tam soyad göndermez.
 */
export default function SponsorBoard() {
  const { fetchWithAuth } = useAuth();
  const fetchRef = useRef(fetchWithAuth);
  fetchRef.current = fetchWithAuth;

  const [members, setMembers] = useState(null);
  const [queue, setQueue] = useState([]);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState(null);
  const [ambient, setAmbient] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const boardRef = useRef(null);
  const membersRef = useRef([]);
  const queueLengthRef = useRef(0);
  const cardRef = useRef(null);
  const flightRef = useRef(null);
  const tilesRef = useRef(new Map());
  const dialogRef = useRef(null);

  const spotlight = queue[0] || null;
  queueLengthRef.current = queue.length;
  membersRef.current = members || [];
  const loaded = members !== null;

  useEffect(() => {
    let cancelled = false;
    let timer;
    let lastId = null;

    const poll = async () => {
      try {
        const response = await fetchRef.current(`/orphan-sponsors/board?afterId=${lastId ?? 0}`);
        if (!response.ok) throw new Error();
        const rows = await response.json();
        if (cancelled) return;
        setFailed(false);
        if (lastId === null) setMembers(rows);
        else if (rows.length) {
          setAmbient(null);
          setQueue(old => [...old, ...rows]);
        }
        lastId = rows.length ? rows[rows.length - 1].id : lastId ?? 0;
      } catch {
        if (!cancelled) setFailed(true);
      }
      if (!cancelled) timer = window.setTimeout(poll, POLL_MS);
    };

    poll();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, []);

  // Esc ile çıkış da yakalansın diye durum tarayıcının olayından okunur.
  useEffect(() => {
    const sync = () => setFullscreen(Boolean(boardRef.current) && document.fullscreenElement === boardRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFullscreen = () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : boardRef.current.requestFullscreen();
    change.catch(() => {});
  };

  // Karşılama süresi dolunca kartın ekrandaki yerini kaydet ve kişiyi listeye al.
  useEffect(() => {
    if (!spotlight) return undefined;
    const timer = window.setTimeout(() => {
      flightRef.current = { id: spotlight.id, from: cardRef.current?.getBoundingClientRect() };
      setMembers(old => [...old, spotlight]);
      setQueue(old => old.slice(1));
    }, queueLengthRef.current > 4 ? 1500 : 3600);
    return () => window.clearTimeout(timer);
  }, [spotlight]);

  // Yeni başvuru yokken 30-60 saniyede bir gerçek bir başvuranı ya da bir daveti öne çıkar, sonra kutusuna uçur.
  // Kartta başvuru tarihi yazar ve sayaç değişmez; önceki başvuru yenisi gibi gösterilmez.
  useEffect(() => {
    if (!loaded || spotlight || (selected && !ambient)) return undefined;
    const timer = ambient
      ? window.setTimeout(() => {
        const tile = tilesRef.current.get(ambient.member ? ambient.member.id : `slot-${ambient.slot}`);
        const from = cardRef.current?.getBoundingClientRect();
        setAmbient(null);
        if (tile) flyIntoPlace(tile, from);
      }, ambient.member ? AMBIENT_MEMBER_MS : AMBIENT_INVITE_MS)
      : window.setTimeout(() => setAmbient(pickAmbient(membersRef.current, slotCountFor(membersRef.current.length))), ambientDelay());
    return () => window.clearTimeout(timer);
  }, [loaded, spotlight, ambient, selected]);

  // Kutuyu karşılama kartının yerinden kendi yuvasına uçur.
  useLayoutEffect(() => {
    const flight = flightRef.current;
    const tile = flight && tilesRef.current.get(flight.id);
    if (!tile) return;
    flightRef.current = null;
    flyIntoPlace(tile, flight.from);
  }, [members]);

  useEffect(() => {
    if (selected) dialogRef.current?.showModal();
  }, [selected]);

  if (!members) {
    return failed
      ? <p className="os-error" role="alert">Pano yüklenemedi, yeniden deneniyor...</p>
      : <p>Başvurular yükleniyor...</p>;
  }

  // Tam ekranda yalnızca panonun içindekiler çizilir; kutlama kartları da oraya taşınır.
  const overlayRoot = fullscreen ? boardRef.current : document.body;

  return <section className="os-board" ref={boardRef}>
    {document.fullscreenEnabled && <button type="button" className="os-fullscreen" onClick={toggleFullscreen} aria-label={fullscreen ? 'Tam ekrandan çık' : 'Tam ekran'}>
      {fullscreen ? <Minimize size={18} aria-hidden="true" /> : <Maximize size={18} aria-hidden="true" />}
      <span>{fullscreen ? 'Çık' : 'Tam ekran'}</span>
    </button>}
    <BoardCredit />
    <header className="os-board-header">
      <div><h2>Başvurunuz için teşekkür ederiz</h2><p>Yeni başvurular buraya kendiliğinden eklenir.</p></div>
      <div className="os-board-count"><strong key={members.length}>{members.length}</strong><span>sponsor adayı</span></div>
    </header>
    {failed && <p className="os-board-offline" role="status"><RefreshCw size={14} aria-hidden="true" /> Bağlantı kesildi, yeniden deneniyor...</p>}
    <div className="os-grid">
      {members.map((member, index) => <button
        key={member.id}
        type="button"
        className="os-tile"
        data-tone={member.id % 5}
        style={{ '--enter-delay': `${Math.min(index, 24) * 45}ms` }}
        ref={element => { if (element) tilesRef.current.set(member.id, element); else tilesRef.current.delete(member.id); }}
        onClick={() => setSelected(member)}
      ><span>{member.displayName}</span></button>)}
      {Array.from({ length: slotCountFor(members.length) }, (_, index) => <div key={`slot-${index}`} className="os-slot" aria-hidden="true" ref={element => { if (element) tilesRef.current.set(`slot-${index}`, element); else tilesRef.current.delete(`slot-${index}`); }}>{slotText(index)}</div>)}
    </div>
    <UnitTicker />

    {spotlight && createPortal(<div className="os-spotlight"><ThanksCard key={spotlight.id} ref={cardRef} burst name={spotlight.displayName} /></div>, overlayRoot)}

    {ambient && !spotlight && createPortal(<div className="os-spotlight">
      {ambient.member
        ? <ThanksCard ref={cardRef} burst announce={false} label="Aramızda" name={ambient.member.displayName}>
          <p className="os-thanks-text">{ambient.member.district}, {ambient.member.city}<br />{new Date(ambient.member.createdAt).toLocaleDateString('tr-TR', { dateStyle: 'long' })} tarihinde başvurdu</p>
        </ThanksCard>
        : <ThanksCard ref={cardRef} burst announce={false} label={ambient.invite} name={slotText(ambient.slot)}>
          <img className="os-invite-qr" src="/yetim-sponsoru-qr.svg" width="150" height="150" alt="Yetim sponsoru başvuru formunun QR kodu" />
          <p className="os-thanks-text">Başvurmak için QR kodu telefonunla okut.</p>
        </ThanksCard>}
    </div>, overlayRoot)}

    {selected && <dialog ref={dialogRef} className="os-dialog" onClose={() => setSelected(null)} onClick={event => { if (event.target === dialogRef.current) dialogRef.current.close(); }} aria-labelledby="os-dialog-name">
      <div>
        <button type="button" className="os-dialog-close" aria-label="Pencereyi kapat" onClick={() => dialogRef.current.close()}><X size={20} /></button>
        <span className="os-dialog-pin"><MapPin size={26} aria-hidden="true" /></span>
        <h3 id="os-dialog-name">{selected.displayName}</h3>
        <dl>
          <div><dt>İl</dt><dd>{selected.city}</dd></div>
          <div><dt>İlçe</dt><dd>{selected.district}</dd></div>
          <div><dt>Başvuru tarihi</dt><dd>{new Date(selected.createdAt).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' })}</dd></div>
        </dl>
      </div>
    </dialog>}
  </section>;
}
