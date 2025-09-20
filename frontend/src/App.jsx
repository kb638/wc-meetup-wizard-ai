import { useMemo, useState } from "react";

const API = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080";
const TEAMS = [
  { code: "USA", label: "🇺🇸 USA" }, { code: "MEX", label: "🇲🇽 Mexico" },
  { code: "ARG", label: "🇦🇷 Argentina" }, { code: "BRA", label: "🇧🇷 Brazil" },
  { code: "ENG", label: "🇬🇧 England" }, { code: "POR", label: "🇵🇹 Portugal" },
  { code: "FRA", label: "🇫🇷 France" }, { code: "GER", label: "🇩🇪 Germany" }
];

export default function App() {
  const today = useMemo(() => new Date().toISOString().slice(0,10), []);
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);
  const [date, setDate] = useState(today);
  const [city, setCity] = useState("Jersey City");
  const [selected, setSelected] = useState(["USA"]);
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState(null);
  const [error, setError] = useState("");

  const toggle = (code) => setSelected(s => s.includes(code) ? s.filter(c=>c!==code) : [...s, code]);

  async function generate() {
    setLoading(true); setError(""); setRes(null);
    try {
      const r = await fetch(`${API}/api/suggest-slots`, {
        method: "POST",
        headers: { "Content-Type":"application/json" },
        body: JSON.stringify({ teams: selected, date, timezone: tz, city, durationMinutes: 120 })
      });
      if (!r.ok) throw new Error(await r.text());
      setRes(await r.json());
    } catch (e) {
      setError("Failed to generate suggestions. Try again.");
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function copyInvite() {
    try { await navigator.clipboard.writeText(res?.inviteText ?? ""); } catch {}
  }

  async function aiPolish() {
    if (!res?.windows?.length) return;
    try {
      const best = res.windows[0];
      const r = await fetch(`${API}/api/invite-ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city,
          teams: selected,
          window: { startISO: best.startISO, endISO: best.endISO },
          languages: ["es","pt"]
        })
      });
      const data = await r.json();
      setRes(prev => ({ ...(prev||{}), aiInvite: data }));
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <div className="container">
      <div className="card">
        <h1 className="h1">World Cup Meetup Wizard</h1>
        <p className="sub">Pick your teams & date — we suggest the best watch-party windows around New Jersey.</p>

        <div className="row">
          <label>Date<br/><input type="date" value={date} onChange={e=>setDate(e.target.value)} /></label>
          <label>City<br/><input value={city} onChange={e=>setCity(e.target.value)} placeholder="Jersey City" /></label>
        </div>

        <div className="section">
          <div style={{marginBottom:8, fontWeight:700}}>Your teams</div>
          <div className="pills">
            {TEAMS.map(t => (
              <button key={t.code} type="button"
                className={`pill ${selected.includes(t.code) ? "active" : ""}`}
                onClick={()=>toggle(t.code)}
              >{t.label}</button>
            ))}
          </div>
        </div>

        <button className="btn" onClick={generate} disabled={loading}>
          {loading ? "Thinking…" : "Generate meetup windows"}
        </button>

        {error && <div className="section result" style={{borderColor:"#ff9b9b", color:"#ffe0e0"}}>{error}</div>}

        {res && (
          <div className="section">
            <h3>Suggested Windows</h3>
            <div className="result">
              {(res.windows ?? []).map((w, i) => (
                <div key={i} style={{marginBottom:8}}>
                  <strong>#{i+1}</strong> {new Date(w.startISO).toLocaleString()} – {new Date(w.endISO).toLocaleTimeString()} • {w.reason}
                </div>
              ))}
            </div>

            <h3 style={{marginTop:16}}>Nearby Venues</h3>
            <div className="result">
              {(res.venues ?? []).map((v,i) => (
                <div key={i}>{v.name} — {v.address} • {v.vibe} ({v.distanceKm} km)</div>
              ))}
            </div>

            <h3 style={{marginTop:16}}>Invite (copy & paste)</h3>
            <div className="result">{res.inviteText}</div>
            <button className="btn" onClick={copyInvite} style={{marginTop:12}}>Copy Invite</button>

            <div className="section">
              <button className="btn" onClick={aiPolish} disabled={!res?.windows?.length}>
                ✨ AI-polish & translate
              </button>
              {res.aiInvite && (
                <div className="result" style={{marginTop:12}}>
                  <strong>AI (EN):</strong> {res.aiInvite.english}
                  {res.aiInvite.translations?.es && (
                    <div style={{marginTop:8}}><strong>ES:</strong> {res.aiInvite.translations.es}</div>
                  )}
                  {res.aiInvite.translations?.pt && (
                    <div style={{marginTop:8}}><strong>PT:</strong> {res.aiInvite.translations.pt}</div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
