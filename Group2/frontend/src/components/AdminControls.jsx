import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Shuffle, X } from 'lucide-react';
import { api, errorMessage } from '../services/api';
import { Name, clock, stamp } from './shared';

function Switch({on, disabled, label, onClick}) {
  return <button className="switch" type="button" role="switch" aria-checked={Boolean(on)} aria-label={label} disabled={disabled} onClick={onClick}><span/><b>{on ? 'On' : 'Off'}</b></button>;
}
function Editor({mode, trip, trips, close, saved}) {
  const ref = useRef(null);
  const [opening,setOpening] = useState(trip.booking_open_at.slice(0,19));
  const [closing,setClosing] = useState(trip.booking_close_at.slice(0,19));
  const [target,setTarget] = useState('');
  const [reason,setReason] = useState('');
  const [busy,setBusy] = useState(false), [error,setError] = useState('');
  const windowMode = mode === 'window';
  const targets = trips.filter(t=>t.trip_id !== trip.trip_id && t.trip_status === 'SCHEDULED');
  const eligible = t => t.remaining_seats >= trip.booked_seats;
  useEffect(() => { const dialog = ref.current; dialog.showModal(); return () => dialog.close(); }, []);
  async function submit(e) {
    e.preventDefault(); setError('');
    if (windowMode && new Date(closing) <= new Date(opening)) return setError('Closing time must follow opening time.');
    setBusy(true);
    try {
      if (windowMode) await api.patch('/trips/'+trip.trip_id+'/window',{booking_open_at:opening,booking_close_at:closing});
      else await api.post('/trips/'+trip.trip_id+'/cancel-reassign',{target_trip_id:Number(target),reason:reason.trim()});
      saved(windowMode ? 'Booking window updated.' : 'Trip cancelled and riders reassigned.');
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault(); if(!busy) close();}}><form onSubmit={submit}>
    <div className="dialog-head"><h3 id="dialog-title">{windowMode ? 'Edit booking window' : 'Cancel & Reassign'}</h3><button type="button" aria-label="Close" disabled={busy} onClick={close}><X size={19}/></button></div>
    <p>{trip.bus_name_bn} · Trip #{trip.trip_id} · {clock(trip.departure_time)}</p>
    {windowMode ? <><label>Booking opens<input required type="datetime-local" step="1" value={opening} onChange={e=>setOpening(e.target.value)}/></label><label>Booking closes<input required type="datetime-local" step="1" value={closing} onChange={e=>setClosing(e.target.value)}/></label></> : <>
      <label>Target trip · {trip.booked_seats} seats needed<select required value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choose a scheduled trip</option>{targets.map(t=><option key={t.trip_id} disabled={!eligible(t)} value={t.trip_id}>#{t.trip_id} · {t.bus_name_bn} · {clock(t.departure_time)} · {t.remaining_seats} seats left</option>)}</select></label>
      {!targets.some(eligible) && <p className="warning">No scheduled trip has enough remaining seats for these riders.</p>}
      <label>Reason<textarea required value={reason} onChange={e=>setReason(e.target.value)} rows="3"/></label></>}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions"><button type="button" disabled={busy} onClick={close}>Back</button><button className="primary" disabled={busy || (!windowMode && (!reason.trim() || !targets.some(t=>String(t.trip_id)===target && eligible(t))))}>{busy ? 'Saving…' : windowMode ? 'Save window' : 'Confirm reassignment'}</button></div>
  </form></dialog>;
}
export default function AdminControls({routes,trips,logs,refresh,notify}) {
  const [editor,setEditor] = useState(null), [busy,setBusy] = useState(false), [error,setError] = useState('');
  async function toggle(path) {
    setBusy(true); setError('');
    try { const {data} = await api.patch(path); refresh(); notify('Booking switch turned ' + ((data.is_booking_enabled ?? data.is_booking_open) ? 'on.' : 'off.')); }
    catch(err){ setError(errorMessage(err)); }
    finally { setBusy(false); }
  }
  return <>{error && <p className="error" role="alert">{error}</p>}
    <h3 className="section-title">রুট নিয়ন্ত্রণ <small>/ Route controls</small></h3><div className="route-grid">{routes.map(r=><div className="card route-card" key={r.route_id}><div><span className="bus-id">{r.route_code}</span><Switch on={r.is_booking_enabled} disabled={busy} label={'Toggle '+r.route_code} onClick={()=>toggle('/routes/'+r.route_id+'/toggle')}/></div><Name bn={r.route_name_bn} en={r.route_name_en}/></div>)}</div>
    <h3 className="section-title">ট্রিপ ব্যবস্থাপনা <small>/ Trip management</small></h3><div className="table-wrap card"><table><thead><tr>{['Trip / Bus','Route','Departure','Booking switch','Booking window','Actions'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{trips.map(t=>{
      const active = t.trip_status === 'SCHEDULED';
      return <tr key={t.trip_id}><td><span className="meta">#{t.trip_id} · {t.bus_number}</span><Name bn={t.bus_name_bn} en={t.bus_name_en}/></td><td><Name bn={t.route_name_bn} en={t.route_name_en}/></td><td>{clock(t.departure_time)}<small>{t.trip_date}</small></td><td><Switch on={t.is_booking_open} disabled={busy||!active} label={'Toggle trip '+t.trip_id} onClick={()=>toggle('/trips/'+t.trip_id+'/toggle')}/><small>{t.trip_status}</small></td><td><small>{stamp(t.booking_open_at)}</small><small>to {stamp(t.booking_close_at)}</small></td><td>{active && <div className="row-actions"><button onClick={()=>setEditor({mode:'window',trip:t})}><CalendarClock size={15}/>Edit window</button><button onClick={()=>setEditor({mode:'cancel',trip:t})}><Shuffle size={15}/>Cancel &amp; Reassign</button></div>}</td></tr>;
    })}</tbody></table></div>
    <h3 className="section-title">পুনর্বণ্টন রেকর্ড <small>/ Reassignment audit log</small></h3><div className="table-wrap card"><table><thead><tr>{['Date','Cancelled trip','Target trip','Riders','Reason'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{logs.map(a=><tr key={a.reassignment_id}><td>{stamp(a.reassigned_at)}</td>{['source','target'].map(side=><td key={side}><small>#{side==='source'?a.cancelled_trip_id:a.target_trip_id} · {a[side+'_bus_number']}</small><Name bn={a[side+'_bus_name_bn']} en={a[side+'_bus_name_en']}/><small>{a[side+'_route_name_bn']}</small><small>{a[side+'_route_name_en']}</small></td>)}<td>{a.reassigned_riders_count}</td><td>{a.reason || '—'}</td></tr>)}</tbody></table>{!logs.length && <p className="empty">No reassignments yet.</p>}</div>
    {editor && <Editor {...editor} trips={trips} close={()=>setEditor(null)} saved={message=>{setEditor(null);refresh();notify(message);}}/>}</>;
}
