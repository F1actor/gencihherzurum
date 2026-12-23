import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../shared/context/AuthContext';

const labels = { NEW: 'Yeni', CALLED: 'Arandı', POSITIVE: 'Olumlu', NEGATIVE: 'Olumsuz' };

export default function SponsorTracking() {
  const { fetchWithAuth } = useAuth();
  const [applications, setApplications] = useState([]);
  const [status, setStatus] = useState('loading');
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setStatus('loading');
    try {
      const response = await fetchWithAuth('/orphan-sponsors');
      if (!response.ok) throw new Error();
      setApplications(await response.json());
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  };

  useEffect(() => { load(); }, []);

  const request = async (id, options) => {
    setError('');
    try {
      const response = await fetchWithAuth(`/orphan-sponsors/${id}`, options);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      return true;
    } catch (requestError) {
      setError(requestError.message || 'İşlem tamamlanamadı.');
      return false;
    }
  };

  const changeStatus = async (id, applicationStatus) => {
    if (await request(id, { method: 'PATCH', body: JSON.stringify({ status: applicationStatus }) })) {
      setApplications(old => old.map(item => (item.id === id ? { ...item, applicationStatus } : item)));
    }
  };

  const saveNote = async (item, note) => {
    if (note.trim() === (item.statusNote || '')) return;
    if (await request(item.id, { method: 'PATCH', body: JSON.stringify({ note }) })) {
      setApplications(old => old.map(row => (row.id === item.id ? { ...row, statusNote: note.trim() } : row)));
    }
  };

  const remove = async item => {
    if (!window.confirm(`${item.fullName} adlı kişinin başvurusunu silmek istiyor musunuz?`)) return;
    if (await request(item.id, { method: 'DELETE' })) setApplications(old => old.filter(row => row.id !== item.id));
  };

  const needle = search.trim().toLocaleLowerCase('tr-TR');
  const visible = applications.filter(item => (filter === 'ALL' || item.applicationStatus === filter)
    && (!needle || `${item.fullName} ${item.phoneNumber} ${item.city} ${item.district}`.toLocaleLowerCase('tr-TR').includes(needle)));

  const excel = async () => {
    const XLSX = await import('xlsx');
    const rows = visible.map(item => ({ 'Ad soyad': item.fullName, Telefon: item.phoneNumber, İl: item.city, İlçe: item.district, Durum: labels[item.applicationStatus], Not: item.statusNote || '', 'Başvuru tarihi': new Date(item.createdAt).toLocaleString('tr-TR') }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), 'Yetim sponsor başvuruları');
    XLSX.writeFile(book, 'yetim-sponsor-basvurulari.xlsx');
  };

  if (status === 'loading') return <p>Başvurular yükleniyor...</p>;
  if (status === 'error') return <button className="btn btn-secondary" onClick={load}><RefreshCw size={16} /> Başvurular yüklenemedi, tekrar dene</button>;

  return <div className="os-tracking">
    <div className="os-toolbar">
      <input className="form-control" type="search" aria-label="Başvurularda ara" placeholder="Ad, telefon, il veya ilçe ara" value={search} onChange={event => setSearch(event.target.value)} />
      <select className="form-control" aria-label="Duruma göre filtrele" value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="ALL">Tüm durumlar ({applications.length})</option>
        {Object.entries(labels).map(([value, text]) => <option key={value} value={value}>{text} ({applications.filter(item => item.applicationStatus === value).length})</option>)}
      </select>
      <button className="btn btn-secondary" onClick={load}><RefreshCw size={16} /> Yenile</button>
      <button className="btn btn-secondary" onClick={excel} disabled={!visible.length}><Download size={16} /> Excel</button>
    </div>
    {error && <p className="os-error" role="alert">{error}</p>}
    {!visible.length ? <p>{applications.length ? 'Aramanızla eşleşen başvuru yok.' : 'Henüz yetim sponsor başvurusu yok.'}</p> : <div className="os-table-wrap"><table>
      <thead><tr><th>Ad soyad</th><th>Telefon</th><th>İl / İlçe</th><th>Başvuru</th><th>Durum</th><th>Not</th><th><span className="os-sr">İşlem</span></th></tr></thead>
      <tbody>{visible.map(item => <tr key={item.id}>
        <td><strong>{item.fullName}</strong></td>
        <td><a href={`tel:${item.phoneNumber.replace(/\D/g, '')}`}>{item.phoneNumber}</a></td>
        <td>{item.city} / {item.district}</td>
        <td>{new Date(item.createdAt).toLocaleDateString('tr-TR')}</td>
        <td><select className="form-control" aria-label={`${item.fullName} durumu`} value={item.applicationStatus} onChange={event => changeStatus(item.id, event.target.value)}>{Object.entries(labels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></td>
        <td><input className="form-control" aria-label={`${item.fullName} notu`} placeholder="Görüşme notu" maxLength={1000} defaultValue={item.statusNote || ''} onBlur={event => saveNote(item, event.target.value)} /></td>
        <td><button className="btn btn-secondary" aria-label={`${item.fullName} başvurusunu sil`} title="Sil" onClick={() => remove(item)}><Trash2 size={16} /></button></td>
      </tr>)}</tbody>
    </table></div>}
  </div>;
}
