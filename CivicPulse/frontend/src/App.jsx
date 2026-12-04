import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";

const API = "http://localhost:8080/api";
const CITY = [12.9141, 74.856];
const categories = [
  { type: "POTHOLE", icon: "🛣️", title: "Road damage and potholes", text: "Potholes, cracks, broken bitumen and road cave-ins.", sla: "7 days" },
  { type: "GARBAGE", icon: "🗑️", title: "Garbage and waste", text: "Overflowing bins, illegal dumping and street litter.", sla: "24 hours" },
  { type: "WATER_LEAKAGE", icon: "💧", title: "Water leakage", text: "Burst pipelines, leaking valves and low water pressure.", sla: "48 hours" },
  { type: "FLOODING", icon: "🌧️", title: "Drainage and sewage", text: "Blocked stormwater drains, overflowing manholes and sewage.", sla: "72 hours" },
  { type: "STREETLIGHT", icon: "💡", title: "Streetlight failure", text: "Broken or flickering streetlights and dark public spaces.", sla: "48 hours" },
  { type: "POWER_PROBLEM", icon: "⚡", title: "Electricity and power", text: "Power outages, exposed wires and electrical hazards.", sla: "24 hours" },
  { type: "PUBLIC_SAFETY", icon: "🛡️", title: "Public safety", text: "Hazards or damage affecting public safety and access.", sla: "Priority" },
  { type: "OTHER", icon: "📣", title: "Something else", text: "Tell us about another issue in your neighbourhood.", sla: "3 days" },
];
const steps = [
  ["📸", "Report with location", "Pinpoint the location, choose a category and add a photo or description."],
  ["🧾", "Get a reference ID", "Your report gets a unique tracking ID and reaches the responsible team."],
  ["⏱️", "Track progress", "Follow verified, assigned and in-progress updates as they happen."],
  ["✅", "See the resolution", "Get notified when work is complete, with proof from the field."],
];

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

