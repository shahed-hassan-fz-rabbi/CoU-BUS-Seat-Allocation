// =====================================================================
// File 5: SeatMapEditor.jsx  —  Member 5 (Create / Edit page)
// FR-G3-01, FR-G3-02, FR-G3-04
// =====================================================================

const TOOLS = [
  { key: "GENERAL",        label: "General",        type: "SEAT", category: "GENERAL",        color: "#10b981" },
  { key: "STAFF",          label: "Staff",          type: "SEAT", category: "STAFF",          color: "#3b82f6" },
  { key: "WOMEN",          label: "Women",          type: "SEAT", category: "WOMEN",          color: "#ec4899" },
  { key: "OUT_OF_SERVICE", label: "Out of Service", type: "SEAT", category: "OUT_OF_SERVICE", color: "#94a3b8" },
  { key: "AISLE",          label: "Aisle",          type: "AISLE" },
  { key: "DRIVER",         label: "Driver",         type: "DRIVER" },
  { key: "DOOR",           label: "Door",           type: "DOOR" },
  { key: "EMPTY",          label: "Empty",          type: "EMPTY" },
];

function CreateSeatMapForm({ onCreated }) {
  const [form, setForm] = React.useState({ name: "", rows: 11, cols: 5, aisleCol: 2, isTemplate: true });
  const [error, setError] = React.useState("");

  const set = (k) => (e) =>
    setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      const map = await api("/api/seat-maps", { method: "POST", body: form });
      onCreated(map.id);
    } catch (err) { setError(err.message); }
  }

  return (
    <form onSubmit={submit} className="card" style={{ maxWidth: 520 }}>
      <h3>Create New Seat Map</h3>
      <p className="muted">Rows আর columns দিলে একটা grid তৈরি হবে। পরের ধাপে click করে seat গুলো সাজানো যাবে।</p>
      <label>Seat map name
        <input value={form.name} onChange={set("name")} placeholder="যেমন: Big Coach (2x2)" />
      </label>
      <div className="row3">
        <label>Rows<input type="number" value={form.rows} onChange={set("rows")} /></label>
        <label>Columns<input type="number" value={form.cols} onChange={set("cols")} /></label>
        <label>Aisle column<input type="number" value={form.aisleCol} onChange={set("aisleCol")} /></label>
      </div>
      <small className="muted">Column 0 থেকে গোনা শুরু। প্রথম row তে বাম পাশে door আর ডান পাশে driver বসবে।</small>
      <label className="check"><input type="checkbox" checked={form.isTemplate} onChange={set("isTemplate")} /> Template হিসেবে save করুন</label>
      {error && <div className="error">{error}</div>}
      <button className="primary">Create Seat Map</button>
    </form>
  );
}

// ---------- Editor (FR-G3-02, FR-G3-04) ----------
function SeatMapEditor({ seatMapId, onDone }) {
  const [map, setMap] = React.useState(null);
  const [tool, setTool] = React.useState(TOOLS[0]);
  const [message, setMessage] = React.useState(null);
  const [createdId, setCreatedId] = React.useState(null);

  const id = seatMapId || createdId;

  React.useEffect(() => {
    if (!id) return;
    api(`/api/seat-maps/${id}`).then(setMap).catch((e) => setMessage({ error: e.message }));
  }, [id]);

  if (!id) return <CreateSeatMapForm onCreated={setCreatedId} />;
  if (!map) return <p>Loading...</p>;

  function paint(cell) {
    const cells = map.cells.map((c) =>
      c.id === cell.id
        ? { ...c, type: tool.type, category: tool.category, label: tool.type === "SEAT" ? (c.label || "•") : undefined }
        : c);
    setMap({ ...map, cells, totalSeats: cells.filter((c) => c.type === "SEAT").length });
    setMessage(null);
  }

  async function save() {
    try {
      const saved = await api(`/api/seat-maps/${map.id}`, {
        method: "PUT",
        body: {
          name: map.name, isTemplate: map.isTemplate,
          cells: map.cells.map(({ id, type, category }) => ({ id, type, category })),
        },
      });
      setMap(saved);
      setMessage({ ok: "Seat map save হয়েছে ✓" });
    } catch (err) {
      setMessage({ error: err.message });
    }
  }

  return (
    <div className="editor">
      <div className="card">
        <h3>Edit Seat Map</h3>
        <label>Name
          <input value={map.name} onChange={(e) => setMap({ ...map, name: e.target.value })} />
        </label>
        <label className="check"><input type="checkbox" checked={map.isTemplate}
          onChange={(e) => setMap({ ...map, isTemplate: e.target.checked })} /> Template</label>

        <div className="steps">
          <span>1. Tool বেছে নিন</span><span>2. Grid এ click করুন</span><span>3. Save করুন</span>
        </div>

        <div className="tools">
          {TOOLS.map((t) => (
            <button key={t.key} type="button" onClick={() => setTool(t)}
              className={tool.key === t.key ? "tool active" : "tool"}>
              {t.color && <span className="dot" style={{ background: t.color }} />}
              {t.label}
            </button>
          ))}
        </div>

        {message?.error && <div className="error">{message.error}</div>}
        {message?.ok && <div className="ok">{message.ok}</div>}

        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button className="primary" onClick={save}>Save Changes</button>
          <button onClick={onDone}>Back to List</button>
        </div>
      </div>

      <div className="card center">
        <SeatMapView map={map} onCellClick={paint} />
      </div>
    </div>
  );
}
