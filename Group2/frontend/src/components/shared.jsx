import React from 'react';

export const directions = { TO_CAMPUS: 'ক্যাম্পাসমুখী', FROM_CAMPUS: 'শহরমুখী' };
export const days = { Sunday: 'রবিবার', Monday: 'সোমবার', Tuesday: 'মঙ্গলবার', Wednesday: 'বুধবার', Thursday: 'বৃহস্পতিবার', Friday: 'শুক্রবার', Saturday: 'শনিবার' };
export function clock(time) {
  const [hour, minute] = time.split(':');
  return (Number(hour) % 12 || 12) + ':' + minute + (Number(hour) < 12 ? ' AM' : ' PM');
}
export function stamp(value) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year:'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(value));
}
export function Name({ bn, en }) {
  return <div className="name"><strong>{bn}</strong><small lang="en">{en.replaceAll('<->', '↔')}</small></div>;
}
export function Badge({trip}) {
  const state = trip.trip_status === 'CANCELLED' ? 'cancelled' : trip.booking_available ? 'open' : 'closed';
  return <span className={'badge ' + state}><i/>{ {open:'OPEN / বুকিং চলছে',closed:'CLOSED / বন্ধ',cancelled:'CANCELLED / বাতিল'}[state] }</span>;
}
