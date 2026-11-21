import React, { useState, useEffect, useCallback } from 'react';
import { BusFront, UsersRound, SlidersHorizontal, RotateCw, CalendarDays } from 'lucide-react';
import { api, errorMessage } from './services/api';
import RiderSchedule from './components/RiderSchedule';
import AdminControls from './components/AdminControls';

export default function App() {
  const [admin, setAdmin] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    let active = true;
    let timer;
    async function read() {
      try {
        const [routes, trips, logs] = await Promise.all([api.get('/routes'), api.get('/trips'), admin ? api.get('/reassignments') : {data:[]}]);
        if (active) { setData({routes:routes.data, trips:trips.data, logs:logs.data, admin}); setError(''); }
      } catch (err) { if (active) setError(errorMessage(err)); }
      finally { if (active) timer = setTimeout(read, 15000); }
    }
    read();
    return () => { active = false; clearTimeout(timer); };
  }, [admin,revision]);
  useEffect(() => {
    document.title = 'CoU Bus • ' + (admin ? 'অ্যাডমিন কন্ট্রোল' : 'যাত্রী পোর্টাল');
  }, [admin]);
  useEffect(() => {
    if (notice) { const timer = setTimeout(() => setNotice(''), 4500); return () => clearTimeout(timer); }
  }, [notice]);
  return <>
    <header><div className="wrap brand"><span className="logo"><BusFront size={29}/></span><div><h1>কুমিল্লা বিশ্ববিদ্যালয় বাস সিট বরাদ্দ সিস্টেম</h1><small>(Group 2: Bus, Route &amp; Trip Management)</small></div></div></header>
    <nav><div className="wrap tabs">{[[false,UsersRound,'যাত্রী পোর্টাল','Rider View'],[true,SlidersHorizontal,'অ্যাডমিন কন্ট্রোল','Admin Portal']].map(([tab,Icon,bn,en]) => <button key={en} className={tab === admin ? 'selected' : ''} aria-pressed={tab === admin} onClick={() => setAdmin(tab)}><Icon size={18}/>{bn}<small>{en}</small></button>)}</div></nav>
    <main className="wrap"><div className="page-title"><div><p className="eyebrow">{admin ? 'ADMIN PORTAL' : 'RIDER VIEW'}</p><h2>{admin ? 'পরিবহন ব্যবস্থাপনা' : 'বাসের সময়সূচি'}</h2></div><div className="today"><CalendarDays size={17}/>{new Intl.DateTimeFormat('en-GB',{weekday:'short', day:'numeric',month:'short',year:'numeric'}).format(new Date())}</div></div>
      {error && <div role="alert" className="error">{error} <button onClick={refresh}><RotateCw size={15}/> Retry</button></div>}
      {data?.admin === admin ? admin ? <AdminControls {...data} refresh={refresh} notify={setNotice}/> : <RiderSchedule {...data}/> : !error && <p role="status">Loading schedule…</p>}
    </main>{notice && <div className="toast" role="status">{notice}</div>}
  </>;
}
