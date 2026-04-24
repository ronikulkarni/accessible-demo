import { Routes, Route, Link } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Place from './pages/Place.jsx';

const shell = { bg: '#0e1117', panel: '#161b22', text: '#e6edf3', border: '#2d333b' };

export default function App(){
  return (
    <div style={{ minHeight: '100vh', background: shell.bg, color: shell.text }}>
      <header style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding: '12px 16px', borderBottom:`1px solid ${shell.border}`, background: shell.panel }}>
        <Link to="/" style={{ color: shell.text, textDecoration:'none', fontWeight:700 }}>♿ Accessible Places</Link>
        <nav style={{ display:'flex', gap:12 }}>
          <Link to="/" style={{ color:'#9fb3c8' }}>Home</Link>
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/place/:id" element={<Place />} />
      </Routes>
    </div>
  );
}
