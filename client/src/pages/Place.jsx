import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import MapView from '../components/MapView.jsx';
import { fetchPlaces, fetchFeedback, postFeedback, putPlace, deletePlace } from '../api.js';

export default function Place(){
  const { id } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [fb, setFb] = useState({ up:0, down:0 });
  const [route, setRoute] = useState(null);
  const [start, setStart] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(()=>{ fetchPlaces().then(setData); },[]);
  const place = useMemo(()=> data?.places.find(p=>p.id===id), [data, id]);
  useEffect(()=>{ if(place){ fetchFeedback(place.id).then(setFb); setForm({
    name: place.name,
    category: place.category,
    lat: place.lat,
    lng: place.lng,
    accessibility: { ...place.accessibility },
    hints: place.hints || []
  }); setErrors({}); } }, [place]);

  if (!place) return (
    <div style={{ padding:16 }}>
      <button onClick={()=>nav(-1)} style={btnSecondary}>← Back</button>
      <p>Loading…</p>
    </div>
  );

  const shell = { border:'#252b33', panel:'#0f141a', text:'#e6edf3', muted:'#9fb3c8', danger:'#ff9f9a' };

  function speak(text){
    if (!('speechSynthesis' in window)) return; const u = new SpeechSynthesisUtterance(text); u.rate=1; u.pitch=1; u.lang='en-US'; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
  }

  function startRoute(){
    const from = start || [ (data.center.lat), (data.center.lng) ];
    setRoute({ from, to:[place.lat, place.lng] });
    speak(`Starting route to ${place.name}. Use accessible entrance hints when available.`);
  }

  function setStartFromGPS(){
    if (!navigator.geolocation) return alert('Geolocation not supported');
    navigator.geolocation.getCurrentPosition(pos => {
      const s = [pos.coords.latitude, pos.coords.longitude];
      setStart(s);
      setRoute({ from:s, to:[place.lat, place.lng] });
      speak('Start location set to your current position.');
    }, () => alert('Location permission denied; using default center'));
  }

  async function vote(ok){
    const { up, down } = await postFeedback(place.id, ok ? 'up' : 'down');
    setFb({ up, down });
  }

  function isNum(x){ return x !== '' && !Number.isNaN(Number(x)); }
  function inRange(n, min, max){ const v = Number(n); return !Number.isNaN(v) && v >= min && v <= max; }
  function validate(current=form){
    const e = {};
    if (!current.name) e.name = 'Name is required';
    if (!isNum(current.lat) || !isNum(current.lng)) e.latlng = 'Enter valid coordinates';
    const a = current.accessibility || {};
    if (a.door_width_in !== undefined && a.door_width_in !== '' && !inRange(a.door_width_in, 24, 72)) e.door_width_in = 'Door width must be 24–72 inches';
    if (a.ramp_slope !== undefined && a.ramp_slope !== '' && !inRange(a.ramp_slope, 0, 20)) e.ramp_slope = 'Ramp slope must be 0–20%';
    return e;
  }

  async function saveEdit(){
    const eMap = validate(form); setErrors(eMap); if (Object.keys(eMap).length) return;
    await putPlace(place.id, { ...form });
    const next = await fetchPlaces(); setData(next); setEditing(false); setErrors({});
  }

  async function remove(){
    if (!confirm('Delete this place? This cannot be undone.')) return;
    await deletePlace(place.id);
    nav('/');
  }

  return (
    <div style={{ display:'grid', gridTemplateColumns:'420px 1fr', height:'calc(100vh - 57px)' }}>
      <aside style={{ background:'#161b22', borderRight:`1px solid ${shell.border}`, padding:16, overflow:'auto' }}>
        <button onClick={()=>nav(-1)} style={btnSecondary}>← Back</button>
        {!editing ? (
          <>
            <h2 style={{ margin:'12px 0 4px', fontSize:18 }}>{place.name}</h2>
            <div style={{ color:shell.muted, fontSize:13 }}>{place.category} • {place.distance}</div>
            <div style={{ color:shell.muted, fontSize:13, marginTop:6 }}>{place.accessibility.notes}</div>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap', margin:'8px 0' }}>
              <span style={chip}>{place.accessibility.entrance_step_free? '✅ Step-free entrance':'❌ Step-free entrance'}</span>
              <span style={chip}>{place.accessibility.elevator_available? '✅ Elevator':'❌ Elevator'}</span>
              <span style={chip}>{place.accessibility.restroom_accessible? '✅ Accessible restroom':'❌ Accessible restroom'}</span>
              {place.accessibility.door_width_in && <span style={chip}>🚪 Door {place.accessibility.door_width_in}"</span>}
              {place.accessibility.ramp_slope && <span style={chip}>↗ Ramp {place.accessibility.ramp_slope}%</span>}
            </div>
            <div style={{ color:shell.muted, fontSize:13, marginTop:6 }}>Verifications: {place.verification_count + fb.up} 👍 / {fb.down} 👎</div>
            <div style={{ display:'flex', gap:8, marginTop:12, flexWrap:'wrap' }}>
              <button style={btnPrimary} onClick={startRoute}>Get Accessible Directions</button>
              <button style={btnSecondary} onClick={setStartFromGPS}>Set Start = My Location</button>
              <button style={btnPrimary} onClick={()=>vote(true)}>Arrived 👍</button>
              <button style={btnSecondary} onClick={()=>vote(false)}>Not as described 👎</button>
              <button style={btnSecondary} onClick={()=>setEditing(true)}>Edit</button>
              <button style={{ ...btnSecondary, border:'1px solid #e5534b55', color:'#ff9f9a' }} onClick={remove}>Delete</button>
            </div>
          </>
        ) : (
          <>
            <h2 style={{ margin:'12px 0 4px', fontSize:18 }}>Edit Place</h2>
            <div style={{ display:'grid', gap:8 }}>
              <label>Name
                <input value={form.name||''} onChange={e=>setForm(f=>{ const next={ ...f, name:e.target.value }; setErrors(validate(next)); return next; })} style={inputStyle(errors.name)} aria-invalid={!!errors.name} aria-describedby={errors.name? 'err-name':undefined} />
                {errors.name && <div id="err-name" style={{ color:shell.danger, fontSize:12 }}>{errors.name}</div>}
              </label>
              <label>Category<select value={form.category||'Restaurant'} onChange={e=>setForm(f=>({ ...f, category:e.target.value }))} style={inputBase}>
                <option value="Restaurant">Restaurant</option>
                <option value="Hotel">Hotel</option>
                <option value="Museum">Museum</option>
                <option value="Hospital">Hospital</option>
                <option value="Pharmacy">Pharmacy</option>
                <option value="Government Office">Government Office</option>
                <option value="Transit Station">Transit Station</option>
                <option value="Supermarket">Supermarket</option>
                <option value="Library">Library</option>
                <option value="School">School</option>
                <option value="University">University</option>
              </select></label>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                <label>Lat
                  <input value={form.lat} onChange={e=>setForm(f=>{ const next={ ...f, lat:e.target.value }; setErrors(validate(next)); return next; })} style={inputStyle(errors.latlng)} aria-invalid={!!errors.latlng} aria-describedby={errors.latlng? 'err-latlng':undefined} />
                </label>
                <label>Lng
                  <input value={form.lng} onChange={e=>setForm(f=>{ const next={ ...f, lng:e.target.value }; setErrors(validate(next)); return next; })} style={inputStyle(errors.latlng)} aria-invalid={!!errors.latlng} aria-describedby={errors.latlng? 'err-latlng':undefined} />
                </label>
              </div>
              {errors.latlng && <div id="err-latlng" style={{ color:shell.danger, fontSize:12 }}>{errors.latlng}</div>}
              <fieldset style={{ border:`1px solid ${shell.border}`, borderRadius:8, padding:8 }}>
                <legend>Accessibility</legend>
                <label style={{ display:'block', marginBottom:6 }}><input type="checkbox" checked={!!form.accessibility?.entrance_step_free} onChange={e=>setForm(f=>({ ...f, accessibility:{ ...f.accessibility, entrance_step_free: e.target.checked } }))}/> Step-free entrance</label>
                <label style={{ display:'block', marginBottom:6 }}><input type="checkbox" checked={!!form.accessibility?.elevator_available} onChange={e=>setForm(f=>({ ...f, accessibility:{ ...f.accessibility, elevator_available: e.target.checked } }))}/> Elevator available</label>
                <label style={{ display:'block' }}><input type="checkbox" checked={!!form.accessibility?.restroom_accessible} onChange={e=>setForm(f=>({ ...f, accessibility:{ ...f.accessibility, restroom_accessible: e.target.checked } }))}/> Accessible restroom</label>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginTop:8 }}>
                  <label>Door width (in)
                    <input value={form.accessibility?.door_width_in||''} onChange={e=>setForm(f=>{ const next={ ...f, accessibility:{ ...f.accessibility, door_width_in:e.target.value } }; setErrors(validate(next)); return next; })} style={inputStyle(errors.door_width_in)} aria-invalid={!!errors.door_width_in} aria-describedby={errors.door_width_in? 'err-door':undefined} placeholder="e.g., 36" />
                    {errors.door_width_in && <div id="err-door" style={{ color:shell.danger, fontSize:12 }}>{errors.door_width_in}</div>}
                  </label>
                  <label>Ramp slope %
                    <input value={form.accessibility?.ramp_slope||''} onChange={e=>setForm(f=>{ const next={ ...f, accessibility:{ ...f.accessibility, ramp_slope:e.target.value } }; setErrors(validate(next)); return next; })} style={inputStyle(errors.ramp_slope)} aria-invalid={!!errors.ramp_slope} aria-describedby={errors.ramp_slope? 'err-slope':undefined} placeholder="0–20" />
                    {errors.ramp_slope && <div id="err-slope" style={{ color:shell.danger, fontSize:12 }}>{errors.ramp_slope}</div>}
                  </label>
                </div>
                <label style={{ display:'block', marginTop:8 }}>Notes<textarea value={form.accessibility?.notes||''} onChange={e=>setForm(f=>({ ...f, accessibility:{ ...f.accessibility, notes:e.target.value } }))} style={{ ...inputBase, minHeight:70 }} /></label>
              </fieldset>
              <div style={{ display:'flex', gap:8, marginTop:8 }}>
                <button style={btnPrimary} onClick={saveEdit}>Save</button>
                <button style={btnSecondary} onClick={()=>{ setEditing(false); setErrors({}); }}>Cancel</button>
              </div>
            </div>
          </>
        )}
      </aside>

      <main>
        <MapView center={data.center} places={[place]} fitTo={route ? [route.from, route.to] : null} route={route} hints={place.hints} />
      </main>
    </div>
  );
}

const btnPrimary = { padding:'10px 12px', borderRadius:10, border:'1px solid #2ea04355', background:'#2ea043', color:'#07130a', fontWeight:700, cursor:'pointer' };
const btnSecondary = { padding:'10px 12px', borderRadius:10, border:'1px solid #444', background:'transparent', color:'#e6edf3', cursor:'pointer' };
const chip = { fontSize:11, border:'1px solid #2d333b', padding:'3px 6px', borderRadius:6 };
const inputBase = { width:'100%', padding:'10px 12px', borderRadius:8, border:'1px solid #252b33', background:'#0b0f14', color:'#e6edf3' };
const inputStyle = (err) => ({ ...inputBase, borderColor: err ? '#e5534b55' : '#252b33', boxShadow: err ? '0 0 0 3px rgba(229,83,75,.2)' : 'none' });