function App() {
  const [incidents, setIncidents] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ title: "", description: "", type: "POTHOLE", latitude: String(CITY[0]), longitude: String(CITY[1]), reports: "1", imageUrl: "" });

  const load = async () => {
    try {
      const response = await fetch(`${API}/incidents`);
      if (!response.ok) throw new Error("The incident service is unavailable.");
      setIncidents(await response.json()); setError("");
    } catch { setError("Live reports are temporarily unavailable. You can still prepare a report below."); }
  };
  useEffect(() => { load(); }, []);

  const active = incidents.filter((incident) => !incident.resolved);
  const counts = useMemo(() => ({ total: incidents.length, active: active.length, review: incidents.filter((incident) => incident.status === "REVIEW" || incident.status === "IN_REVIEW").length, resolved: incidents.filter((incident) => incident.resolved).length }), [incidents, active.length]);
  const recent = [...incidents].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6);

  const submit = async (event) => {
    event.preventDefault(); setNotice("");
    try {
      const response = await fetch(`${API}/incidents`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, latitude: Number(form.latitude), longitude: Number(form.longitude), reports: Number(form.reports) }) });
      if (!response.ok) throw new Error("Report could not be submitted.");
      setForm({ ...form, title: "", description: "", reports: "1" }); setNotice("Your report has been submitted. Thank you for helping Mangaluru."); await load();
    } catch { setNotice("We couldn’t submit your report right now. Please try again shortly."); }
  };
  const resolve = async (id) => {
    try { await fetch(`${API}/incidents/${id}/resolve`, { method: "PATCH" }); await load(); }
    catch { setNotice("Unable to update this report. Please try again."); }
  };
  const scrollTo = (id) => { document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); setMenuOpen(false); };

  return <div className={`app ${dark ? "theme-dark" : ""}`}>
    <header className="topbar"><a className="brand" href="#home" aria-label="Dhwani home"><span className="brand-mark">DH</span><span className="brand-copy"><b>Dhwani</b><small>Mangaluru <i>● MCC LIVE</i></small></span></a>
      <nav className="desktop-nav"><a href="#categories">What to report</a><a href="#process">How it works</a><a href="#activity">Community activity</a></nav>
      <div className="top-actions"><button className="icon-button" onClick={() => setDark(!dark)} aria-label="Toggle colour theme">{dark ? "☀" : "☾"}</button><button className="icon-button notification" aria-label="Notifications">♧</button><button className="button button-light" onClick={() => scrollTo("report")}>Sign in</button><button className="button button-primary header-report" onClick={() => scrollTo("report")}>Report issue <span>＋</span></button><button className="icon-button menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">☰</button></div>
      {menuOpen && <div className="mobile-menu"><button onClick={() => scrollTo("categories")}>What to report</button><button onClick={() => scrollTo("process")}>How it works</button><button onClick={() => scrollTo("activity")}>Community activity</button></div>}
    </header>

    <main id="home">
      <section className="hero"><div className="hero-inner"><div className="hero-copy"><div className="eyebrow"><span className="live-dot"/> MANGALURU SMART CIVIC TECH</div><h1>See an issue?<br/><span>Raise your voice.</span></h1><p>Report potholes, overflowing garbage, drainage blockages, broken streetlights and water leaks in Mangaluru. Every complaint receives a trackable reference and reaches the right team.</p><div className="hero-actions"><button className="button button-primary" onClick={() => scrollTo("report")}>Report civic issue <span>→</span></button><button className="button button-outline" onClick={() => scrollTo("activity")}>Track a complaint</button><button className="button button-ghost" onClick={() => scrollTo("map")}>Explore live map</button></div><div className="trust-row"><span>✓ Verified reference IDs</span><span>✓ Real-time map</span><span>✓ Department routing</span><span>✓ Public accountability</span></div></div>
        <div className="dashboard card" id="map"><div className="dashboard-heading"><div><div className="eyebrow small-eyebrow">CITY DASHBOARD</div><h2>Mangaluru Municipal Corp</h2></div><span className="live-pill"><i/> MCC LIVE</span></div><MapContainer center={CITY} zoom={12} className="map"><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{active.map((incident) => <Marker key={incident.id} position={[incident.latitude, incident.longitude]}><Popup><b>{incident.title}</b><br/>{incident.type}<br/>Priority: {incident.priority}</Popup>)}</MapContainer><div className="dashboard-counts"><div><b>{counts.total}</b><span>TOTAL</span></div><div className="count-review"><b>{counts.review}</b><span>IN REVIEW</span></div><div><b>{counts.active}</b><span>IN ACTION</span></div><div className="count-resolved"><b>{counts.resolved}</b><span>RESOLVED</span></div></div></div></div></section>

      <section className="section categories-section" id="categories"><div className="section-heading"><div className="eyebrow">WHAT TO REPORT</div><h2>Comprehensive civic reporting<br className="desktop-break"/> for every street.</h2><p>Choose a category and we’ll direct your complaint to the right Mangaluru municipal team.</p></div><div className="category-grid">{categories.map((category) => <button className="category-card" key={category.type} onClick={() => { setForm({ ...form, type: category.type }); scrollTo("report"); }}><span className="category-icon">{category.icon}</span><b>{category.title}</b><p>{category.text}</p><span className="category-bottom"><small>SLA: {category.sla}</small><strong>Report →</strong></span></button>)}</div></section>

      <section className="section process-section" id="process"><div className="section-heading"><div className="eyebrow">TRANSPARENT PROCESS</div><h2>From problem to resolution in 4 steps.</h2><p>Designed for citizen convenience and administrative accountability.</p></div><div className="steps-grid">{steps.map(([icon, title, text], index) => <article className="step-card" key={title}><span className="step-icon">{icon}</span><span className="step-number">0{index + 1}</span><h3>{title}</h3><p>{text}</p></article>)}</div></section>

      <section className="section activity-section" id="activity"><div className="section-title-row"><div><div className="eyebrow">COMMUNITY ACTIVITY</div><h2>Recently reported civic issues</h2></div><div className="activity-tools"><label className="search-box"><span>⌕</span><input aria-label="Search reports" placeholder="Search reports" value={query} onChange={(event) => setQuery(event.target.value)}/></label><button className="button button-light" onClick={() => scrollTo("all-reports")}>View all issues <span>→</span></button></div></div>{error && <p className="inline-notice">{error}</p>}<div className="issue-grid">{recent.filter((incident) => `${incident.title} ${incident.type} ${incident.description}`.toLowerCase().includes(query.toLowerCase())).map((incident) => <IncidentCard key={incident.id} incident={incident} onResolve={resolve}/>)}</div>{recent.length === 0 && <div className="empty-state"><span>📍</span><h3>Your community starts here</h3><p>No reports yet. Be the first to let the city know what needs attention.</p><button className="button button-primary" onClick={() => scrollTo("report")}>Make the first report →</button></div>}</section>

      <section className="impact-strip"><div><b>60+</b><span>MCC wards covered</span></div><div><b>92%</b><span>SLA compliance rate</span></div><div><b>24 hrs</b><span>Average sanitation response</span></div><div><b>100%</b><span>Public accountability</span></div></section>

      <section className="section report-section" id="report"><div className="report-intro"><div className="eyebrow">YOUR CITY, YOUR VOICE</div><h2>Help make Mangaluru better.</h2><p>Share what’s happening in your neighbourhood. Your report will be routed to the right people.</p><div className="report-points"><span>✓ Location-aware reporting</span><span>✓ Trackable updates</span><span>✓ Visible accountability</span></div></div><form className="report-form card" onSubmit={submit}><h3>Report a civic issue</h3><p>Fields marked * are required.</p>{notice && <div className="form-notice" role="status">{notice}</div>}<label>Issue title *<input placeholder="e.g. Pothole near the bus stop" required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })}/></label><label>Category *<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{categories.map((category) => <option key={category.type} value={category.type}>{category.title}</option>)}</select></label><label>Description<textarea placeholder="Tell us a little more about the issue..." value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></label><div className="form-row"><label>Latitude<input type="number" step="any" value={form.latitude} onChange={(event) => setForm({ ...form, latitude: event.target.value })}/></label><label>Longitude<input type="number" step="any" value={form.longitude} onChange={(event) => setForm({ ...form, longitude: event.target.value })}/></label></div><label>Photo URL <span className="optional">(optional)</span><input type="url" placeholder="https://..." value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })}/></label><button className="button button-primary submit-button">Submit civic report <span>→</span></button><small className="privacy-note">Your report helps municipal teams respond faster.</small></form></section>

      <section className="section all-reports" id="all-reports"><div className="section-title-row"><div><div className="eyebrow">OPEN DATA</div><h2>Incident intelligence</h2></div><span className="report-total">{incidents.length} reports</span></div>{incidents.length ? <div className="report-table">{incidents.map((incident) => <article className={`report-row ${incident.resolved ? "resolved" : ""}`} key={incident.id}><span className="report-status"><i/>{incident.resolved ? "Resolved" : incident.status || "In progress"}</span><div className="report-summary"><h3>{incident.title}</h3><p>{incident.description || "No additional details provided."}</p><small>{incident.type?.replaceAll("_", " ")} · {new Date(incident.createdAt).toLocaleDateString()}</small></div><div className="report-metrics"><span>Reports <b>{incident.reports}</b></span><span>Priority <b>{incident.priority || "Normal"}</b></span>{!incident.resolved && <button className="resolve-button" onClick={() => resolve(incident.id)}>Mark resolved</button>}</div></article>)}</div> : <p className="no-reports">New reports from the community will appear here.</p>}</section>
    </main>

    <footer className="footer"><div className="footer-main"><div className="footer-about"><a className="brand footer-brand" href="#home"><span className="brand-mark">DH</span><span className="brand-copy"><b>Dhwani Mangaluru</b><small>Citizen-government civic intelligence</small></span></a><p>A unified municipal issue reporting and tracking platform, empowering Mangaluru residents to report infrastructure problems, monitor resolution progress and strengthen accountability.</p><div className="footer-tags"><span>● MCC Smart Governance</span><span>● 24/7 Citizen Help</span></div></div><div><h3>Platform navigation</h3><a href="#home">Home</a><a href="#report">Report civic issue</a><a href="#activity">Track complaint</a><a href="#categories">Explore issue board</a><a href="#map">Interactive city map</a><a href="#all-reports">My submitted issues</a></div><div><h3>Municipal sections</h3><a href="#categories">PWD road repairs</a><a href="#categories">Health & sanitation</a><a href="#categories">City water board</a><a href="#categories">Drainage & sewage</a><a href="#categories">MESCOM electrical</a><a href="#categories">Traffic police</a></div><div><h3>Emergency helplines</h3><p><b>MCC Control:</b> 0824-2220300</p><p><b>Police Emergency:</b> 112</p><p><b>Electricity (MESCOM):</b> 1912</p><p><b>Ambulance:</b> 108</p><button className="officer-button">Officer portal login →</button></div></div><div className="footer-bottom"><span>© 2026 Dhwani Platform — Dedicated to Mangaluru Municipal Corporation</span><nav><a href="#home">Accessibility</a><a href="#home">Privacy</a><a href="#home">Terms of service</a><a href="#home">Municipal admin</a></nav></div></footer>
  </div>;
}

