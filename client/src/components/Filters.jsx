export default function Filters({ filters, setFilters }){
    const row = { display:'flex', alignItems:'center', gap:8, padding:8, borderRadius:8, background:'#0f141a', border:'1px solid #252b33' };
    return (
      <div role="group" aria-label="Accessibility filters" style={{ display:'grid', gap:8, margin:'12px 0' }}>
        <label style={row}><input type="checkbox" checked={filters.entrance} onChange={e=>setFilters({ ...filters, entrance: e.target.checked })}/> Wheelchair-accessible entrance</label>
        <label style={row}><input type="checkbox" checked={filters.elev} onChange={e=>setFilters({ ...filters, elev: e.target.checked })}/> Elevator available</label>
        <label style={row}><input type="checkbox" checked={filters.rest} onChange={e=>setFilters({ ...filters, rest: e.target.checked })}/> Accessible restroom</label>
      </div>
    );
  }
  