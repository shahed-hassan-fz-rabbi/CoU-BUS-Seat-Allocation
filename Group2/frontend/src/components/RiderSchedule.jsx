import React, { useState } from 'react';
import { BusFront, Clock3, Route, Search, Armchair, SlidersHorizontal } from 'lucide-react';
import { directions, days, clock, stamp, Badge, Name } from './shared';

function TripCard({t}) {
  return <article className="card trip"><div className="card-head"><span className="bus-id"><BusFront size={16}/>{t.bus_number}</span><Badge trip={t}/></div>
    <div className="trip-body"><Name bn={t.bus_name_bn} en={t.bus_name_en}/>
      <div className="route-line"><Route size={19}/><Name bn={t.route_name_bn} en={t.route_name_en}/></div>
      <div className="departure"><div><span className="caption"><Clock3 size={14}/> প্রস্থান / Departure</span><b>{clock(t.departure_time)}</b></div><div className="day">{directions[t.direction]}<small>{days[t.day_of_week] || t.day_of_week} · {t.trip_date}</small></div></div>
      <div className="seats"><div><span className="caption"><Armchair size={15}/> {t.booked_seats} / {t.total_seats} booked</span><strong>{t.remaining_seats} seats left</strong></div><progress value={t.booked_seats} max={t.total_seats} aria-label="Booked seats"/></div>
    </div><div className="cutoffs"><span>Opens <b>{stamp(t.booking_open_at)}</b></span><span>Closes <b>{stamp(t.booking_close_at)}</b></span></div></article>;
}
export default function RiderSchedule({trips, routes}) {
  const [route,setRoute] = useState(''), [dir,setDir] = useState(''), [day,setDay] = useState(''), [search,setSearch] = useState('');
  const visible = trips.filter(t => (!route || String(t.route_id) === route) && (!dir || t.direction === dir) && (!day || t.day_of_week === day) && [t.bus_number,t.bus_name_bn,t.bus_name_en,t.route_name_bn,t.route_name_en,t.route_code].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  function clear(){ setRoute(''); setDir(''); setDay(''); setSearch(''); }
  return <><section className="filters card"><div className="section-label"><SlidersHorizontal size={18}/><h3>ট্রিপ ফিল্টার</h3></div><div className="filter-grid">
    <label>রুট / Route<select value={route} onChange={e=>setRoute(e.target.value)}><option value="">সব রুট / All routes</option>{routes.map(r=><option key={r.route_id} value={r.route_id}>{r.route_name_bn}</option>)}</select></label>
    <label>দিক / Direction<select value={dir} onChange={e=>setDir(e.target.value)}><option value="">সব দিক / All</option>{Object.entries(directions).map(([k,v])=><option key={k} value={k}>{v} / {k}</option>)}</select></label>
    <label>দিন / Day<select value={day} onChange={e=>setDay(e.target.value)}><option value="">সব দিন / All days</option>{Object.entries(days).map(([k,v])=><option key={k} value={k}>{v} / {k}</option>)}</select></label>
    <label>অনুসন্ধান / Search<div className="search"><Search size={16}/><input type="search" placeholder="Bus or route" value={search} onChange={e=>setSearch(e.target.value)}/></div></label></div></section>
    <div className="list-heading"><h3>ট্রিপ তালিকা <small>/ Trip board</small></h3><span>{visible.length} trips</span></div>
    {visible.length ? <div className="trip-grid">{visible.map(t=><TripCard key={t.trip_id} t={t}/>)}</div> : <div className="card empty">No trips match these filters. <button onClick={clear}>Clear filters</button></div>}</>;
}