function IncidentCard({ incident, onResolve }) {
  const category = categories.find((item) => item.type === incident.type);
  const priority = (incident.priority || "NORMAL").toLowerCase();
  return <article className="issue-card"><div className={`issue-image issue-image-${category?.type?.toLowerCase() || "other"}`}><span className="issue-state"><i/>{incident.resolved ? "RESOLVED" : incident.status || "IN PROGRESS"}</span><span className={`priority-badge priority-${priority}`}>{incident.priority || "NORMAL"}</span><span className="issue-image-icon">{category?.icon || "📣"}</span></div><div className="issue-body"><div className="issue-meta"><span className="category-chip">{category?.icon || "📣"} {category?.title || incident.type?.replaceAll("_", " ")}</span><small>{incident.createdAt ? new Date(incident.createdAt).toLocaleDateString() : "Recently"}</small></div><h3>{incident.title}</h3><p>{incident.description || "A community member has reported this issue."}</p><div className="issue-footer"><span>📍 Mangaluru</span><span className="vote-count">▲ {incident.reports || 1}</span><span className="reference-id">Track #{String(incident.id).slice(-8)} →</span></div>{!incident.resolved && <button className="card-resolve" onClick={() => onResolve(incident.id)}>Mark resolved</button>}</div></article>;
}

export default App;
