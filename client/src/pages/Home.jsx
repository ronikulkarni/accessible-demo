import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MapView from '../components/MapView.jsx';
import Filters from '../components/Filters.jsx';
import CategoryFilterBar from '../components/CategoryFilterBar.jsx';
import { getCategoryByType } from '../data/categories';
import { fetchPlaces, postPlace, requestOtp, searchPlaces } from '../api.js';

export default function Home(){
  const [data, setData] = useState({ center: { lat: 40.7549, lng: -73.984 }, places: [] });
  const [filters, setFilters] = useState({ entrance:true, elev:true, rest:true });
  const [catFilter, setCatFilter] = useState({ priorities: [1,2,3], types: [] });
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [draftPoint, setDraftPoint] = useState(null);
  const [form, setForm] = useState({
    email:'', otpCode:'', name:'', category:'Restaurant', lat:'', lng:'',
    entrance:true, elev:true, rest:true, notes:'', hintText:'', door_width_in:'', ramp_slope:''
  });
  const [errors, setErrors] = useState({});
  const nav = useNavigate();

  useEffect(() => { fetchPlaces().then(setData); }, []);

  const filtered = useMemo(() => data.places.filter(p => {
    // accessibility toggles
    const a = p.accessibility;
    if (filters.entrance && !a.entrance_step_free) return false;
    if (filters.elev && !a.elevator_available) return false;
    if (filters.rest && !a.restroom_accessible) return false;

    // category filters
    const cat = getCategoryByType(p.category) || getCategoryByType(p.category?.toLowerCase());
    const priorityOk = catFilter.priorities.includes(cat?.priority || 99);
    const typeOk = catFilter.types.length === 0 || catFilter.types.includes(p.category);
    return priorityOk && typeOk;
  }), [data, filters, catFilter]);

  const shell = { border:'#252b33', panel:'#0f141a', text:'#e6edf3', muted:'#9fb3c8', danger:'#ff9f9a' };

  // simple but robust email check
  function isEmail(x){ return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(x).trim()); }
  function isNum(x){ return x !== '' && !Number.isNaN(Number(x)); }
  function inRange(n, min, max){ const v = Number(n); return !Number.isNaN(v) && v >= min && v <= max; }

  function validate(current=form){
    const e = {};
    if (!current.email) e.email = 'Email is required';
    else if (!isEmail(current.email)) e.email = 'Enter a valid email';
    if (!current.otpCode) e.otpCode = 'OTP code is required';

    if (!current.name) e.name = 'Name is required';
    if (!isNum(current.lat) || !isNum(current.lng)) e.latlng = 'Click the map to set coordinates';

    if (current.door_width_in !== '' && !inRange(current.door_width_in, 24, 72)) e.door_width_in = 'Door width must be 24–72 inches';
    if (current.ramp_slope !== '' && !inRange(current.ramp_slope, 0, 20)) e.ramp_slope = 'Ramp slope must be 0–20%';
    return e;
  }

  function onChange(field, value){
    setForm(f=>{ const next = { ...f, [field]: value }; setErrors(validate(next)); return next; });
  }

  async function handleSearch() {
    const q = (search || '').trim();
    if (!q) {
      // empty query → show all
      const dataAll = await fetchPlaces();
      setData(dataAll);
      return;
    }
    try {
      const { places } = await searchPlaces(q);   // name/category/notes on server
      if (places.length > 0) {
        // show hits and recenter on first
        setData(d => ({ ...d, places }));
        const first = places[0];
        setData(d => ({ ...d, center: { lat: first.lat, lng: first.lng } }));
      } else {
        alert('No matching places yet. Try another keyword or add a place.');
      }
    } catch (e) {
      console.error(e);
      alert('Search failed. Is the API running on http://localhost:5175?');
    }
  }

  async function getCode(){
    // only validate email for OTP request
    const email = (form.email || '').trim();
    if (!email || !isEmail(email)) {
      setErrors(prev => ({ ...prev, email: 'Enter a valid email to get a code' }));
      return;
    }
    try {
      const r = await requestOtp(email);
      alert(r.message + '\n(Check the API server console for the 6-digit demo code.)');
    } catch (err) {
      console.error(err);
      alert('Could not request OTP. Is the API running on http://localhost:5175?');
    }
  }

  async function submitPlace(e){
    e.preventDefault();
    const eMap = validate(form); setErrors(eMap);
    if (Object.keys(eMap).length) return;

    const payload = {
      email: form.email,
      otpCode: form.otpCode,
      name: form.name,
      category: form.category,
      lat: Number(form.lat),
      lng: Number(form.lng),
      accessibility: {
        entrance_step_free: !!form.entrance,
        elevator_available: !!form.elev,
        restroom_accessible: !!form.rest,
        notes: form.notes || '',
        door_width_in: form.door_width_in ? Number(form.door_width_in) : undefined,
        ramp_slope: form.ramp_slope ? Number(form.ramp_slope) : undefined,
      },
      hints: form.hintText && draftPoint
        ? [{ type:'entrance', lat: Number(draftPoint[0]), lng: Number(draftPoint[1]), text: form.hintText }]
        : []
    };
    try{
      const created = await postPlace(payload);
      const next = await fetchPlaces();
      setData(next);
      setAdding(false); setDraftPoint(null);
      setForm({
        email:'', otpCode:'', name:'', category:'Restaurant', lat:'', lng:'',
        entrance:true, elev:true, rest:true, notes:'', hintText:'', door_width_in:'', ramp_slope:''
      });
      setErrors({});
      nav(`/place/${created.id}`);
    }catch(err){
      console.error(err);
      alert('Saving failed. Check OTP validity and server logs.');
    }
  }

  // lightweight keyword recenter (kept from earlier demo)
  const presets = {
    midtown: [40.7549, -73.984],
    'times square': [40.758, -73.9855],
    'bryant park': [40.7536, -73.9832],
    'central park': [40.7829, -73.9654]
  };

  return (
    <div style={{ display:'grid', gridTemplateColumns:'360px 1fr', height:'calc(100vh - 57px)' }}>
      <aside style={{ background:'#161b22', borderRight:`1px solid ${shell.border}`, padding:16, overflow:'auto' }}>
        <h2 style={{ margin:0, fontSize:18 }}>Find Accessible Places</h2>

        <div style={{ display:'flex', gap:8, margin:'12px 0' }}>
        
          <input
           value={search}
           onChange={e=>setSearch(e.target.value)}
           placeholder="Search places by name, category, or notes…"
           aria-label="Search"
          />
          <button
            onClick={handleSearch}
            style={{ padding:'10px 12px', borderRadius:10, border:'1px solid #2ea04355', background:'#2ea043', color:'#07130a', fontWeight:700 }}
          >
            Search
          </button>
        </div>

        <Filters filters={filters} setFilters={setFilters} />

        <CategoryFilterBar
          selectedPriorities={catFilter.priorities}
          selectedTypes={catFilter.types}
          onChange={setCatFilter}
        />

        <div style={{ display:'flex', gap:8, margin:'8px 0 16px', alignItems:'center' }}>
          <button
            onClick={()=>{ setAdding(a=>!a); setErrors({}); }}
            style={{ padding:'10px 12px', borderRadius:10, border:'1px solid #2ea04355', background:'#2ea043', color:'#07130a', fontWeight:700 }}
          >
            {adding ? 'Cancel' : 'Add Place'}
          </button>
          <span style={{ color:shell.muted, fontSize:12 }}>{adding ? 'Tip: click the map to set coordinates.' : ''}</span>
        </div>

        {adding && (
          <form onSubmit={submitPlace} noValidate style={{ display:'grid', gap:8, background:shell.panel, border:`1px solid ${shell.border}`, borderRadius:12, padding:12 }}>
            <label>Email (for OTP)
              <input
                value={form.email}
                onChange={e=>onChange('email', e.target.value)}
                style={inputStyle(errors.email)}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email? 'err-email':undefined}
                required
              />
              {errors.email && <div id="err-email" style={{ color:shell.danger, fontSize:12 }}>{errors.email}</div>}
            </label>

            <div style={{ display:'grid', gridTemplateColumns:'1fr auto', gap:8 }}>
              <label>OTP Code
                <input
                  value={form.otpCode}
                  onChange={e=>onChange('otpCode', e.target.value)}
                  style={inputStyle(errors.otpCode)}
                  aria-invalid={!!errors.otpCode}
                  aria-describedby={errors.otpCode? 'err-otp':undefined}
                  required
                />
                {errors.otpCode && <div id="err-otp" style={{ color:shell.danger, fontSize:12 }}>{errors.otpCode}</div>}
              </label>
              <button type="button" onClick={getCode} style={{ padding:'10px 12px', borderRadius:10, border:'1px solid #444', background:'transparent', color:'#e6edf3' }}>
                Request Code
              </button>
            </div>

            <label>Name
              <input
                value={form.name}
                onChange={e=>onChange('name', e.target.value)}
                style={inputStyle(errors.name)}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name? 'err-name':undefined}
                required
              />
              {errors.name && <div id="err-name" style={{ color:shell.danger, fontSize:12 }}>{errors.name}</div>}
            </label>

            <label>Category
              <select value={form.category} onChange={e=>onChange('category', e.target.value)} style={inputBase}>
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
              </select>
            </label>

            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
              <label>Lat
                <input
                  value={form.lat}
                  onChange={e=>onChange('lat', e.target.value)}
                  style={inputStyle(errors.latlng)}
                  readOnly
                  required
                  aria-invalid={!!errors.latlng}
                  aria-describedby={errors.latlng? 'err-latlng':undefined}
                />
              </label>
              <label>Lng
                <input
                  value={form.lng}
                  onChange={e=>onChange('lng', e.target.value)}
                  style={inputStyle(errors.latlng)}
                  readOnly
                  required
                  aria-invalid={!!errors.latlng}
                  aria-describedby={errors.latlng? 'err-latlng':undefined}
                />
              </label>
            </div>
            {errors.latlng && <div id="err-latlng" style={{ color:shell.danger, fontSize:12 }}>{errors.latlng}</div>}

            <fieldset style={{ border:`1px solid ${shell.border}`, borderRadius:8, padding:8 }}>
              <legend>Accessibility</legend>
              <label style={{ display:'block', marginBottom:6 }}>
                <input type="checkbox" checked={form.entrance} onChange={e=>onChange('entrance', e.target.checked)} /> Step-free entrance
              </label>
              <label style={{ display:'block', marginBottom:6 }}>
                <input type="checkbox" checked={form.elev} onChange={e=>onChange('elev', e.target.checked)} /> Elevator available
              </label>
              <label style={{ display:'block' }}>
                <input type="checkbox" checked={form.rest} onChange={e=>onChange('rest', e.target.checked)} /> Accessible restroom
              </label>

              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginTop:8 }}>
                <label>Door width (in)
                  <input
                    value={form.door_width_in}
                    onChange={e=>onChange('door_width_in', e.target.value)}
                    style={inputStyle(errors.door_width_in)}
                    aria-invalid={!!errors.door_width_in}
                    aria-describedby={errors.door_width_in? 'err-door':undefined}
                    placeholder="e.g., 36"
                  />
                  {errors.door_width_in && <div id="err-door" style={{ color:shell.danger, fontSize:12 }}>{errors.door_width_in}</div>}
                </label>
                <label>Ramp slope %
                  <input
                    value={form.ramp_slope}
                    onChange={e=>onChange('ramp_slope', e.target.value)}
                    style={inputStyle(errors.ramp_slope)}
                    aria-invalid={!!errors.ramp_slope}
                    aria-describedby={errors.ramp_slope? 'err-slope':undefined}
                    placeholder="0–20"
                  />
                  {errors.ramp_slope && <div id="err-slope" style={{ color:shell.danger, fontSize:12 }}>{errors.ramp_slope}</div>}
                </label>
              </div>

              <label style={{ display:'block', marginTop:8 }}>
                Notes
                <textarea value={form.notes} onChange={e=>onChange('notes', e.target.value)} style={{ ...inputBase, minHeight:70 }} />
              </label>
            </fieldset>

            <label>Entrance hint (optional)
              <input
                value={form.hintText}
                onChange={e=>onChange('hintText', e.target.value)}
                style={inputBase}
                placeholder="e.g., Use side ramp by alley"
              />
            </label>

            <div style={{ display:'flex', gap:8 }}>
              <button type="submit" style={{ padding:'10px 12px', borderRadius:10, border:'1px solid #2ea04355', background:'#2ea043', color:'#07130a', fontWeight:700 }}>
                Save Place
              </button>
            </div>
          </form>
        )}

        <div aria-live="polite" style={{ display:'grid', gap:10, marginTop:12 }}>
          {filtered.length === 0 && (
            <div style={{ background:shell.panel, border:`1px solid ${shell.border}`, borderRadius:12, padding:12 }}>
              No places match your filters.
            </div>
          )}
          {filtered.map(p => {
            const level = (()=>{ 
              const a=p.accessibility; 
              const full=a.entrance_step_free&&a.elevator_available&&a.restroom_accessible;
              const any=a.entrance_step_free||a.elevator_available||a.restroom_accessible; 
              return full?'Accessible':any?'Partial':'Unverified';
            })();
            return (
              <article key={p.id} tabIndex={0} style={{ background:shell.panel, border:`1px solid ${shell.border}`, borderRadius:12, padding:12 }}>
                <h3 style={{ margin:0, fontSize:16 }}>{p.name}</h3>
                <div style={{ color:shell.muted, fontSize:13, marginBottom:6 }}>{p.category} • {p.distance} • {level}</div>
                <div style={{ display:'flex', gap:6, flexWrap:'wrap', margin:'6px 0' }}>
                  <span style={chip}>{p.accessibility.entrance_step_free? '✅ Step-free entrance':'❌ Step-free entrance'}</span>
                  <span style={chip}>{p.accessibility.elevator_available? '✅ Elevator':'❌ Elevator'}</span>
                  <span style={chip}>{p.accessibility.restroom_accessible? '✅ Accessible restroom':'❌ Accessible restroom'}</span>
                </div>
                <div style={{ display:'flex', gap:8, marginTop:8 }}>
                  <button onClick={()=>nav(`/place/${p.id}`)} style={btnPrimary}>Details</button>
                </div>
              </article>
            );
          })}
        </div>
      </aside>

      <main>
        <MapView
          center={data.center}
          places={filtered}
          onMarkerClick={(p)=>nav(`/place/${p.id}`)}
          onMapClick={(latlng)=>{ 
            if(!adding) return;
            setDraftPoint(latlng);
            const [LAT, LNG] = [latlng[0].toFixed(6), latlng[1].toFixed(6)];
            setForm(f=>({ ...f, lat: LAT, lng: LNG }));
            setErrors(validate({ ...form, lat: LAT, lng: LNG }));
          }}
          draftPoint={draftPoint}
          adding={adding}        // NEW: changes cursor to crosshair during Add Place
        />
      </main>
    </div>
  );
}

const inputBase = { width:'100%', padding:'10px 12px', borderRadius:8, border:'1px solid #252b33', background:'#0b0f14', color:'#e6edf3' };
const inputStyle = (err) => ({ ...inputBase, borderColor: err ? '#e5534b55' : '#252b33', boxShadow: err ? '0 0 0 3px rgba(229,83,75,.2)' : 'none' });
const btnPrimary = { padding:'10px 12px', borderRadius:10, border:'1px solid #2ea04355', background:'#2ea043', color:'#07130a', fontWeight:700, cursor:'pointer' };
const chip = { fontSize:11, border:'1px solid #2d333b', padding:'3px 6px', borderRadius:6 };
