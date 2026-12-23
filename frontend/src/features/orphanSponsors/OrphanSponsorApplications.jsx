import React, { useState } from 'react';
import { LayoutGrid, ListChecks } from 'lucide-react';
import SponsorBoard from './SponsorBoard';
import SponsorTracking from './SponsorTracking';
import './orphanSponsors.css';

export default function OrphanSponsorApplications() {
  const [view, setView] = useState('board');
  return <div>
    <div className="os-views">
      <button type="button" className={`btn ${view === 'board' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={view === 'board'} onClick={() => setView('board')}><LayoutGrid size={16} /> Başvuru Panosu</button>
      <button type="button" className={`btn ${view === 'tracking' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={view === 'tracking'} onClick={() => setView('tracking')}><ListChecks size={16} /> Takip ve İletişim</button>
    </div>
    {view === 'board' ? <SponsorBoard /> : <SponsorTracking />}
  </div>;
}
