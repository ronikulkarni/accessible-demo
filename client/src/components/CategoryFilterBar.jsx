import { useMemo } from "react";
import { CATEGORIES } from "../data/categories";

/**
 * CategoryFilterBar
 * - Filters by priority level (Essential/Important/Optional)
 * - Optional: filter by specific place type (e.g., Hospital, Café)
 *
 * Props:
 *  - selectedPriorities: number[] (e.g., [1,2])
 *  - selectedTypes: string[] (exact example types, e.g., ["Hospital","Hotel"]) 
 *  - onChange: ({ priorities:number[], types:string[] }) => void
 */
export default function CategoryFilterBar({ selectedPriorities = [1,2,3], selectedTypes = [], onChange }) {
  const typeOptions = useMemo(() => {
    return CATEGORIES.flatMap(cat => cat.examples.map(e => ({
      label: `${e.emoji} ${e.type}`,
      value: e.type,
      priority: cat.priority,
      color: cat.color
    })));
  }, []);

  function togglePriority(p) {
    const set = new Set(selectedPriorities);
    set.has(p) ? set.delete(p) : set.add(p);
    const next = Array.from(set).sort();
    onChange?.({ priorities: next, types: selectedTypes });
  }

  function toggleType(t) {
    const set = new Set(selectedTypes);
    set.has(t) ? set.delete(t) : set.add(t);
    onChange?.({ priorities: selectedPriorities, types: Array.from(set) });
  }

  function clearTypes(){ onChange?.({ priorities: selectedPriorities, types: [] }); }

  const shell = { border:'#252b33', panel:'#0f141a', text:'#e6edf3', muted:'#9fb3c8' };

  return (
    <section aria-label="Category filters" style={{ background:shell.panel, border:`1px solid ${shell.border}`, borderRadius:12, padding:12, marginBottom:12 }}>
      <h3 style={{ marginTop:0, fontSize:14, color:shell.muted }}>Filter by Category</h3>

      {/* Priority chips */}
      <div role="group" aria-label="Priority" style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:10 }}>
        {CATEGORIES.map(cat => {
          const active = selectedPriorities.includes(cat.priority);
          return (
            <button
              key={cat.priority}
              onClick={() => togglePriority(cat.priority)}
              aria-pressed={active}
              style={{
                padding:'8px 10px', borderRadius:999, cursor:'pointer', fontWeight:700,
                border:`1px solid ${cat.color}66`, background: active ? cat.color : 'transparent',
                color: active ? '#07130a' : shell.text
              }}
            >
              {cat.icon} {cat.label}
            </button>
          );
        })}
      </div>

      {/* Type chips */}
      <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
        {typeOptions.map(opt => {
          const active = selectedTypes.includes(opt.value);
          return (
            <button
              key={opt.value}
              onClick={() => toggleType(opt.value)}
              aria-pressed={active}
              title={`Priority ${opt.priority}`}
              style={{
                padding:'6px 10px', borderRadius:999, cursor:'pointer', fontSize:12,
                border:`1px solid ${opt.color}66`, background: active ? opt.color : 'transparent',
                color: active ? '#07130a' : shell.text
              }}
            >{opt.label}</button>
          );
        })}
        {selectedTypes.length > 0 && (
          <button onClick={clearTypes} style={{ padding:'6px 10px', borderRadius:999, border:'1px solid #444', background:'transparent', color:shell.text }}>Clear types</button>
        )}
      </div>
    </section>
  );
}
