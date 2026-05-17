import { useState, useEffect, useRef, useMemo } from "react";
import {
  BarChart, Bar, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

// ── CONSTANTS ─────────────────────────────────────────────────────────────
const COP = (v) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency", currency: "COP",
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(Math.round(v || 0));

const MONTHS_S = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const MONTHS_L = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const CATEGORIES = ["Alimentación","Transporte","Vivienda","Salud","Entretenimiento","Educación","Ropa","Servicios","Comunicaciones","Otros"];
const METHODS = ["Efectivo","Nequi","Daviplata","Débito","Crédito","Transferencia"];
const INC_SOURCES = ["Salario","Freelance","Inversiones","Rendimientos","Ventas","Arriendos","Otros"];
const CAT_COLORS = {
  Alimentación:"#06d6a0", Transporte:"#4da6ff", Vivienda:"#ffd166",
  Salud:"#ff7eb3", Entretenimiento:"#b794f4", Educación:"#63b3ed",
  Ropa:"#fc8181", Servicios:"#68d391", Comunicaciones:"#f6ad55", Otros:"#90cdf4",
};

// ── DEFAULT DATA (pre-cargado desde tu Excel) ──────────────────────────────
const SEED = {
  nextId: 200,
  expenses: [
    {id:1,date:"2026-05-15",category:"Transporte",amount:12000,method:"Nequi",description:"Metro + bus",isFixed:false},
    {id:2,date:"2026-05-14",category:"Alimentación",amount:45000,method:"Efectivo",description:"Mercado semanal",isFixed:false},
    {id:3,date:"2026-05-13",category:"Servicios",amount:120000,method:"Débito",description:"Energía y agua",isFixed:true},
    {id:4,date:"2026-05-12",category:"Entretenimiento",amount:35000,method:"Nequi",description:"Streaming Netflix/Spotify",isFixed:true},
    {id:5,date:"2026-05-10",category:"Alimentación",amount:67000,method:"Efectivo",description:"Domicilio restaurante",isFixed:false},
    {id:6,date:"2026-05-08",category:"Transporte",amount:18000,method:"Nequi",description:"Taxi",isFixed:false},
    {id:7,date:"2026-05-05",category:"Salud",amount:55000,method:"Débito",description:"Medicamentos",isFixed:false},
    {id:8,date:"2026-05-03",category:"Comunicaciones",amount:45000,method:"Transferencia",description:"Plan celular",isFixed:true},
    {id:9,date:"2026-04-28",category:"Alimentación",amount:380000,method:"Efectivo",description:"Mercado mensual",isFixed:false},
    {id:10,date:"2026-04-20",category:"Transporte",amount:85000,method:"Nequi",description:"Transporte mes",isFixed:false},
    {id:11,date:"2026-04-15",category:"Entretenimiento",amount:85000,method:"Crédito",description:"Salida fin de semana",isFixed:false},
    {id:12,date:"2026-04-10",category:"Salud",amount:120000,method:"Débito",description:"Médico general",isFixed:false},
    {id:13,date:"2026-04-05",category:"Servicios",amount:115000,method:"Débito",description:"Servicios públicos",isFixed:true},
    {id:14,date:"2026-03-28",category:"Alimentación",amount:350000,method:"Efectivo",description:"Mercado mensual",isFixed:false},
    {id:15,date:"2026-03-20",category:"Ropa",amount:180000,method:"Crédito",description:"Ropa y accesorios",isFixed:false},
    {id:16,date:"2026-03-15",category:"Transporte",amount:70000,method:"Nequi",description:"Transporte",isFixed:false},
  ],
  income: [
    {id:1,date:"2026-05-01",source:"Salario",amount:2200000,isMonthly:true,description:"Salario mensual"},
    {id:2,date:"2026-05-15",source:"Freelance",amount:400000,isMonthly:false,description:"Proyecto diseño web"},
    {id:3,date:"2026-04-01",source:"Salario",amount:2200000,isMonthly:true,description:"Salario mensual"},
    {id:4,date:"2026-04-20",source:"Rendimientos",amount:50000,isMonthly:false,description:"Intereses CDT"},
    {id:5,date:"2026-03-01",source:"Salario",amount:2200000,isMonthly:true,description:"Salario mensual"},
    {id:6,date:"2026-03-10",source:"Freelance",amount:250000,isMonthly:false,description:"Trabajo extra"},
  ],
  budgets: {
    Alimentación:600000, Transporte:250000, Vivienda:800000,
    Entretenimiento:200000, Salud:150000, Comunicaciones:80000,
    Servicios:200000, Educación:100000, Ropa:100000,
  },
  savings: { goal:20000000, capital:6250000, monthlyContribution:900000, interestRate:0.10 },
  cards: [
    {id:1,name:"Nequi",type:"digital",balance:450000,limit:null,cutDate:null,payDate:null,color:"#8b5cf6"},
    {id:2,name:"Daviplata",type:"digital",balance:200000,limit:null,cutDate:null,payDate:null,color:"#ec4899"},
    {id:3,name:"Bancolombia",type:"savings",balance:3500000,limit:null,cutDate:null,payDate:null,color:"#f59e0b"},
    {id:4,name:"Visa Crédito",type:"credit",balance:-350000,limit:3000000,cutDate:25,payDate:15,color:"#3b82f6"},
  ],
  loans: [
    {id:1,name:"Crédito Personal",principal:10000000,rateEA:0.1125,periods:12,paidPeriods:4,payment:882457},
  ],
};

// ── MATH ──────────────────────────────────────────────────────────────────
const monthlyRate = (ea) => Math.pow(1 + ea, 1 / 12) - 1;

function projectSavings(capital, contrib, rateEA, months) {
  const r = monthlyRate(rateEA);
  const pts = [{ m: 0, total: capital, label: "Hoy" }];
  let bal = capital;
  for (let i = 1; i <= months; i++) {
    bal = bal * (1 + r) + contrib;
    pts.push({ m: i, total: Math.round(bal), label: `M${i}` });
  }
  return pts;
}

function monthsToGoal(capital, contrib, rateEA, goal) {
  const r = monthlyRate(rateEA);
  let bal = capital, m = 0;
  while (bal < goal && m < 600) { bal = bal * (1 + r) + contrib; m++; }
  return m;
}

function loanPayment(principal, rateEA, periods) {
  const r = monthlyRate(rateEA);
  return (principal * r * Math.pow(1 + r, periods)) / (Math.pow(1 + r, periods) - 1);
}

// ── STYLES ────────────────────────────────────────────────────────────────
const C = {
  bg:"#07090f", surface:"#0d1220", card:"#141c2e", border:"1px solid #1a2540",
  primary:"#06d6a0", secondary:"#ffd166", danger:"#ef476f",
  info:"#4da6ff", text:"#e2e8f0", muted:"#64748b", darker:"#4a5568",
};
const mono = { fontFamily: "'Space Mono','Courier New',monospace" };

const inp = {
  background: C.surface, border: "1px solid #1a2540", color: C.text,
  padding: "9px 12px", borderRadius: 8, fontSize: 13, outline: "none",
  boxSizing: "border-box", fontFamily: "'DM Sans',sans-serif", width: "100%",
};
const sel = { ...inp, appearance: "none", cursor: "pointer" };

// ── REUSABLE ATOMS ────────────────────────────────────────────────────────
function PBar({ value, max, accent }) {
  const pct = Math.min((value / (max || 1)) * 100, 100);
  const col = pct > 90 ? C.danger : pct > 70 ? C.secondary : accent || C.primary;
  return (
    <div style={{ height: 6, background: "#1a2540", borderRadius: 3, overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${pct}%`, background: col, borderRadius: 3, transition: "width 0.5s" }} />
    </div>
  );
}

function KPI({ label, value, color, sub, icon }) {
  return (
    <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 18, position: "relative", overflow: "hidden" }}>
      <div style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>
        {icon && <span style={{ marginRight: 5 }}>{icon}</span>}{label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color: color || C.text, marginBottom: 4, ...mono }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: C.muted }}>{sub}</div>}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={{ fontSize: 12, color: C.muted, marginBottom: 4, display: "block" }}>{label}</label>
      {children}
    </div>
  );
}

function Tag({ text, color }) {
  return (
    <span style={{ background: (color || C.primary) + "22", color: color || C.primary, padding: "3px 9px", borderRadius: 20, fontSize: 11, fontWeight: 600, whiteSpace: "nowrap" }}>
      {text}
    </span>
  );
}

function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "#00000085", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: C.card, border: C.border, borderRadius: 16, padding: 24, width: 480, maxWidth: "92vw", maxHeight: "88vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{title}</div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, fontSize: 22, cursor: "pointer", lineHeight: 1 }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: C.card, border: C.border, borderRadius: 8, padding: "10px 14px", fontSize: 12 }}>
      <div style={{ color: C.muted, marginBottom: 6 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || C.text, marginBottom: 2 }}>{p.name}: {COP(p.value)}</div>
      ))}
    </div>
  );
}

function NavItem({ icon, label, active, onClick }) {
  return (
    <div onClick={onClick} style={{
      display: "flex", alignItems: "center", gap: 10, padding: "10px 20px",
      cursor: "pointer", borderRadius: "0 8px 8px 0", marginRight: 12,
      color: active ? C.primary : C.muted,
      background: active ? C.primary + "18" : "transparent",
      borderLeft: active ? `3px solid ${C.primary}` : "3px solid transparent",
      fontSize: 14, fontWeight: active ? 600 : 400, transition: "all 0.2s",
    }}>
      <span style={{ fontSize: 16 }}>{icon}</span>
      <span>{label}</span>
    </div>
  );
}

const btnP = { padding: "9px 20px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, background: C.primary, color: "#07090f" };
const btnS = { padding: "9px 20px", borderRadius: 8, border: "1px solid #1a2540", cursor: "pointer", fontSize: 13, fontWeight: 600, background: "transparent", color: C.muted };
const btnD = { padding: "5px 10px", borderRadius: 6, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, background: "#ef476f18", color: C.danger };

// ── PAGE: DASHBOARD ───────────────────────────────────────────────────────
function Dashboard({ data }) {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const pm = m === 0 ? 11 : m - 1, py = m === 0 ? y - 1 : y;
  const byM = (arr, yr, mn) => arr.filter((e) => { const d = new Date(e.date); return d.getFullYear() === yr && d.getMonth() === mn; });
  const curExp = byM(data.expenses, y, m);
  const curInc = byM(data.income, y, m);
  const prevExp = byM(data.expenses, py, pm);
  const totalExp = curExp.reduce((s, e) => s + e.amount, 0);
  const totalInc = curInc.reduce((s, i) => s + i.amount, 0);
  const prevTotal = prevExp.reduce((s, e) => s + e.amount, 0);
  const expChg = prevTotal > 0 ? ((totalExp - prevTotal) / prevTotal * 100).toFixed(0) : 0;
  const totalBal = data.cards.reduce((s, c) => s + c.balance, 0) + data.savings.capital;
  const goalPct = (data.savings.capital / data.savings.goal) * 100;
  const mLeft = monthsToGoal(data.savings.capital, data.savings.monthlyContribution, data.savings.interestRate, data.savings.goal);

  const chart6 = Array.from({ length: 6 }, (_, i) => {
    const mi = (m - 5 + i + 12) % 12, yi = m - 5 + i < 0 ? y - 1 : y;
    const ex = byM(data.expenses, yi, mi), ic = byM(data.income, yi, mi);
    return { name: MONTHS_S[mi], Gastos: ex.reduce((s, e) => s + e.amount, 0), Ingresos: ic.reduce((s, i) => s + i.amount, 0) };
  });

  const catData = CATEGORIES.map((cat) => ({
    name: cat, value: curExp.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0), color: CAT_COLORS[cat],
  })).filter((c) => c.value > 0).sort((a, b) => b.value - a.value);

  const recent = [...data.expenses].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6);

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 22, fontWeight: 700 }}>Panel Financiero</div>
        <div style={{ fontSize: 13, color: C.muted }}>{MONTHS_L[m]} {y} · Tu economía personal en tiempo real</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 16 }}>
        <KPI label="Balance Total" value={COP(totalBal)} color={C.primary} icon="💰" sub="Cuentas + ahorro" />
        <KPI label="Ingresos del Mes" value={COP(totalInc)} color={C.info} icon="📈" />
        <KPI label="Gastos del Mes" value={COP(totalExp)} color={C.danger} icon="💸" sub={`${expChg > 0 ? "+" : ""}${expChg}% vs mes anterior`} />
        <KPI label="Flujo Neto" value={COP(totalInc - totalExp)} color={totalInc >= totalExp ? C.primary : C.danger} icon="⚖️" sub={totalInc >= totalExp ? "Positivo ✓" : "Déficit ⚠️"} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>📊 Flujo de Caja — Últimos 6 Meses</div>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={chart6} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a2540" />
              <XAxis dataKey="name" stroke={C.darker} fontSize={11} />
              <YAxis stroke={C.darker} fontSize={10} tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`} />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="Ingresos" fill={C.primary} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Gastos" fill={C.danger} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div style={{ display: "flex", gap: 16, marginTop: 8, fontSize: 12, color: C.muted }}>
            <span><span style={{ color: C.primary }}>●</span> Ingresos</span>
            <span><span style={{ color: C.danger }}>●</span> Gastos</span>
          </div>
        </div>

        <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 14 }}>🥧 Gastos por Categoría</div>
          {catData.length > 0 ? (
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <ResponsiveContainer width={120} height={120}>
                <PieChart>
                  <Pie data={catData} cx="50%" cy="50%" innerRadius={36} outerRadius={58} dataKey="value" paddingAngle={2}>
                    {catData.map((c, i) => <Cell key={i} fill={c.color} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div style={{ flex: 1, overflow: "hidden" }}>
                {catData.slice(0, 6).map((cat, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: cat.color, flexShrink: 0 }} />
                      <span style={{ fontSize: 11, color: C.muted, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{cat.name}</span>
                    </div>
                    <span style={{ fontSize: 11, ...mono, flexShrink: 0, marginLeft: 4 }}>{COP(cat.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ color: C.muted, textAlign: "center", padding: 40, fontSize: 13 }}>Sin gastos este mes</div>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 14 }}>🎯 Meta de Ahorro — {COP(data.savings.goal)}</div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
            <div>
              <div style={{ fontSize: 24, fontWeight: 700, ...mono, color: C.secondary }}>{COP(data.savings.capital)}</div>
              <div style={{ fontSize: 12, color: C.muted }}>Ahorro acumulado</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: C.primary }}>{goalPct.toFixed(1)}%</div>
              <div style={{ fontSize: 12, color: C.muted }}>{mLeft} meses restantes</div>
            </div>
          </div>
          <PBar value={data.savings.capital} max={data.savings.goal} accent={C.secondary} />
          <div style={{ marginTop: 10, fontSize: 12, color: C.muted }}>
            {COP(data.savings.monthlyContribution)}/mes · Tasa {(data.savings.interestRate * 100).toFixed(0)}% EA · Interés compuesto
          </div>
          {data.cards.map((card) => (
            <div key={card.id} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderTop: "1px solid #0d1220", marginTop: 6, fontSize: 12 }}>
              <span style={{ color: C.muted }}>{card.name}</span>
              <span style={{ ...mono, color: card.balance >= 0 ? C.text : C.danger, fontWeight: 600 }}>{COP(card.balance)}</span>
            </div>
          ))}
        </div>

        <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 14 }}>⚡ Últimos Movimientos</div>
          {recent.map((e) => (
            <div key={e.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px solid #0d1220" }}>
              <div style={{ overflow: "hidden" }}>
                <div style={{ fontSize: 13, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.description || e.category}</div>
                <div style={{ fontSize: 11, color: C.muted }}>{e.date} · <Tag text={e.category} color={CAT_COLORS[e.category]} /></div>
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, ...mono, color: C.danger, flexShrink: 0, marginLeft: 10 }}>-{COP(e.amount)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── PAGE: GASTOS ──────────────────────────────────────────────────────────
function Gastos({ data, saveData }) {
  const now = new Date();
  const [showForm, setShowForm] = useState(false);
  const [filterM, setFilterM] = useState(now.getMonth());
  const [filterY] = useState(now.getFullYear());
  const [filterCat, setFilterCat] = useState("Todas");
  const [editId, setEditId] = useState(null);
  const blank = { date: now.toISOString().split("T")[0], category: "Alimentación", amount: "", method: "Nequi", description: "", isFixed: false };
  const [form, setForm] = useState(blank);

  const filtered = data.expenses
    .filter((e) => { const d = new Date(e.date); return d.getMonth() === filterM && d.getFullYear() === filterY && (filterCat === "Todas" || e.category === filterCat); })
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const total = filtered.reduce((s, e) => s + e.amount, 0);

  const openAdd = () => { setEditId(null); setForm(blank); setShowForm(true); };
  const openEdit = (e) => { setEditId(e.id); setForm({ ...e, amount: String(e.amount) }); setShowForm(true); };

  const handleSave = () => {
    const amt = parseFloat(String(form.amount).replace(/\./g, "").replace(",", "."));
    if (!form.date || isNaN(amt) || amt <= 0) return;
    const entry = { ...form, amount: amt, id: editId || data.nextId };
    const newExp = editId ? data.expenses.map((e) => (e.id === editId ? entry : e)) : [entry, ...data.expenses];
    saveData({ ...data, expenses: newExp, nextId: editId ? data.nextId : data.nextId + 1 });
    setShowForm(false);
  };

  const handleDel = (id) => saveData({ ...data, expenses: data.expenses.filter((e) => e.id !== id) });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>Registro de Gastos</div>
          <div style={{ fontSize: 13, color: C.muted }}>
            {MONTHS_L[filterM]} · Total: <span style={{ color: C.danger, fontWeight: 700, ...mono }}>{COP(total)}</span>
          </div>
        </div>
        <button style={btnP} onClick={openAdd}>+ Agregar Gasto</button>
      </div>

      <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 14, marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <select style={{ ...sel, flex: 1, minWidth: 130 }} value={filterM} onChange={(e) => setFilterM(+e.target.value)}>
            {MONTHS_L.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
          <select style={{ ...sel, flex: 1, minWidth: 130 }} value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
            <option>Todas</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <span style={{ fontSize: 12, color: C.muted }}>{filtered.length} registros</span>
        </div>
      </div>

      <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 0, overflow: "hidden" }}>
        {filtered.length === 0 ? (
          <div style={{ color: C.muted, textAlign: "center", padding: 48, fontSize: 13 }}>No hay gastos en este período</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {["Fecha", "Descripción", "Categoría", "Método", "Tipo", "Valor", ""].map((h) => (
                  <th key={h} style={{ fontSize: 10, color: C.muted, textAlign: "left", padding: "10px 12px", borderBottom: C.border, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id} style={{ borderBottom: "1px solid #0d1220" }}>
                  <td style={{ padding: "9px 12px", fontSize: 12, color: C.muted, ...mono }}>{e.date}</td>
                  <td style={{ padding: "9px 12px", fontSize: 13 }}>{e.description || "—"}</td>
                  <td style={{ padding: "9px 12px" }}><Tag text={e.category} color={CAT_COLORS[e.category]} /></td>
                  <td style={{ padding: "9px 12px", fontSize: 12, color: C.muted }}>{e.method}</td>
                  <td style={{ padding: "9px 12px" }}><span style={{ fontSize: 11, color: e.isFixed ? C.info : C.muted }}>{e.isFixed ? "🔁 Fijo" : "Variable"}</span></td>
                  <td style={{ padding: "9px 12px", fontSize: 13, fontWeight: 700, ...mono, color: C.danger, whiteSpace: "nowrap" }}>-{COP(e.amount)}</td>
                  <td style={{ padding: "9px 12px" }}>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button style={{ ...btnD, background: C.info + "18", color: C.info }} onClick={() => openEdit(e)}>✏</button>
                      <button style={btnD} onClick={() => handleDel(e.id)}>🗑</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={showForm} onClose={() => setShowForm(false)} title={editId ? "Editar Gasto" : "Nuevo Gasto"}>
        <Field label="Fecha"><input type="date" style={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Categoría">
            <select style={sel} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Método de Pago">
            <select style={sel} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Valor (COP)"><input type="number" placeholder="45000" style={inp} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        <Field label="Descripción (opcional)"><input type="text" placeholder="¿En qué fue?" style={inp} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
          <input type="checkbox" id="isFixed" checked={form.isFixed} onChange={(e) => setForm({ ...form, isFixed: e.target.checked })} />
          <label htmlFor="isFixed" style={{ fontSize: 13, color: C.muted, cursor: "pointer" }}>🔁 Gasto fijo / recurrente</label>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button style={btnP} onClick={handleSave}>{editId ? "Guardar Cambios" : "Registrar Gasto"}</button>
          <button style={btnS} onClick={() => setShowForm(false)}>Cancelar</button>
        </div>
      </Modal>
    </div>
  );
}

// ── PAGE: INGRESOS ────────────────────────────────────────────────────────
function Ingresos({ data, saveData }) {
  const now = new Date();
  const [showForm, setShowForm] = useState(false);
  const [filterM, setFilterM] = useState(now.getMonth());
  const blank = { date: now.toISOString().split("T")[0], source: "Salario", amount: "", description: "", isMonthly: false };
  const [form, setForm] = useState(blank);

  const curY = now.getFullYear();
  const filtered = data.income
    .filter((i) => { const d = new Date(i.date); return d.getMonth() === filterM && d.getFullYear() === curY; })
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const total = filtered.reduce((s, i) => s + i.amount, 0);
  const bySource = INC_SOURCES.map((src) => ({ src, tot: filtered.filter((i) => i.source === src).reduce((s, i) => s + i.amount, 0) })).filter((x) => x.tot > 0);

  const handleSave = () => {
    const amt = parseFloat(String(form.amount).replace(/\./g, "").replace(",", "."));
    if (!form.date || isNaN(amt) || amt <= 0) return;
    saveData({ ...data, income: [{ ...form, amount: amt, id: data.nextId }, ...data.income], nextId: data.nextId + 1 });
    setShowForm(false);
    setForm(blank);
  };

  const handleDel = (id) => saveData({ ...data, income: data.income.filter((i) => i.id !== id) });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>Registro de Ingresos</div>
          <div style={{ fontSize: 13, color: C.muted }}>{MONTHS_L[filterM]} · Total: <span style={{ color: C.primary, fontWeight: 700, ...mono }}>{COP(total)}</span></div>
        </div>
        <button style={btnP} onClick={() => setShowForm(true)}>+ Agregar Ingreso</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr", gap: 16 }}>
        <div>
          <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20, marginBottom: 14 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>📅 Filtrar</div>
            <select style={sel} value={filterM} onChange={(e) => setFilterM(+e.target.value)}>
              {MONTHS_L.map((m, i) => <option key={i} value={i}>{m}</option>)}
            </select>
          </div>
          <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>📊 Por Fuente</div>
            {bySource.length === 0 ? (
              <div style={{ color: C.muted, fontSize: 12 }}>Sin ingresos este mes</div>
            ) : bySource.map(({ src, tot }) => (
              <div key={src} style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
                  <span style={{ color: C.muted }}>{src}</span>
                  <span style={{ ...mono, color: C.primary, fontWeight: 700 }}>{COP(tot)}</span>
                </div>
                <PBar value={tot} max={total} accent={C.primary} />
              </div>
            ))}
            <div style={{ borderTop: C.border, paddingTop: 12, marginTop: 4, display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>Total</span>
              <span style={{ ...mono, color: C.primary, fontWeight: 700 }}>{COP(total)}</span>
            </div>
          </div>
        </div>

        <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 14 }}>📋 Registros</div>
          {filtered.length === 0 ? (
            <div style={{ color: C.muted, textAlign: "center", padding: 40, fontSize: 13 }}>Sin ingresos este mes</div>
          ) : filtered.map((i) => (
            <div key={i.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #0d1220" }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{i.description || i.source}</div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{i.date} · <Tag text={i.source} color={C.primary} /> {i.isMonthly && <span style={{ fontSize: 10, color: C.info, marginLeft: 4 }}>🔁 Mensual</span>}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 15, fontWeight: 700, ...mono, color: C.primary }}>+{COP(i.amount)}</span>
                <button style={btnD} onClick={() => handleDel(i.id)}>🗑</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Nuevo Ingreso">
        <Field label="Fecha"><input type="date" style={inp} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Fuente">
            <select style={sel} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
              {INC_SOURCES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Valor (COP)"><input type="number" placeholder="2200000" style={inp} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        </div>
        <Field label="Descripción"><input type="text" placeholder="¿De dónde viene?" style={inp} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
          <input type="checkbox" id="isMonthly" checked={form.isMonthly} onChange={(e) => setForm({ ...form, isMonthly: e.target.checked })} />
          <label htmlFor="isMonthly" style={{ fontSize: 13, color: C.muted, cursor: "pointer" }}>🔁 Ingreso mensual recurrente</label>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button style={btnP} onClick={handleSave}>Registrar Ingreso</button>
          <button style={btnS} onClick={() => setShowForm(false)}>Cancelar</button>
        </div>
      </Modal>
    </div>
  );
}

// ── PAGE: PRESUPUESTO ─────────────────────────────────────────────────────
function Presupuesto({ data, saveData }) {
  const now = new Date();
  const [filterM, setFilterM] = useState(now.getMonth());
  const curY = now.getFullYear();
  const [editCat, setEditCat] = useState(null);
  const [editVal, setEditVal] = useState("");

  const spentFor = (cat) =>
    data.expenses
      .filter((e) => { const d = new Date(e.date); return d.getMonth() === filterM && d.getFullYear() === curY && e.category === cat; })
      .reduce((s, e) => s + e.amount, 0);

  const rows = Object.entries(data.budgets).map(([cat, budget]) => {
    const spent = spentFor(cat);
    return { cat, budget, spent, pct: budget > 0 ? (spent / budget) * 100 : 0, left: budget - spent };
  }).sort((a, b) => b.pct - a.pct);

  const totBudget = rows.reduce((s, r) => s + r.budget, 0);
  const totSpent = rows.reduce((s, r) => s + r.spent, 0);

  const saveBudget = () => {
    const val = parseFloat(editVal.replace(/\./g, "").replace(",", "."));
    if (!isNaN(val) && val >= 0) saveData({ ...data, budgets: { ...data.budgets, [editCat]: val } });
    setEditCat(null);
  };

  const alerts = rows.filter((r) => r.pct > 80);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>Presupuestos Mensuales</div>
          <div style={{ fontSize: 13, color: C.muted }}>Haz clic en el valor presupuestado para editar · {MONTHS_L[filterM]}</div>
        </div>
        <select style={{ ...sel, width: "auto" }} value={filterM} onChange={(e) => setFilterM(+e.target.value)}>
          {MONTHS_L.map((m, i) => <option key={i} value={i}>{m}</option>)}
        </select>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginBottom: 16 }}>
        <KPI label="Presupuesto Total" value={COP(totBudget)} color={C.info} />
        <KPI label="Gastado" value={COP(totSpent)} color={totSpent > totBudget ? C.danger : C.primary} sub={`${((totSpent / totBudget) * 100).toFixed(0)}% del total`} />
        <KPI label="Disponible" value={COP(totBudget - totSpent)} color={totBudget > totSpent ? C.primary : C.danger} />
      </div>

      {alerts.length > 0 && (
        <div style={{ background: "#ef476f12", border: "1px solid #ef476f30", borderRadius: 10, padding: "12px 16px", marginBottom: 14, fontSize: 13 }}>
          ⚠️ <strong>Alertas:</strong> {alerts.map((a) => `${a.cat} al ${a.pct.toFixed(0)}%`).join(" · ")}
        </div>
      )}

      <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 24 }}>
        {rows.map(({ cat, budget, spent, pct, left }) => (
          <div key={cat} style={{ marginBottom: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: CAT_COLORS[cat] || C.primary }} />
                <span style={{ fontSize: 14, fontWeight: 500 }}>{cat}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: pct > 100 ? C.danger : pct > 80 ? C.secondary : C.muted }}>
                  {pct.toFixed(0)}%
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
                <span style={{ ...mono, color: C.danger }}>{COP(spent)}</span>
                <span style={{ color: C.darker }}>de</span>
                {editCat === cat ? (
                  <div style={{ display: "flex", gap: 4 }}>
                    <input style={{ ...inp, width: 120, padding: "5px 8px" }} value={editVal} onChange={(e) => setEditVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveBudget()} autoFocus />
                    <button style={{ ...btnP, padding: "5px 12px", fontSize: 12 }} onClick={saveBudget}>✓</button>
                  </div>
                ) : (
                  <span style={{ ...mono, fontWeight: 700, color: C.secondary, cursor: "pointer", textDecoration: "underline dotted" }} title="Clic para editar" onClick={() => { setEditCat(cat); setEditVal(String(budget)); }}>
                    {COP(budget)}
                  </span>
                )}
                <span style={{ fontSize: 12, ...mono, fontWeight: 600, color: left >= 0 ? C.primary : C.danger, minWidth: 90, textAlign: "right" }}>
                  {left >= 0 ? "+" : ""}{COP(left)}
                </span>
              </div>
            </div>
            <PBar value={spent} max={budget || 1} accent={CAT_COLORS[cat]} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── PAGE: METAS & CDT ─────────────────────────────────────────────────────
function Metas({ data, saveData }) {
  const sv = data.savings;
  const [cfg, setCfg] = useState({ ...sv });
  const [projM, setProjM] = useState(36);
  const [saved, setSaved] = useState(false);

  const mLeft = monthsToGoal(cfg.capital, cfg.monthlyContribution, cfg.interestRate, cfg.goal);
  const goalDate = new Date();
  goalDate.setMonth(goalDate.getMonth() + mLeft);

  const pts = useMemo(() => projectSavings(cfg.capital, cfg.monthlyContribution, cfg.interestRate, Math.min(projM, 72)), [cfg, projM]);
  const chartData = pts.filter((_, i) => i % Math.max(1, Math.floor(pts.length / 18)) === 0 || i === pts.length - 1)
    .map((p) => ({ name: `M${p.m}`, Total: p.total, Meta: cfg.goal }));

  const r = monthlyRate(cfg.interestRate);
  const int1 = Math.round(cfg.capital * r);
  const scenarios = [0.8, 1, 1.2].map((f, i) => {
    const mc = Math.round(cfg.monthlyContribution * f);
    return { name: ["Conservador", "Realista", "Agresivo"][i], mc, months: monthsToGoal(cfg.capital, mc, cfg.interestRate, cfg.goal) };
  });

  const handleSave = () => {
    saveData({ ...data, savings: { goal: +cfg.goal, capital: +cfg.capital, monthlyContribution: +cfg.monthlyContribution, interestRate: +cfg.interestRate } });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const pct = Math.min((cfg.capital / cfg.goal) * 100, 100);

  return (
    <div>
      <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Metas de Ahorro & Simulador CDT</div>
      <div style={{ fontSize: 13, color: C.muted, marginBottom: 20 }}>Interés compuesto · VF = C(1+r)ⁿ + A·[(1+r)ⁿ−1]/r · Tasa mensual = (1+EA)^(1/12)−1</div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>⚙️ Configuración</div>
          <Field label="🎯 Meta de ahorro (COP)"><input type="number" style={inp} value={cfg.goal} onChange={(e) => setCfg({ ...cfg, goal: +e.target.value })} /></Field>
          <Field label="💰 Capital actual (COP)"><input type="number" style={inp} value={cfg.capital} onChange={(e) => setCfg({ ...cfg, capital: +e.target.value })} /></Field>
          <Field label="📆 Aporte mensual (COP)"><input type="number" style={inp} value={cfg.monthlyContribution} onChange={(e) => setCfg({ ...cfg, monthlyContribution: +e.target.value })} /></Field>
          <Field label="📊 Tasa de interés EA (Ej: 0.10 = 10% anual)"><input type="number" step="0.001" min="0" max="1" style={inp} value={cfg.interestRate} onChange={(e) => setCfg({ ...cfg, interestRate: +e.target.value })} /></Field>
          <Field label={`📅 Proyección: ${projM} meses (${(projM / 12).toFixed(1)} años)`}>
            <input type="range" min={6} max={120} value={projM} onChange={(e) => setProjM(+e.target.value)} style={{ width: "100%" }} />
          </Field>
          <button style={{ ...btnP, width: "100%" }} onClick={handleSave}>{saved ? "✓ Guardado!" : "💾 Guardar Configuración"}</button>

          <div style={{ marginTop: 16, background: "#1a2540", borderRadius: 10, padding: 14 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <div style={{ fontSize: 11, color: C.muted }}>Tasa mensual efectiva</div>
                <div style={{ fontSize: 16, fontWeight: 700, ...mono, color: C.info }}>{(r * 100).toFixed(4)}%</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: C.muted }}>Interés mes 1</div>
                <div style={{ fontSize: 16, fontWeight: 700, ...mono, color: C.primary }}>{COP(int1)}</div>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20, marginBottom: 14 }}>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 14 }}>📊 Resultado Proyectado</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
              <div style={{ textAlign: "center", padding: 14, background: "#1a2540", borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: C.muted }}>Meta en</div>
                <div style={{ fontSize: 26, fontWeight: 700, color: C.secondary, ...mono }}>{mLeft}</div>
                <div style={{ fontSize: 11, color: C.muted }}>meses · {(mLeft / 12).toFixed(1)} años</div>
              </div>
              <div style={{ textAlign: "center", padding: 14, background: "#1a2540", borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: C.muted }}>Fecha estimada</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: C.primary }}>{goalDate.toLocaleDateString("es-CO", { month: "long", year: "numeric" })}</div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{pct.toFixed(1)}% completado</div>
              </div>
            </div>
            <PBar value={cfg.capital} max={cfg.goal} accent={C.secondary} />
            <div style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>{COP(cfg.capital)} de {COP(cfg.goal)}</div>
          </div>

          <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20 }}>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>🔮 Escenarios</div>
            {scenarios.map((sc) => (
              <div key={sc.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #0d1220" }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{sc.name}</div>
                  <div style={{ fontSize: 11, color: C.muted }}>{COP(sc.mc)}/mes</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 14, fontWeight: 700, ...mono, color: C.secondary }}>{sc.months} meses</div>
                  <div style={{ fontSize: 11, color: C.muted }}>{(sc.months / 12).toFixed(1)} años</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>📈 Proyección de Crecimiento con Interés Compuesto</div>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={C.primary} stopOpacity={0.25} />
                <stop offset="95%" stopColor={C.primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a2540" />
            <XAxis dataKey="name" stroke={C.darker} fontSize={11} />
            <YAxis stroke={C.darker} fontSize={10} tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`} />
            <Tooltip content={<ChartTip />} />
            <Area type="monotone" dataKey="Total" name="Ahorro Proyectado" stroke={C.primary} fill="url(#gTotal)" strokeWidth={2.5} dot={false} />
            <Area type="monotone" dataKey="Meta" name="Meta" stroke={C.secondary} fill="none" strokeWidth={2} strokeDasharray="6 4" dot={false} />
          </AreaChart>
        </ResponsiveContainer>
        <div style={{ display: "flex", gap: 20, marginTop: 10, fontSize: 12, color: C.muted }}>
          <span><span style={{ color: C.primary }}>—</span> Proyección (capital + aportes + interés)</span>
          <span><span style={{ color: C.secondary }}>---</span> Meta {COP(cfg.goal)}</span>
        </div>
      </div>
    </div>
  );
}

// ── PAGE: TARJETAS ────────────────────────────────────────────────────────
function Tarjetas({ data, saveData }) {
  const [showForm, setShowForm] = useState(false);
  const [editCard, setEditCard] = useState(null);
  const blank = { name: "", type: "savings", balance: "", limit: "", cutDate: "", payDate: "", color: "#06d6a0" };
  const [form, setForm] = useState(blank);

  const liquid = data.cards.filter((c) => c.type !== "credit").reduce((s, c) => s + c.balance, 0);
  const debt = data.cards.filter((c) => c.type === "credit" && c.balance < 0).reduce((s, c) => s + Math.abs(c.balance), 0);
  const typeLabel = { digital: "Billetera Digital", savings: "Cuenta Ahorros", checking: "Cuenta Corriente", credit: "Tarjeta Crédito" };
  const palette = ["#06d6a0","#4da6ff","#ffd166","#ef476f","#b794f4","#ec4899","#f59e0b","#8b5cf6","#68d391","#fc8181"];

  const openEdit = (card) => { setEditCard(card.id); setForm({ ...card, balance: String(card.balance), limit: card.limit || "", cutDate: card.cutDate || "", payDate: card.payDate || "" }); setShowForm(true); };
  const openAdd = () => { setEditCard(null); setForm(blank); setShowForm(true); };

  const handleSave = () => {
    if (!form.name || form.balance === "") return;
    const card = { name: form.name, type: form.type, balance: parseFloat(form.balance) || 0, limit: form.limit ? parseFloat(form.limit) : null, cutDate: form.cutDate ? +form.cutDate : null, payDate: form.payDate ? +form.payDate : null, color: form.color };
    if (editCard) {
      saveData({ ...data, cards: data.cards.map((c) => c.id === editCard ? { ...c, ...card } : c) });
    } else {
      saveData({ ...data, cards: [...data.cards, { ...card, id: data.nextId }], nextId: data.nextId + 1 });
    }
    setShowForm(false);
  };

  const handleDel = (id) => saveData({ ...data, cards: data.cards.filter((c) => c.id !== id) });

  const quickUpdate = (id, newBal) => {
    const val = parseFloat(newBal);
    if (!isNaN(val)) saveData({ ...data, cards: data.cards.map((c) => c.id === id ? { ...c, balance: val } : c) });
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>Tarjetas y Cuentas</div>
          <div style={{ fontSize: 13, color: C.muted }}>Actualiza el saldo escribiendo y presionando Enter</div>
        </div>
        <button style={btnP} onClick={openAdd}>+ Agregar Cuenta</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginBottom: 16 }}>
        <KPI label="Efectivo y Digital" value={COP(liquid)} color={C.primary} sub="Disponible inmediato" />
        <KPI label="Deuda en Crédito" value={COP(debt)} color={C.danger} sub="Saldo pendiente" />
        <KPI label="Patrimonio Neto" value={COP(liquid - debt)} color={liquid >= debt ? C.primary : C.danger} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))", gap: 14 }}>
        {data.cards.map((card) => {
          const isCredit = card.type === "credit";
          const usedAmt = isCredit ? Math.abs(Math.min(card.balance, 0)) : 0;
          const usedPct = isCredit && card.limit ? (usedAmt / card.limit) * 100 : 0;
          return (
            <div key={card.id} style={{ background: C.card, border: C.border, borderRadius: 16, padding: 20, position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 4, background: card.color }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{card.name}</div>
                  <div style={{ fontSize: 11, color: C.muted }}>{typeLabel[card.type] || card.type}</div>
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  <button style={{ ...btnD, background: C.info + "18", color: C.info }} onClick={() => openEdit(card)}>✏</button>
                  <button style={btnD} onClick={() => handleDel(card.id)}>🗑</button>
                </div>
              </div>
              <div style={{ fontSize: 26, fontWeight: 700, ...mono, color: card.balance >= 0 ? card.color : C.danger, marginBottom: 8 }}>{COP(card.balance)}</div>
              {isCredit && card.limit && (
                <>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 5 }}>Cupo: {COP(card.limit)} · Usado: {usedPct.toFixed(0)}%</div>
                  <PBar value={usedAmt} max={card.limit} accent={card.color} />
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>{card.cutDate && `Corte día ${card.cutDate}`}{card.payDate && ` · Pago día ${card.payDate}`}</div>
                </>
              )}
              <div style={{ marginTop: 12 }}>
                <input type="number" placeholder="Actualizar saldo…" style={{ ...inp, fontSize: 12, padding: "6px 10px" }}
                  onKeyDown={(e) => { if (e.key === "Enter" && e.target.value !== "") { quickUpdate(card.id, e.target.value); e.target.value = ""; } }} />
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={showForm} onClose={() => setShowForm(false)} title={editCard ? "Editar Cuenta" : "Nueva Cuenta / Tarjeta"}>
        <Field label="Nombre (ej: Nequi, Bancolombia Ahorros)"><input type="text" style={inp} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Tipo">
            <select style={sel} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="digital">Billetera Digital</option>
              <option value="savings">Cuenta Ahorros</option>
              <option value="checking">Cuenta Corriente</option>
              <option value="credit">Tarjeta Crédito</option>
            </select>
          </Field>
          <Field label="Saldo Actual (COP)"><input type="number" style={inp} value={form.balance} onChange={(e) => setForm({ ...form, balance: e.target.value })} /></Field>
        </div>
        {form.type === "credit" && (
          <>
            <Field label="Cupo Total (COP)"><input type="number" style={inp} value={form.limit} onChange={(e) => setForm({ ...form, limit: e.target.value })} /></Field>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Field label="Día de corte"><input type="number" min={1} max={31} style={inp} value={form.cutDate} onChange={(e) => setForm({ ...form, cutDate: e.target.value })} /></Field>
              <Field label="Día de pago"><input type="number" min={1} max={31} style={inp} value={form.payDate} onChange={(e) => setForm({ ...form, payDate: e.target.value })} /></Field>
            </div>
          </>
        )}
        <Field label="Color">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 4 }}>
            {palette.map((col) => (
              <div key={col} onClick={() => setForm({ ...form, color: col })} style={{ width: 28, height: 28, borderRadius: "50%", background: col, cursor: "pointer", border: form.color === col ? "3px solid white" : "3px solid transparent", transition: "border 0.2s" }} />
            ))}
          </div>
        </Field>
        <div style={{ display: "flex", gap: 10 }}>
          <button style={btnP} onClick={handleSave}>{editCard ? "Guardar Cambios" : "Agregar"}</button>
          <button style={btnS} onClick={() => setShowForm(false)}>Cancelar</button>
        </div>
      </Modal>
    </div>
  );
}

// ── PAGE: PRÉSTAMOS ───────────────────────────────────────────────────────
function Prestamos({ data, saveData }) {
  const [showForm, setShowForm] = useState(false);
  const blank = { name: "Crédito", principal: "", rateEA: "0.1125", periods: "12", paidPeriods: "0" };
  const [form, setForm] = useState(blank);

  const markPaid = (loanId, n) => saveData({ ...data, loans: data.loans.map((l) => l.id === loanId ? { ...l, paidPeriods: n } : l) });
  const delLoan = (id) => saveData({ ...data, loans: data.loans.filter((l) => l.id !== id) });
  const addLoan = () => {
    const l = { id: data.nextId, name: form.name, principal: +form.principal, rateEA: +form.rateEA, periods: +form.periods, paidPeriods: +form.paidPeriods, payment: Math.round(loanPayment(+form.principal, +form.rateEA, +form.periods)) };
    saveData({ ...data, loans: [...data.loans, l], nextId: data.nextId + 1 });
    setShowForm(false);
    setForm(blank);
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>Gestión de Préstamos</div>
          <div style={{ fontSize: 13, color: C.muted }}>Tabla de amortización y seguimiento de pagos</div>
        </div>
        <button style={btnP} onClick={() => setShowForm(true)}>+ Agregar Préstamo</button>
      </div>

      {data.loans.length === 0 && (
        <div style={{ background: C.card, border: C.border, borderRadius: 12, padding: 60, textAlign: "center", color: C.muted }}>
          No hay préstamos registrados.<br /><span style={{ fontSize: 12 }}>Usa el botón de arriba para agregar uno.</span>
        </div>
      )}

      {data.loans.map((loan) => {
        const r = monthlyRate(loan.rateEA);
        const pmt = loanPayment(loan.principal, loan.rateEA, loan.periods);
        const rows = [];
        let saldo = loan.principal;
        for (let i = 1; i <= loan.periods; i++) {
          const interes = saldo * r;
          const capital = pmt - interes;
          saldo = Math.max(saldo - capital, 0);
          rows.push({ mes: i, cuota: Math.round(pmt), interes: Math.round(interes), capital: Math.round(capital), saldoFin: Math.round(saldo), paid: i <= loan.paidPeriods });
        }
        const totalPagado = rows.slice(0, loan.paidPeriods).reduce((s, r) => s + r.cuota, 0);
        const saldoPend = rows[Math.max(loan.paidPeriods - 1, 0)]?.saldoFin || loan.principal;

        return (
          <div key={loan.id} style={{ background: C.card, border: C.border, borderRadius: 12, padding: 20, marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{loan.name}</div>
              <button style={btnD} onClick={() => delLoan(loan.id)}>🗑 Eliminar</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 16 }}>
              <KPI label="Monto Original" value={COP(loan.principal)} color={C.info} />
              <KPI label="Cuota Mensual" value={COP(pmt)} color={C.secondary} />
              <KPI label="Total Pagado" value={COP(totalPagado)} color={C.primary} sub={`${loan.paidPeriods}/${loan.periods} cuotas`} />
              <KPI label="Saldo Pendiente" value={COP(saldoPend)} color={C.danger} sub={`Tasa EA ${(loan.rateEA * 100).toFixed(2)}%`} />
            </div>
            <div style={{ marginBottom: 14 }}>
              <PBar value={loan.paidPeriods} max={loan.periods} accent={C.primary} />
              <div style={{ fontSize: 12, color: C.muted, marginTop: 5 }}>{loan.paidPeriods} de {loan.periods} cuotas pagadas</div>
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              {loan.paidPeriods > 0 && <button style={btnS} onClick={() => markPaid(loan.id, loan.paidPeriods - 1)}>← Deshacer pago</button>}
              {loan.paidPeriods < loan.periods && <button style={btnP} onClick={() => markPaid(loan.id, loan.paidPeriods + 1)}>✓ Marcar cuota {loan.paidPeriods + 1} pagada</button>}
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr>
                    {["#", "Cuota", "Interés", "Capital", "Saldo Final", "Estado"].map((h) => (
                      <th key={h} style={{ fontSize: 10, color: C.muted, textAlign: "right", padding: "6px 10px", borderBottom: C.border, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.mes} style={{ borderBottom: "1px solid #0d1220", background: row.paid ? "#06d6a008" : "transparent" }}>
                      <td style={{ padding: "7px 10px", textAlign: "right", color: C.muted, ...mono }}>{row.mes}</td>
                      <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 700, color: C.secondary, ...mono }}>{COP(row.cuota)}</td>
                      <td style={{ padding: "7px 10px", textAlign: "right", color: C.danger, ...mono }}>{COP(row.interes)}</td>
                      <td style={{ padding: "7px 10px", textAlign: "right", color: C.primary, ...mono }}>{COP(row.capital)}</td>
                      <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 600, ...mono }}>{COP(row.saldoFin)}</td>
                      <td style={{ padding: "7px 10px", textAlign: "right" }}>
                        <Tag text={row.paid ? "✓ Pagado" : "Pendiente"} color={row.paid ? C.primary : C.muted} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Nuevo Préstamo">
        <Field label="Nombre del crédito"><input type="text" style={inp} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Monto (COP)"><input type="number" style={inp} value={form.principal} onChange={(e) => setForm({ ...form, principal: e.target.value })} /></Field>
          <Field label="Tasa EA (ej: 0.1125)"><input type="number" step="0.001" style={inp} value={form.rateEA} onChange={(e) => setForm({ ...form, rateEA: e.target.value })} /></Field>
          <Field label="Períodos (meses)"><input type="number" style={inp} value={form.periods} onChange={(e) => setForm({ ...form, periods: e.target.value })} /></Field>
          <Field label="Cuotas ya pagadas"><input type="number" style={inp} value={form.paidPeriods} onChange={(e) => setForm({ ...form, paidPeriods: e.target.value })} /></Field>
        </div>
        {form.principal && form.rateEA && form.periods && (
          <div style={{ background: "#1a2540", borderRadius: 8, padding: 12, marginBottom: 14, fontSize: 13 }}>
            Cuota mensual estimada: <strong style={{ color: C.secondary, ...mono }}>{COP(loanPayment(+form.principal, +form.rateEA, +form.periods))}</strong>
          </div>
        )}
        <div style={{ display: "flex", gap: 10 }}>
          <button style={btnP} onClick={addLoan}>Agregar Préstamo</button>
          <button style={btnS} onClick={() => setShowForm(false)}>Cancelar</button>
        </div>
      </Modal>
    </div>
  );
}

// ── APP ROOT ──────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("dashboard");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const dataRef = useRef(null);

  useEffect(() => {
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=Space+Mono:wght@400;700&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    loadData();
    return () => { try { document.head.removeChild(link); } catch {} };
  }, []);

const loadData = () => {
  try {
    const r = localStorage.getItem('finanzas:v1');
    setData(r ? JSON.parse(r) : SEED);
  } catch { setData(SEED); }
  setLoading(false);
};

const saveData = (newData) => {
  setData(newData);
  dataRef.current = newData;
  localStorage.setItem('finanzas:v1',
    JSON.stringify(newData));
  setStatus('✓ guardado');
  setTimeout(() => setStatus(''), 2000);
  updateSidebar && updateSidebar();
};

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: C.bg, color: C.primary, flexDirection: "column", gap: 14, fontFamily: "sans-serif" }}>
      <div style={{ fontSize: 40 }}>💹</div>
      <div style={{ fontSize: 18, fontWeight: 700 }}>Cargando FinanzasCO…</div>
    </div>
  );

  const NAV = [
    { id: "dashboard", icon: "🏠", label: "Dashboard" },
    { id: "gastos",    icon: "💸", label: "Gastos" },
    { id: "ingresos",  icon: "💰", label: "Ingresos" },
    { id: "presupuesto",icon:"📊", label: "Presupuesto" },
    { id: "metas",     icon: "🎯", label: "Metas & CDT" },
    { id: "tarjetas",  icon: "💳", label: "Tarjetas" },
    { id: "prestamos", icon: "🏦", label: "Préstamos" },
  ];

  const pct = ((data.savings.capital / data.savings.goal) * 100).toFixed(0);

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "'DM Sans',sans-serif", background: C.bg, color: C.text, overflow: "hidden" }}>
      {/* SIDEBAR */}
      <div style={{ width: 228, background: C.surface, borderRight: C.border, display: "flex", flexDirection: "column", flexShrink: 0 }}>
        <div style={{ padding: "20px 20px 14px", borderBottom: C.border, marginBottom: 6 }}>
          <div style={{ fontSize: 19, fontWeight: 700, color: C.primary }}>💹 FinanzasCO</div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>Economía Personal</div>
        </div>
        <div style={{ flex: 1, paddingTop: 4 }}>
          {NAV.map((n) => <NavItem key={n.id} {...n} active={page === n.id} onClick={() => setPage(n.id)} />)}
        </div>
        <div style={{ padding: "14px 20px", borderTop: C.border }}>
          <div style={{ fontSize: 10, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 3 }}>Ahorro acumulado</div>
          <div style={{ fontSize: 16, fontWeight: 700, ...mono, color: C.primary }}>{COP(data.savings.capital)}</div>
          <div style={{ marginTop: 6, marginBottom: 3 }}><PBar value={data.savings.capital} max={data.savings.goal} accent={C.secondary} /></div>
          <div style={{ fontSize: 10, color: C.muted }}>{pct}% de {COP(data.savings.goal)}</div>
          {status && <div style={{ fontSize: 10, color: C.primary, marginTop: 4 }}>{status}</div>}
        </div>
      </div>

      {/* MAIN */}
      <div style={{ flex: 1, overflowY: "auto" }}>
        <div style={{ padding: 24, maxWidth: 1240 }}>
          {page === "dashboard"   && <Dashboard data={data} />}
          {page === "gastos"      && <Gastos data={data} saveData={saveData} />}
          {page === "ingresos"    && <Ingresos data={data} saveData={saveData} />}
          {page === "presupuesto" && <Presupuesto data={data} saveData={saveData} />}
          {page === "metas"       && <Metas data={data} saveData={saveData} />}
          {page === "tarjetas"    && <Tarjetas data={data} saveData={saveData} />}
          {page === "prestamos"   && <Prestamos data={data} saveData={saveData} />}
        </div>
      </div>
    </div>
  );
}
