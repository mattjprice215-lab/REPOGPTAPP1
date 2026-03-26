import React, { useState, useMemo, useCallback } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

const fmt = (n) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n || 0);

const fmtK = (n) => {
  if (!n || Number.isNaN(n) || n < 0) return "$0";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return fmt(n);
};

const pct = (n, d = 1) => `${(+n || 0).toFixed(d)}%`;
const cl = (v, mn, mx) => Math.min(Math.max(+v || 0, mn), mx);
const CY = new Date().getFullYear();

let _uid = 0;
const uid = () => `i${++_uid}`;

const N = "#0F274A";
const B = "#1D4ED8";
const S = "#EEF4FF";
const BD = "#D7E0F2";
const MU = "#64748B";
const TX = "#132238";
const GR = "#059669";
const AM = "#C97A10";
const RD = "#DC2626";
const PT = "#2563EB";
const RT = "#059669";
const TXC = "#D97706";
const PS = "#7C3AED";
const SSC = "#0F766E";
const WMC = {
  retirement: "#1D4ED8",
  nonretire: "#059669",
  income: "#7C3AED",
  insurance: "#0F766E",
};

const ATYPES = {
  "401k": { label: "401k / 403b", hasMatch: true, color: B },
  rira: { label: "Roth IRA", hasMatch: false, color: RT },
  tira: { label: "Trad. IRA", hasMatch: false, color: "#6366F1" },
  brok: { label: "Brokerage", hasMatch: false, color: AM },
};

function mkAcct(type, pid) {
  return {
    id: uid(),
    pid,
    type,
    label: ATYPES[type].label,
    taxType: type === "brok" ? "taxable" : type === "rira" ? "roth" : "pretax",
    balance: 0,
    empPreTaxPct: 4,
    empPreTaxDollar: 400,
    empPreTaxMode: "pct",
    empRothPct: 2,
    empRothDollar: 100,
    empRothMode: "pct",
    erPct: 50,
    erCap: 6,
    erTax: "pretax",
    mode: "dollar",
    contribDollar: 300,
    contribPct: 5,
    growth: 7,
  };
}

function mkPerson(n) {
  const p = {
    id: uid(),
    name: n === 1 ? "You" : `Person ${n}`,
    age: 35,
    retireAge: 65,
    lifeExp: 90,
    salary: n === 1 ? 85000 : 72000,
    accounts: [],
  };
  p.accounts = [mkAcct("401k", p.id)];
  return p;
}

function acctStreams(a, salary) {
  if (a.type === "401k") {
    const ms = salary / 12;
    const ep = a.empPreTaxMode === "pct" ? ms * (a.empPreTaxPct / 100) : a.empPreTaxDollar || 0;
    const er = a.empRothMode === "pct" ? ms * (a.empRothPct / 100) : a.empRothDollar || 0;
    const tot = ep + er;
    const cap = ms * ((a.erCap || 0) / 100);
    const match = Math.min(tot, cap) * ((a.erPct || 0) / 100);
    const ept = a.erTax === "pretax";
    return { pt: ep + (ept ? match : 0), rt: er + (ept ? 0 : match), tx: 0, total: tot + match };
  }

  const mc = a.mode === "pct" ? (salary / 12) * (a.contribPct / 100) : a.contribDollar || 0;
  return {
    pt: a.taxType === "pretax" ? mc : 0,
    rt: a.taxType === "roth" ? mc : 0,
    tx: a.taxType === "taxable" ? mc : 0,
    total: mc,
  };
}

function projectYears(bal, dep, rate, yrs) {
  const r = rate / 100 / 12;
  let b = Math.max(0, bal || 0);
  const out = [Math.round(b)];
  for (let y = 1; y <= yrs; y++) {
    for (let m = 0; m < 12; m++) b = b * (1 + r) + dep;
    out.push(Math.round(Math.max(0, b)));
  }
  return out;
}

function projectDrawdown(bal, wPct, gPct, yrs) {
  const r = gPct / 100 / 12;
  let b = Math.max(0, bal || 0);
  const out = [Math.round(b)];
  for (let y = 1; y <= yrs; y++) {
    const mw = b * (wPct / 100) / 12;
    for (let m = 0; m < 12; m++) b = Math.max(0, b * (1 + r) - mw);
    out.push(Math.round(b));
  }
  return out;
}

function requiredMonthlySaving(target, currentBal, annRate, years) {
  if (years <= 0) return 0;
  const r = annRate / 100 / 12;
  const n = years * 12;
  const fv = currentBal * Math.pow(1 + r, n);
  const gap = target - fv;
  if (gap <= 0) return 0;
  return gap * r / (Math.pow(1 + r, n) - 1);
}

function NI({ value, onChange, prefix, suffix, min = 0, max, step = 1, style }) {
  const [local, setLocal] = useState(String(value));
  const [focused, setFocused] = useState(false);

  React.useEffect(() => {
    if (!focused) setLocal(String(value));
  }, [value, focused]);

  const commit = () => {
    setFocused(false);
    const n = parseFloat(local);
    if (!Number.isNaN(n)) {
      const clamped = max !== undefined ? cl(n, min, max) : Math.max(n, min);
      onChange(clamped);
      setLocal(String(clamped));
    } else {
      setLocal(String(value));
    }
  };

  return (
    <div className="ni" style={style}>
      {prefix && <span className="ni-a">{prefix}</span>}
      <input
        type="number"
        inputMode="decimal"
        value={focused ? local : value}
        min={min}
        max={max}
        step={step}
        onFocus={() => {
          setFocused(true);
          setLocal(String(value));
        }}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.target.blur();
        }}
      />
      {suffix && <span className="ni-b">{suffix}</span>}
    </div>
  );
}

function SlN({ value, onChange, min, max, step, prefix, suffix, color }) {
  const c = color || B;
  const p = cl(((value - min) / (max - min)) * 100, 0, 100).toFixed(1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <NI value={value} onChange={(v) => onChange(cl(v, min, max))} prefix={prefix} suffix={suffix} min={min} max={max} step={step} />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(cl(+e.target.value, min, max))}
        style={{ "--p": `${p}%`, "--c": c }}
      />
    </div>
  );
}

function Seg({ opts, val, onChange, sm }) {
  return (
    <div className="seg">
      {opts.map((o) => (
        <button
          key={o.v}
          className={`sb${val === o.v ? " on" : ""}`}
          style={{ ...(val === o.v && o.c ? { background: o.c, borderColor: o.c } : {}), fontSize: sm ? ".68rem" : ".74rem" }}
          onClick={() => onChange(o.v)}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

function Toggle({ on, onChange }) {
  return (
    <label style={{ position: "relative", display: "inline-block", width: 44, height: 24, flexShrink: 0, cursor: "pointer" }}>
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
        style={{ opacity: 0, width: 0, height: 0, position: "absolute" }}
      />
      <span
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 12,
          background: on ? B : BD,
          transition: "background .2s",
          border: `1px solid ${on ? B : BD}`,
        }}
      >
        <span
          style={{
            position: "absolute",
            width: 18,
            height: 18,
            borderRadius: "50%",
            background: "#fff",
            top: 2,
            left: on ? 22 : 2,
            transition: "left .2s",
            boxShadow: "0 1px 3px rgba(0,0,0,.2)",
          }}
        />
      </span>
    </label>
  );
}

function Card({ title, sub, children, accent, right }) {
  return (
    <div className="card-shell">
      {title && (
        <div className="card-head">
          <div>
            <div className="card-title-row">
              {accent && <span style={{ width: 3, height: 14, background: accent, borderRadius: 2, display: "inline-block" }} />}
              {title}
            </div>
            {sub && <div className="card-sub">{sub}</div>}
          </div>
          {right}
        </div>
      )}
      <div className="card-body">{children}</div>
    </div>
  );
}

function CollapseCard({ title, sub, summary, open, onToggle, children, right }) {
  return (
    <div className="card-shell">
      <div className="card-head collapsible-head">
        <button className="collapse-trigger" onClick={onToggle}>
          <div>
            <div className="card-title-row">
              <span>{title}</span>
              <span className={`acc-chevron${open ? " open" : ""}`}>▾</span>
            </div>
            <div className="card-sub">{open ? sub : summary || sub}</div>
          </div>
        </button>
        {right}
      </div>
      {open && <div className="card-body">{children}</div>}
    </div>
  );
}

function TinyPill({ label, value, tone = "neutral" }) {
  const colors = {
    neutral: { bg: "#F8FAFC", bd: BD, tx: TX },
    blue: { bg: "#EFF6FF", bd: "#BFDBFE", tx: B },
    green: { bg: "#ECFDF5", bd: "#BBF7D0", tx: GR },
    amber: { bg: "#FFFBEB", bd: "#FDE68A", tx: AM },
  };
  const c = colors[tone];
  return (
    <div style={{ background: c.bg, border: `1px solid ${c.bd}`, color: c.tx, borderRadius: 999, padding: ".22rem .55rem", fontSize: ".67rem", fontWeight: 600 }}>
      {label}: {value}
    </div>
  );
}

function ChartTip({ active, payload, label, isAge }) {
  if (!active || !payload?.length) return null;
  const hd = isAge ? `Age ${label}` : `${CY + Number(label)}`;
  const items = payload.filter((p) => (p.value || 0) >= 50);
  const total = items.reduce((s, p) => s + (p.value || 0), 0);
  return (
    <div style={{ background: "#fff", border: `1px solid ${BD}`, borderRadius: 8, padding: "10px 14px", minWidth: 180, fontSize: 12, boxShadow: "0 4px 20px rgba(15,39,74,.12)" }}>
      <div style={{ fontWeight: 700, fontSize: 13, color: N, marginBottom: 6 }}>{hd}</div>
      {items.map((p) => (
        <div key={p.dataKey} style={{ display: "flex", alignItems: "center", gap: 6, padding: "2px 0" }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: p.fill || p.color, flexShrink: 0, display: "inline-block" }} />
          <span style={{ color: MU, flex: 1, fontSize: 11 }}>{p.name}</span>
          <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, color: TX }}>{fmtK(p.value)}</span>
        </div>
      ))}
      {items.length > 1 && (
        <div style={{ borderTop: `1px solid ${BD}`, marginTop: 5, paddingTop: 5, fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, color: N }}>
          Total: {fmtK(total)}
        </div>
      )}
    </div>
  );
}

function GapMeter({ have, need, label }) {
  const filled = cl(need > 0 ? (have / need) * 100 : 100, 0, 100);
  const over = have > need;
  const color = over ? GR : filled > 66 ? AM : RD;
  return (
    <div style={{ marginBottom: ".85rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
        <span style={{ fontSize: ".72rem", color: MU, fontWeight: 600, textTransform: "uppercase", letterSpacing: ".04em" }}>{label}</span>
        <span style={{ fontSize: ".72rem", fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, color }}>{over ? "✓ " : ""}{pct(filled, 0)} funded</span>
      </div>
      <div style={{ height: 8, background: BD, borderRadius: 4, position: "relative" }}>
        <div style={{ height: "100%", width: `${filled}%`, background: color, borderRadius: 4, transition: "width .5s" }}>
          {filled > 0 && filled <= 98 && (
            <span style={{ position: "absolute", right: -1, top: -4, width: 16, height: 16, borderRadius: "50%", background: color, border: "2px solid #fff", boxShadow: "0 1px 4px rgba(0,0,0,.15)" }} />
          )}
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: ".67rem", color: MU, marginTop: 3 }}>
        <span>Have: {fmtK(have)}</span>
        <span>Need: {fmtK(need)}</span>
      </div>
    </div>
  );
}

function WMCard({ label, sub, value, type }) {
  const bdr = WMC[type] || WMC.nonretire;
  return (
    <div style={{ border: `1.5px solid ${bdr}`, borderRadius: 8, padding: "6px 8px", background: "#fff", minWidth: 90, maxWidth: 130, boxShadow: "0 1px 4px rgba(0,0,0,.06)", textAlign: "center" }}>
      <div style={{ fontSize: ".58rem", fontWeight: 700, color: bdr, lineHeight: 1.2, marginBottom: 2, textTransform: "uppercase", letterSpacing: ".03em" }}>{label}</div>
      {sub && <div style={{ fontSize: ".55rem", color: MU, marginBottom: 2, lineHeight: 1.2 }}>{sub}</div>}
      <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, fontSize: ".78rem", color: bdr }}>{fmtK(Math.abs(value || 0))}</div>
    </div>
  );
}

function PersonIcon({ name, color }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <svg width={40} height={54} viewBox="0 0 40 52" fill="none">
        <circle cx="20" cy="12" r="9" fill={color} opacity=".9" />
        <path d="M4 44c0-8.837 7.163-16 16-16s16 7.163 16 16" fill={color} opacity=".9" />
      </svg>
      <div style={{ fontSize: ".65rem", fontWeight: 700, color: TX, textAlign: "center", lineHeight: 1.2 }}>{name}</div>
    </div>
  );
}

function WealthMap({ persons, allA, baseTotal, basePT, baseRT, baseTX, pension, pensionMo, ss, ssMo, totalNetAnnual }) {
  const totalBal = allA.reduce((s, a) => s + (a.balance || 0), 0);
  const pColors = [N, WMC.income, "#DB2777"];
  return (
    <div style={{ background: "#F8FAFF", border: `1px solid ${BD}`, borderRadius: 10, padding: "1rem", overflowX: "auto" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: ".75rem", justifyContent: "center" }}>
        {[["Retirement", WMC.retirement], ["Non-Retirement", WMC.nonretire], ["Income", WMC.income], ["Pension/SS", WMC.insurance]].map(([l, c]) => (
          <div key={l} style={{ display: "flex", alignItems: "center", gap: 3, fontSize: ".6rem", color: MU }}>
            <span style={{ width: 8, height: 8, border: `2px solid ${c}`, borderRadius: 2, display: "inline-block", background: `${c}22` }} />
            {l}
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: "1rem", alignItems: "center", minWidth: 320 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
          {persons.filter((_, i) => i === 0).map((p) => (
            <React.Fragment key={p.id}>
              <WMCard label={p.name} sub="Salary" value={p.salary} type="income" />
              {p.accounts.map((a) => (
                <WMCard
                  key={a.id}
                  label={a.label}
                  sub={a.taxType === "roth" ? "Roth" : a.taxType === "taxable" ? "Taxable" : "Pre-Tax"}
                  value={a.balance || 0}
                  type={["401k", "tira", "rira"].includes(a.type) ? "retirement" : "nonretire"}
                />
              ))}
            </React.Fragment>
          ))}
          <div style={{ fontSize: ".68rem", color: WMC.income, fontWeight: 700, fontFamily: "'IBM Plex Mono', monospace", paddingTop: 3, borderTop: `1px solid ${BD}`, width: "100%", textAlign: "right" }}>
            {fmt(persons[0]?.salary || 0)}/yr
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, minWidth: 110 }}>
          <div style={{ fontSize: ".58rem", color: MU, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".05em" }}>Household</div>
          <div style={{ display: "flex", gap: 12 }}>{persons.map((p, i) => <PersonIcon key={p.id} name={p.name} color={pColors[i % 3]} />)}</div>
          <div style={{ background: N, color: "#fff", borderRadius: 7, padding: "6px 10px", textAlign: "center", width: "100%" }}>
            <div style={{ fontSize: ".55rem", fontWeight: 600, textTransform: "uppercase", opacity: 0.7 }}>Portfolio Now</div>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, fontSize: ".9rem", marginTop: 1 }}>{fmtK(totalBal)}</div>
          </div>
          <div style={{ background: GR, color: "#fff", borderRadius: 7, padding: "6px 10px", textAlign: "center", width: "100%" }}>
            <div style={{ fontSize: ".55rem", fontWeight: 600, textTransform: "uppercase", opacity: 0.8 }}>At Retirement</div>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, fontSize: ".9rem", marginTop: 1 }}>{fmtK(baseTotal)}</div>
            <div style={{ fontSize: ".58rem", opacity: 0.85 }}>{fmt(totalNetAnnual / 12)}/mo</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
          {persons.length > 1 ? (
            persons.filter((_, i) => i > 0).map((p) => (
              <React.Fragment key={p.id}>
                <WMCard label={p.name} sub="Salary" value={p.salary} type="income" />
                {p.accounts.map((a) => (
                  <WMCard
                    key={a.id}
                    label={a.label}
                    sub={a.taxType === "roth" ? "Roth" : a.taxType === "taxable" ? "Taxable" : "Pre-Tax"}
                    value={a.balance || 0}
                    type={["401k", "tira", "rira"].includes(a.type) ? "retirement" : "nonretire"}
                  />
                ))}
                <div style={{ fontSize: ".68rem", color: WMC.income, fontWeight: 700, fontFamily: "'IBM Plex Mono', monospace", paddingTop: 3, borderTop: `1px solid ${BD}`, width: "100%" }}>
                  {fmt(p.salary)}/yr
                </div>
              </React.Fragment>
            ))
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {pension.on && <WMCard label="Pension" sub={`${pension.cola}% COLA`} value={pensionMo * 12} type="insurance" />}
              {ss.on && <WMCard label="Social Security" sub={`Age ${ss.startAge}`} value={ssMo * 12} type="insurance" />}
              {!pension.on && !ss.on && <div style={{ fontSize: ".68rem", color: MU, fontStyle: "italic", padding: "6px 4px" }}>Enable pension or SS to show here</div>}
            </div>
          )}
        </div>
      </div>
      <div style={{ borderTop: `1px solid ${BD}`, marginTop: ".85rem", paddingTop: ".7rem", display: "flex", justifyContent: "center", gap: "1rem", flexWrap: "wrap" }}>
        {[
          { l: "Income/yr", v: fmt(persons.reduce((s, p) => s + p.salary, 0)), c: WMC.income },
          { l: "Pre-Tax", v: fmtK(basePT), c: WMC.retirement },
          { l: "Roth", v: fmtK(baseRT), c: GR },
          { l: "Taxable", v: fmtK(baseTX), c: AM },
          { l: "Total Now", v: fmtK(totalBal), c: N },
        ].map((s) => (
          <div key={s.l} style={{ textAlign: "center" }}>
            <div style={{ fontSize: ".58rem", color: MU, textTransform: "uppercase", letterSpacing: ".04em" }}>{s.l}</div>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, color: s.c, fontSize: ".82rem", marginTop: 1 }}>{s.v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function WIHead() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.8fr 1.2fr 1.2fr .9fr", gap: ".3rem", padding: ".45rem .7rem", background: N, borderRadius: 7, marginBottom: ".3rem" }}>
      {["Scenario", "Portfolio", "Monthly Income", "vs. Today"].map((h) => (
        <span key={h} style={{ fontSize: ".6rem", fontWeight: 700, color: "rgba(255,255,255,.8)", textTransform: "uppercase", letterSpacing: ".04em" }}>
          {h}
        </span>
      ))}
    </div>
  );
}

function WIRow({ label, portfolio, income, isBase, baseIncome, mode, goalMonthly }) {
  const dInc = income - baseIncome;
  const meetsGoal = mode === "backward" && goalMonthly > 0 && income / 12 >= goalMonthly;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1.8fr 1.2fr 1.2fr .9fr",
        gap: ".3rem",
        padding: ".48rem .7rem",
        borderRadius: 7,
        marginBottom: ".25rem",
        background: isBase ? "#EFF6FF" : meetsGoal ? "#F0FDF4" : "#fff",
        border: `1px solid ${isBase ? `${B}55` : meetsGoal ? `${GR}44` : BD}`,
      }}
    >
      <span style={{ fontWeight: isBase ? 700 : 500, color: isBase ? B : TX, fontSize: ".75rem", wordBreak: "break-word" }}>
        {label}
        {meetsGoal && <span style={{ marginLeft: 4, fontSize: ".6rem", color: GR, fontWeight: 700 }}>✓</span>}
      </span>
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: ".75rem", color: TX }}>{fmtK(portfolio)}</span>
      <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: ".75rem", color: meetsGoal ? GR : TX }}>{fmt(income / 12)}</span>
      <span style={{ fontSize: ".7rem", fontWeight: 700, color: isBase ? MU : dInc > 0 ? GR : RD }}>{isBase ? "—" : `${dInc > 0 ? "+" : ""}${fmt(dInc / 12)}`}</span>
    </div>
  );
}

function AccountSummary({ acct, salary }) {
  const s = acctStreams(acct, salary);
  return (
    <div className="account-summary">
      <TinyPill label="Balance" value={fmtK(acct.balance)} tone="blue" />
      <TinyPill label="Monthly" value={fmt(s.total)} tone="green" />
      <TinyPill label="Growth" value={pct(acct.growth)} tone="amber" />
    </div>
  );
}

function RenderProjectionChart({ type, data, xKey, xFmt, xInt, chartTab, maxRetYrs, maxLifeYrs, p0, reqPortfolio, mode }) {
  const common = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke={BD} />
      <XAxis dataKey={xKey} stroke={BD} tick={{ fill: MU, fontSize: 10 }} tickFormatter={xFmt} interval={xInt} />
      <YAxis stroke={BD} tick={{ fill: MU, fontSize: 10 }} tickFormatter={fmtK} width={65} />
      <Tooltip content={<ChartTip isAge={chartTab === "lifetime"} />} />
      <Legend wrapperStyle={{ fontSize: ".68rem", paddingTop: ".75rem" }} />
      {mode === "backward" && reqPortfolio > 0 && chartTab === "accum" && (
        <ReferenceLine y={reqPortfolio} stroke={GR} strokeDasharray="5 3" label={{ value: "Goal", position: "insideTopRight", fill: GR, fontSize: 10, fontWeight: 700 }} />
      )}
      {chartTab === "accum" && (
        <ReferenceLine x={maxRetYrs} stroke={AM} strokeDasharray="5 3" label={{ value: "Retire", position: "insideTopRight", fill: AM, fontSize: 10, fontWeight: 600 }} />
      )}
      {chartTab === "lifetime" && (
        <ReferenceLine x={p0.retireAge} stroke={AM} strokeDasharray="5 3" label={{ value: "Retire", position: "insideTopRight", fill: AM, fontSize: 10, fontWeight: 600 }} />
      )}
    </>
  );

  if (type === "line") {
    return (
      <LineChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        {common}
        <Line type="monotone" dataKey="PT" name="Pre-Tax" stroke={PT} strokeWidth={2.5} dot={false} />
        <Line type="monotone" dataKey="RT" name="Roth" stroke={RT} strokeWidth={2.5} dot={false} />
        <Line type="monotone" dataKey="TX" name="Taxable" stroke={TXC} strokeWidth={2.5} dot={false} />
      </LineChart>
    );
  }

  if (type === "bar") {
    return (
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        {common}
        <Bar dataKey="PT" name="Pre-Tax" stackId="1" fill={PT} radius={[4, 4, 0, 0]} />
        <Bar dataKey="RT" name="Roth" stackId="1" fill={RT} radius={[4, 4, 0, 0]} />
        <Bar dataKey="TX" name="Taxable" stackId="1" fill={TXC} radius={[4, 4, 0, 0]} />
      </BarChart>
    );
  }

  return (
    <AreaChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
      <defs>
        {[
          [PT, "PT"],
          [RT, "RT"],
          [TXC, "TX"],
        ].map(([c, k]) => (
          <linearGradient key={k} id={`g${k}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={c} stopOpacity={0.2} />
            <stop offset="95%" stopColor={c} stopOpacity={0.02} />
          </linearGradient>
        ))}
      </defs>
      {common}
      <Area type="monotone" dataKey="PT" name="Pre-Tax" stackId="1" stroke={PT} fill="url(#gPT)" strokeWidth={2} />
      <Area type="monotone" dataKey="RT" name="Roth" stackId="1" stroke={RT} fill="url(#gRT)" strokeWidth={2} />
      <Area type="monotone" dataKey="TX" name="Taxable" stackId="1" stroke={TXC} fill="url(#gTX)" strokeWidth={2} />
    </AreaChart>
  );
}

export default function App() {
  const [mode, setMode] = useState("forward");
  const [persons, setPersons] = useState(() => [mkPerson(1)]);
  const [wRate, setWRate] = useState(4);
  const [taxRate, setTaxRate] = useState(22);
  const [ltcgRate, setLtcgRate] = useState(15);
  const [retirementGrowth, setRetirementGrowth] = useState(4.5);
  const [chartTab, setChartTab] = useState("accum");
  const [chartStyle, setChartStyle] = useState("area");
  const [pension, setPension] = useState({ on: false, monthly: 2000, startAge: 65, cola: 2 });
  const [ss, setSS] = useState({ on: false, monthly: 1800, startAge: 67, cola: 2.5 });
  const [goalMode, setGoalMode] = useState("estimate");
  const [goalManual, setGoalManual] = useState(80000);
  const [goalHousing, setGoalHousing] = useState(1800);
  const [goalHealth, setGoalHealth] = useState(500);
  const [goalTravel, setGoalTravel] = useState(500);
  const [goalOther, setGoalOther] = useState(300);
  const [goalInflation, setGoalInflation] = useState(2.5);
  const [wiLumpSum, setWiLumpSum] = useState(25000);
  const [wiTab, setWiTab] = useState("monthly");
  const [panelOpen, setPanelOpen] = useState({
    profile: true,
    accounts: true,
    income: true,
    settings: true,
  });
  const [personOpen, setPersonOpen] = useState({});
  const [accountOpen, setAccountOpen] = useState({});

  const togglePanel = (key) => setPanelOpen((s) => ({ ...s, [key]: !s[key] }));
  const togglePerson = (id) => setPersonOpen((s) => ({ ...s, [id]: !s[id] }));
  const toggleAccount = (id) => setAccountOpen((s) => ({ ...s, [id]: !s[id] }));

  const updP = (id, p) => setPersons((ps) => ps.map((x) => (x.id === id ? p : x)));
  const delP = (id) => setPersons((ps) => ps.filter((x) => x.id !== id));
  const addP = () => setPersons((ps) => [...ps, mkPerson(ps.length + 1)]);
  const updA = useCallback((pid, aid, a) => setPersons((ps) => ps.map((p) => (p.id !== pid ? p : { ...p, accounts: p.accounts.map((x) => (x.id === aid ? a : x)) }))), []);
  const delA = useCallback((pid, aid) => setPersons((ps) => ps.map((p) => (p.id !== pid ? p : { ...p, accounts: p.accounts.filter((x) => x.id !== aid) }))), []);
  const addA = (pid, type) => {
    const a = mkAcct(type, pid);
    setPersons((ps) => ps.map((p) => (p.id !== pid ? p : { ...p, accounts: [...p.accounts, a] })));
    setAccountOpen((s) => ({ ...s, [a.id]: true }));
  };

  const allA = useMemo(() => persons.flatMap((p) => p.accounts.map((a) => ({ ...a, _p: p }))), [persons]);
  const totalSal = persons.reduce((s, p) => s + p.salary, 0);
  const maxRetYrs = Math.max(...persons.map((p) => Math.max(p.retireAge - p.age, 1)));
  const maxLifeYrs = Math.max(...persons.map((p) => Math.max(p.lifeExp - p.age, maxRetYrs + 2)));
  const p0 = persons[0];

  const streams = useMemo(() => {
    let pt = 0;
    let rt = 0;
    let tx = 0;
    allA.forEach((a) => {
      const s = acctStreams(a, a._p.salary);
      pt += s.pt;
      rt += s.rt;
      tx += s.tx;
    });
    return { pt, rt, tx, total: pt + rt + tx };
  }, [allA]);

  const savRate = totalSal > 0 ? (streams.total * 12 / totalSal) * 100 : 0;

  const accumRows = useMemo(() => {
    const years = maxRetYrs;
    const rows = Array.from({ length: years + 1 }, (_, y) => ({ year: y }));
    const ptY = new Array(years + 1).fill(0);
    const rtY = new Array(years + 1).fill(0);
    const txY = new Array(years + 1).fill(0);

    allA.forEach((a) => {
      const s = acctStreams(a, a._p.salary);
      const g = a.growth || 7;
      const tot = Math.max(s.total, 0.001);
      const b = a.balance || 0;
      const ptA = projectYears(b * (s.pt / tot), s.pt, g, years);
      const rtA = projectYears(b * (s.rt / tot), s.rt, g, years);
      const txA = projectYears(b * (s.tx / tot), s.tx, g, years);
      ptA.forEach((v, y) => {
        rows[y][`pt_${a.id}`] = v;
        ptY[y] += v;
      });
      rtA.forEach((v, y) => {
        rows[y][`rt_${a.id}`] = v;
        rtY[y] += v;
      });
      txA.forEach((v, y) => {
        rows[y][`tx_${a.id}`] = v;
        txY[y] += v;
      });
    });

    rows.forEach((r, y) => {
      r.PT = ptY[y];
      r.RT = rtY[y];
      r.TX = txY[y];
      r.TOT = ptY[y] + rtY[y] + txY[y];
    });
    return rows;
  }, [allA, maxRetYrs]);

  const last = accumRows[accumRows.length - 1] || {};
  const basePT = last.PT || 0;
  const baseRT = last.RT || 0;
  const baseTX = last.TX || 0;
  const baseTotal = last.TOT || 0;

  const lifeRows = useMemo(() => {
    if (!accumRows.length) return [];
    const retY = maxRetYrs;
    const totY = Math.max(maxLifeYrs, retY + 2);
    const rows = [];
    for (let y = 0; y <= retY; y++) {
      const r = accumRows[y] || {};
      rows.push({ age: p0.age + y, PT: r.PT || 0, RT: r.RT || 0, TX: r.TX || 0, TOT: r.TOT || 0 });
    }
    const dY = totY - retY;
    const ptD = projectDrawdown(basePT, wRate * (basePT / Math.max(baseTotal, 1)), retirementGrowth, dY);
    const rtD = projectDrawdown(baseRT, wRate * (baseRT / Math.max(baseTotal, 1)), retirementGrowth, dY);
    const txD = projectDrawdown(baseTX, wRate * (baseTX / Math.max(baseTotal, 1)), retirementGrowth, dY);
    for (let k = 1; k <= dY; k++) {
      rows.push({
        age: p0.age + retY + k,
        PT: ptD[k] || 0,
        RT: rtD[k] || 0,
        TX: txD[k] || 0,
        TOT: (ptD[k] || 0) + (rtD[k] || 0) + (txD[k] || 0),
      });
    }
    return rows;
  }, [accumRows, p0, wRate, basePT, baseRT, baseTX, baseTotal, maxRetYrs, maxLifeYrs, retirementGrowth]);

  const pensionMo = pension.on ? pension.monthly * Math.pow(1 + pension.cola / 100, Math.max(0, pension.startAge - p0.age)) : 0;
  const ssMo = ss.on ? ss.monthly * Math.pow(1 + ss.cola / 100, Math.max(0, ss.startAge - p0.age)) : 0;

  const portIncome = useMemo(() => {
    const tot = baseTotal;
    if (!tot) return { pt: 0, rt: 0, tx: 0, net: 0 };
    const gPT = tot * (wRate / 100) * (basePT / tot);
    const gRT = tot * (wRate / 100) * (baseRT / tot);
    const gTX = tot * (wRate / 100) * (baseTX / tot);
    const nPT = gPT * (1 - taxRate / 100);
    const nRT = gRT;
    const nTX = gTX * (1 - ltcgRate / 100);
    return { pt: nPT, rt: nRT, tx: nTX, net: nPT + nRT + nTX };
  }, [baseTotal, basePT, baseRT, baseTX, wRate, taxRate, ltcgRate]);

  const totalNetAnnual = portIncome.net + pensionMo * 12 + ssMo * 12;
  const totalNetMonthly = totalNetAnnual / 12;

  const goalEstimated = useMemo(() => {
    if (goalMode === "manual") return goalManual;
    const monthly = goalHousing + goalHealth + goalTravel + goalOther;
    return monthly * 12 * Math.pow(1 + goalInflation / 100, maxRetYrs);
  }, [goalMode, goalManual, goalHousing, goalHealth, goalTravel, goalOther, goalInflation, maxRetYrs]);

  const blendedTax = basePT + baseTX > 0 ? ((basePT * taxRate / 100 + baseTX * ltcgRate / 100) / (basePT + baseTX + Math.max(baseRT, 1))) * 100 : taxRate;
  const grossNeeded = Math.max(0, goalEstimated - (pensionMo + ssMo) * 12) / (1 - (blendedTax / 100) * 0.5);
  const reqPortfolio = wRate > 0 ? grossNeeded / (wRate / 100) : 0;
  const gap = reqPortfolio - baseTotal;
  const onTrack = gap <= 0;
  const currentBal = allA.reduce((s, a) => s + (a.balance || 0), 0);
  const additionalNeeded = Math.max(0, requiredMonthlySaving(reqPortfolio, currentBal, 7, maxRetYrs) - streams.total);

  const scenarioResult = useCallback((extraMonthly, lumpSum, growthAdj, retireAgeOvr) => {
    const yrs = retireAgeOvr ? Math.max(retireAgeOvr - p0.age, 1) : maxRetYrs;
    const g = 7 + (growthAdj || 0);
    const tot = Math.max(baseTotal, 1);
    const ptP = projectYears(basePT + lumpSum * (basePT / tot), streams.pt + extraMonthly * 0.6, g, yrs);
    const rtP = projectYears(baseRT + lumpSum * (baseRT / tot), streams.rt + extraMonthly * 0.3, g, yrs);
    const txP = projectYears(baseTX + lumpSum * (baseTX / tot), streams.tx + extraMonthly * 0.1, g, yrs);
    const port = (ptP[yrs] || 0) + (rtP[yrs] || 0) + (txP[yrs] || 0);
    const inc = port * (wRate / 100) * (1 - (blendedTax / 100) * 0.5) + (pensionMo + ssMo) * 12;
    return { portfolio: port, income: inc };
  }, [basePT, baseRT, baseTX, baseTotal, streams, maxRetYrs, wRate, blendedTax, pensionMo, ssMo, p0.age]);

  const baseScenario = useMemo(() => scenarioResult(0, 0, 0, null), [scenarioResult]);
  const whatIfMonthly = useMemo(() => [0, 100, 200, 300, 500, 750, 1000, 1500, 2000].map((extra) => ({ extra, ...scenarioResult(extra, 0, 0, null) })), [scenarioResult]);
  const whatIfLumpSum = useMemo(() => [0, 5000, 10000, 25000, 50000, 100000, 250000].map((lump) => ({ lump, ...scenarioResult(0, lump, 0, null) })), [scenarioResult]);
  const whatIfRetireAge = useMemo(
    () => [p0.retireAge - 5, p0.retireAge - 2, p0.retireAge, p0.retireAge + 2, p0.retireAge + 5, p0.retireAge + 8, p0.retireAge + 10]
      .filter((a) => a > p0.age)
      .map((age) => ({ age, ...scenarioResult(0, 0, 0, age) })),
    [scenarioResult, p0.retireAge, p0.age]
  );
  const whatIfGrowth = useMemo(() => [-2, -1, 0, 1, 2, 3].map((adj) => ({ adj, rate: 7 + adj, ...scenarioResult(0, 0, adj, null) })), [scenarioResult]);
  const whatIfCombined = useMemo(
    () => [
      { label: "Current Plan", extra: 0, lump: 0 },
      { label: "+$200/mo", extra: 200, lump: 0 },
      { label: "Invest $10K", extra: 0, lump: 10000 },
      { label: "+$200/mo + $10K", extra: 200, lump: 10000 },
      { label: "+$500/mo", extra: 500, lump: 0 },
      { label: "Invest $25K", extra: 0, lump: 25000 },
      { label: "+$500/mo + $25K", extra: 500, lump: 25000 },
      { label: "+$1K/mo + $50K", extra: 1000, lump: 50000 },
    ].map((c) => ({ ...c, ...scenarioResult(c.extra, c.lump, 0, null) })),
    [scenarioResult]
  );

  const chartRows = chartTab === "accum" ? accumRows : lifeRows;
  const xKey = chartTab === "accum" ? "year" : "age";
  const xFmt = (v) => (chartTab === "accum" ? `${CY + Number(v)}` : `Age ${v}`);
  const xInt = Math.max(1, Math.floor((chartTab === "accum" ? maxRetYrs : maxLifeYrs) / 6));
  const wiShared = { baseIncome: baseScenario.income, mode, goalMonthly: goalEstimated / 12 };

  const profileSummary = `${persons.length} ${persons.length === 1 ? "person" : "people"} · ${fmt(totalSal)} household income`;
  const accountSummary = `${allA.length} ${allA.length === 1 ? "account" : "accounts"} · ${fmt(currentBal)} current balance`;
  const incomeSummary = `${pension.on ? "Pension on" : "Pension off"} · ${ss.on ? "Social Security on" : "Social Security off"}`;
  const settingsSummary = `${pct(wRate)} withdrawal · ${pct(retirementGrowth)} retirement growth · ${pct(taxRate)} tax`;

  const css = `
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@500;600;700&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    body{background:#F3F6FC;color:${TX};font-family:'Plus Jakarta Sans',sans-serif;font-size:15px;min-height:100vh;-webkit-text-size-adjust:100%}
    button,input{font:inherit}
    .app{max-width:1420px;margin:0 auto;padding:0 .75rem 4rem}
    .topbar{background:linear-gradient(135deg, ${N} 0%, #163B70 100%);position:sticky;top:0;z-index:200;box-shadow:0 2px 16px rgba(15,39,74,.24)}
    .topbar-inner{max-width:1420px;margin:0 auto;padding:.75rem .85rem;display:flex;align-items:center;gap:.75rem;justify-content:space-between;flex-wrap:wrap}
    .logo-box{display:flex;align-items:center;gap:.7rem}
    .logo-sq{width:34px;height:34px;background:#fff;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;color:${N};flex-shrink:0}
    .logo-text{color:#fff;font-weight:700;font-size:.95rem;white-space:nowrap}
    .logo-sub{color:rgba(255,255,255,.62);font-size:.67rem;margin-top:1px}
    .mode-toggle,.chart-tabs{display:flex;background:rgba(255,255,255,.1);border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.16)}
    .mode-btn,.chart-tab{background:none;border:none;color:rgba(255,255,255,.7);padding:.45rem .85rem;font-size:.74rem;font-weight:700;cursor:pointer;transition:all .15s;white-space:nowrap;-webkit-tap-highlight-color:transparent}
    .mode-btn.active,.chart-tab.on{background:#fff;color:${N}}
    .layout{display:grid;grid-template-columns:390px 1fr;gap:1.25rem;margin-top:1rem;align-items:start}
    @media(max-width:980px){.layout{grid-template-columns:1fr}}
    .left-col,.right-col{display:flex;flex-direction:column}
    .card-shell{background:rgba(255,255,255,.92);backdrop-filter:blur(12px);border:1px solid ${BD};border-radius:16px;margin-bottom:1rem;overflow:hidden;box-shadow:0 8px 24px rgba(15,39,74,.06)}
    .card-head{padding:1rem 1.15rem;border-bottom:1px solid ${BD};background:linear-gradient(180deg, #FBFDFF 0%, #F4F8FF 100%);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .collapsible-head{padding:.85rem 1rem}
    .collapse-trigger{background:none;border:none;cursor:pointer;text-align:left;flex:1;min-width:0}
    .card-title-row{font-weight:800;font-size:.92rem;color:${N};display:flex;align-items:center;gap:8px}
    .card-sub{font-size:.72rem;color:${MU};margin-top:4px;line-height:1.45}
    .card-body{padding:1rem 1.15rem}
    .acc-chevron{font-size:.85rem;transition:transform .2s;color:${MU}}
    .acc-chevron.open{transform:rotate(180deg)}
    .ni{display:flex;align-items:stretch;background:#fff;border:1.5px solid ${BD};border-radius:9px;overflow:hidden;transition:border-color .15s, box-shadow .15s}
    .ni:focus-within{border-color:${B};box-shadow:0 0 0 4px rgba(37,99,235,.08)}
    .ni-a,.ni-b{padding:0 .55rem;background:${S};color:${MU};font-family:'IBM Plex Mono',monospace;font-size:.75rem;display:flex;align-items:center;white-space:nowrap;flex-shrink:0}
    .ni-a{border-right:1.5px solid ${BD}}.ni-b{border-left:1.5px solid ${BD}}
    .ni input{background:transparent;border:none;outline:none;color:${TX};font-family:'IBM Plex Mono',monospace;font-size:.9rem;padding:.56rem .6rem;width:100%;min-width:0;font-weight:500;-moz-appearance:textfield;-webkit-appearance:none}
    .ni input::-webkit-outer-spin-button,.ni input::-webkit-inner-spin-button{-webkit-appearance:none}
    input[type=range]{-webkit-appearance:none;width:100%;height:6px;border-radius:4px;outline:none;cursor:pointer;touch-action:pan-x;background:linear-gradient(to right,var(--c,${B}) 0%,var(--c,${B}) var(--p,50%),${BD} var(--p,50%),${BD} 100%)}
    input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;border-radius:50%;background:var(--c,${B});border:3px solid #fff;box-shadow:0 0 0 2px rgba(37,99,235,.18),0 1px 4px rgba(0,0,0,.12)}
    label.fld{display:flex;flex-direction:column;gap:.3rem;font-size:.68rem;color:${MU};font-weight:700;letter-spacing:.04em;text-transform:uppercase}
    .hint{font-size:.65rem;color:${MU};margin-top:.15rem;text-transform:none;letter-spacing:0}
    .seg{display:inline-flex;background:${S};border:1.5px solid ${BD};border-radius:9px;overflow:hidden}
    .sb{background:none;border:none;color:${MU};padding:.34rem .62rem;font-size:.72rem;cursor:pointer;font-weight:600;transition:all .15s;white-space:nowrap;-webkit-tap-highlight-color:transparent}
    .sb.on{background:${N};color:#fff}
    .btn-ghost{background:#fff;border:1.5px solid ${BD};color:${MU};border-radius:9px;padding:.42rem .8rem;font-size:.75rem;font-weight:600;cursor:pointer;transition:all .15s;-webkit-tap-highlight-color:transparent}
    .btn-ghost:hover{border-color:${B};color:${B};box-shadow:0 4px 12px rgba(37,99,235,.08)}
    .btn-rm{background:transparent;border:1.5px solid #FECACA;color:${RD};border-radius:8px;padding:.28rem .62rem;font-size:.7rem;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .person-shell,.ac{background:#fff;border:1.5px solid ${BD};border-radius:12px;padding:.9rem}
    .person-head,.ac-top{display:flex;align-items:center;justify-content:space-between;gap:.55rem;flex-wrap:wrap}
    .person-meta,.account-summary{display:flex;gap:.35rem;flex-wrap:wrap;margin-top:.55rem}
    .ac{border-top:3px solid var(--c,${B})}
    .ac-name,.person-name{font-weight:700;font-size:.84rem;color:${N}}
    .ac-rm{background:none;border:none;color:${MU};cursor:pointer;font-size:.8rem;opacity:.5;padding:1px 4px;-webkit-tap-highlight-color:transparent}
    .acf{display:grid;grid-template-columns:1fr 1fr;gap:.55rem;margin-top:.8rem}
    .full{grid-column:1/-1}
    .sb2{background:#F8FBFF;border:1.5px solid ${BD};border-radius:10px;padding:.7rem}
    .sb2-hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:.5rem;flex-wrap:wrap;gap:.3rem}
    .stat{background:#fff;border:1.5px solid ${BD};border-radius:12px;padding:.8rem .92rem}
    .sl{font-size:.64rem;color:${MU};text-transform:uppercase;letter-spacing:.06em;font-weight:700}
    .sv{font-family:'IBM Plex Mono',monospace;font-size:1.08rem;font-weight:700;margin-top:.22rem;color:${TX}}
    .sbar2{height:3px;background:${BD};border-radius:2px;margin-top:.4rem;overflow:hidden}
    .sbar2f{height:100%;border-radius:2px;transition:width .4s}
    .info{background:${S};border:1px solid ${BD};border-radius:10px;padding:.72rem .9rem;font-size:.74rem;color:${MU};line-height:1.6}
    .warn{background:#FEF2F2;border:1.5px solid #FECACA;border-radius:10px;padding:.72rem .9rem;font-size:.74rem;color:#991B1B;line-height:1.5}
    .success{background:#F0FDF4;border:1.5px solid #BBF7D0;border-radius:10px;padding:.72rem .9rem;font-size:.74rem;color:#14532D;line-height:1.5}
    .grand{background:linear-gradient(135deg, ${N} 0%, #163B70 100%);border-radius:14px;padding:1.1rem 1.25rem;display:grid;grid-template-columns:repeat(3,1fr);gap:.85rem}
    @media(max-width:480px){.grand{grid-template-columns:1fr 1fr}}
    .gl{font-size:.62rem;color:rgba(255,255,255,.62);text-transform:uppercase;letter-spacing:.06em;font-weight:700}
    .gv{font-family:'IBM Plex Mono',monospace;font-size:1.22rem;font-weight:700;color:#fff;margin-top:.15rem}
    .gs{font-size:.65rem;color:rgba(255,255,255,.48);margin-top:.1rem}
    .ib{border-radius:12px;padding:.9rem;border:1.5px solid}
    .ib-l{font-size:.65rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em}
    .ib-g{font-size:.72rem;color:${MU};margin-top:.22rem}
    .ib-n{font-family:'IBM Plex Mono',monospace;font-size:1.15rem;font-weight:700;margin-top:.1rem}
    .ib-s{font-size:.65rem;color:${MU};margin-top:.12rem}
    .eic{background:#fff;border:1.5px solid ${BD};border-radius:12px;padding:.9rem}
    .eic-hdr{display:flex;align-items:center;gap:.6rem;margin-bottom:.7rem;flex-wrap:wrap}
    .eic-f{display:grid;grid-template-columns:1fr 1fr 1fr;gap:.5rem}
    @media(max-width:480px){.eic-f{grid-template-columns:1fr 1fr}}
    .add-row{display:flex;gap:.35rem;flex-wrap:wrap;margin-top:.6rem;align-items:center}
    .add-lbl{font-size:.65rem;color:${MU};text-transform:uppercase;letter-spacing:.04em;font-weight:700}
    .g2{display:grid;grid-template-columns:1fr 1fr;gap:.65rem}
    @media(max-width:600px){.g2,.acf{grid-template-columns:1fr}}
    .wi-tabs{display:grid;grid-template-columns:1fr 1fr;gap:.3rem;padding:.3rem;background:${S};border-radius:12px;border:1px solid ${BD};margin-bottom:.9rem}
    @media(min-width:600px){.wi-tabs{grid-template-columns:repeat(5,1fr)}}
    .wi-tab{padding:.46rem .55rem;border-radius:9px;border:none;font-weight:700;font-size:.7rem;cursor:pointer;transition:all .15s;-webkit-tap-highlight-color:transparent;text-align:center}
    .footer{text-align:center;color:${MU};font-size:.67rem;margin-top:1.25rem;padding:1rem;background:#fff;border:1px solid ${BD};border-radius:14px;line-height:1.8}
    .summary-banner{background:rgba(255,255,255,.92);border:1px solid ${BD};border-radius:16px;padding:.85rem 1rem;margin-top:.9rem;margin-bottom:-.15rem;display:flex;align-items:center;gap:.75rem;flex-wrap:wrap;box-shadow:0 8px 24px rgba(15,39,74,.05)}
    .chart-control-row{display:flex;gap:.55rem;flex-wrap:wrap;align-items:center}
    @media(max-width:480px){
      .topbar-inner{padding:.6rem .75rem}
      .mode-btn{padding:.38rem .65rem;font-size:.7rem}
      .logo-sub{display:none}
      .wi-tabs{grid-template-columns:1fr 1fr}
    }
  `;

  return (
    <>
      <style>{css}</style>
      <div className="topbar">
        <div className="topbar-inner">
          <div className="logo-box">
            <div className="logo-sq">RP</div>
            <div>
              <div className="logo-text">Retirement Planner</div>
              <div className="logo-sub">Client-ready planning experience</div>
            </div>
          </div>
          <div className="mode-toggle">
            <button className={`mode-btn${mode === "forward" ? " active" : ""}`} onClick={() => setMode("forward")}>Afford?</button>
            <button className={`mode-btn${mode === "backward" ? " active" : ""}`} onClick={() => setMode("backward")}>Goal?</button>
          </div>
        </div>
      </div>

      <div style={{ background: "#F3F6FC", minHeight: "100vh", paddingBottom: "3rem" }}>
        <div className="app">
          <div className="summary-banner">
            <div style={{ flex: 1, minWidth: 160 }}>
              <div style={{ fontWeight: 800, fontSize: ".94rem", color: N }}>{mode === "forward" ? "What Can I Afford?" : "What Do I Need?"}</div>
              <div style={{ fontSize: ".74rem", color: MU, marginTop: 3 }}>
                {mode === "forward" ? "Adjust inputs, then collapse the setup panels to present a cleaner client-facing view." : "Start with the income goal, then collapse inputs to focus the conversation on the gap."}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <div className="stat" style={{ padding: ".55rem .8rem", textAlign: "center" }}>
                <div className="sl">Portfolio at Retire</div>
                <div className="sv" style={{ color: N, fontSize: "1rem" }}>{fmtK(baseTotal)}</div>
              </div>
              <div className="stat" style={{ padding: ".55rem .8rem", textAlign: "center", borderColor: onTrack ? `${GR}55` : `${RD}55`, background: onTrack ? "#F0FDF4" : "#FEF2F2" }}>
                <div className="sl">{mode === "forward" ? "Net Monthly" : "Gap"}</div>
                <div className="sv" style={{ color: onTrack ? GR : RD, fontSize: "1rem" }}>
                  {mode === "forward" ? fmt(totalNetMonthly) : onTrack ? "On Track" : `-${fmtK(Math.abs(gap))}`}
                </div>
              </div>
            </div>
          </div>

          <div className="layout">
            <div className="left-col">
              <CollapseCard
                title="Your Profile"
                sub="Primary retirement timing and household income details"
                summary={profileSummary}
                open={panelOpen.profile}
                onToggle={() => togglePanel("profile")}
                right={persons.length < 3 ? <button className="btn-ghost" style={{ fontSize: ".7rem", padding: ".28rem .65rem" }} onClick={addP}>+ Add Person</button> : null}
              >
                {persons.map((p, pi) => {
                  const isOpen = personOpen[p.id] ?? true;
                  return (
                    <div className="person-shell" key={p.id} style={{ marginBottom: pi < persons.length - 1 ? "1rem" : 0 }}>
                      <div className="person-head">
                        <button className="collapse-trigger" onClick={() => togglePerson(p.id)}>
                          <div className="card-title-row">
                            <span className="person-name">{p.name}</span>
                            <span className={`acc-chevron${isOpen ? " open" : ""}`}>▾</span>
                          </div>
                          <div className="card-sub">{`${p.age} now · retire ${p.retireAge} · ${fmt(p.salary)} salary`}</div>
                        </button>
                        {persons.length > 1 && <button className="btn-rm" onClick={() => delP(p.id)}>✕</button>}
                      </div>
                      {!isOpen ? (
                        <div className="person-meta">
                          <TinyPill label="Current Age" value={p.age} />
                          <TinyPill label="Retire At" value={p.retireAge} />
                          <TinyPill label="Life Expectancy" value={p.lifeExp} />
                          <TinyPill label="Salary" value={fmt(p.salary)} tone="blue" />
                        </div>
                      ) : (
                        <>
                          <div style={{ marginTop: ".75rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <input className="pc-name" value={p.name} onChange={(e) => updP(p.id, { ...p, name: e.target.value })} />
                          </div>
                          <div className="pfields" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".55rem", marginTop: ".85rem" }}>
                            <label className="fld">Current Age<NI value={p.age} min={18} max={79} step={1} onChange={(v) => updP(p.id, { ...p, age: cl(v, 18, 79) })} /></label>
                            <label className="fld">Retire At<NI value={p.retireAge} min={p.age + 1} max={80} step={1} suffix="yrs" onChange={(v) => updP(p.id, { ...p, retireAge: cl(v, p.age + 1, 80) })} /></label>
                            <label className="fld">Life Expectancy<NI value={p.lifeExp} min={p.retireAge + 1} max={110} step={1} suffix="yrs" onChange={(v) => updP(p.id, { ...p, lifeExp: cl(v, p.retireAge + 1, 110) })} /></label>
                            <label className="fld">Annual Salary<NI value={p.salary} min={0} step={1000} prefix="$" onChange={(v) => updP(p.id, { ...p, salary: v })} /></label>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </CollapseCard>

              <CollapseCard
                title="Investment Accounts"
                sub="Expand accounts while modeling, then collapse them to keep the planning view tidy"
                summary={accountSummary}
                open={panelOpen.accounts}
                onToggle={() => togglePanel("accounts")}
              >
                {persons.map((p, pi) => (
                  <div key={p.id} style={{ marginBottom: pi < persons.length - 1 ? "1rem" : 0 }}>
                    {persons.length > 1 && <div style={{ fontWeight: 800, fontSize: ".84rem", color: N, marginBottom: ".6rem" }}>{p.name}</div>}
                    <div style={{ display: "flex", flexDirection: "column", gap: ".65rem" }}>
                      {p.accounts.map((a) => {
                        const cfg = ATYPES[a.type];
                        const s = acctStreams(a, p.salary);
                        const empPT = a.empPreTaxMode === "pct" ? (p.salary / 12) * (a.empPreTaxPct / 100) : a.empPreTaxDollar;
                        const empRT = a.empRothMode === "pct" ? (p.salary / 12) * (a.empRothPct / 100) : a.empRothDollar;
                        const erAmt = Math.max(0, s.total - empPT - empRT);
                        const isOpen = accountOpen[a.id] ?? true;
                        return (
                          <div className="ac" key={a.id} style={{ "--c": cfg.color }}>
                            <div className="ac-top">
                              <button className="collapse-trigger" onClick={() => toggleAccount(a.id)}>
                                <div className="card-title-row">
                                  <span style={{ width: 8, height: 8, borderRadius: 2, background: cfg.color, flexShrink: 0, display: "inline-block" }} />
                                  <span className="ac-name">{a.label}</span>
                                  <span className={`acc-chevron${isOpen ? " open" : ""}`}>▾</span>
                                </div>
                                <div className="card-sub">{`${fmtK(a.balance)} balance · ${fmt(s.total)}/mo contributions · ${pct(a.growth)} growth`}</div>
                              </button>
                              <button className="ac-rm" onClick={() => delA(p.id, a.id)}>✕</button>
                            </div>
                            {!isOpen ? (
                              <AccountSummary acct={a} salary={p.salary} />
                            ) : a.type === "401k" ? (
                              <div className="acf">
                                <label className="fld full">Balance<NI value={a.balance} min={0} step={1000} prefix="$" onChange={(v) => updA(p.id, a.id, { ...a, balance: v })} /></label>
                                <div className="sb2 full">
                                  <div className="sb2-hdr">
                                    <span style={{ fontSize: ".65rem", fontWeight: 800, color: N, textTransform: "uppercase", letterSpacing: ".04em" }}>Your Contributions</span>
                                  </div>
                                  <div className="g2">
                                    <div>
                                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: ".3rem", gap: 4 }}>
                                        <span style={{ fontSize: ".62rem", fontWeight: 700, color: PT, background: `${PT}18`, padding: "1px 5px", borderRadius: 3, textTransform: "uppercase" }}>Pre-Tax</span>
                                        <Seg opts={[{ v: "pct", l: "%" }, { v: "dollar", l: "$" }]} val={a.empPreTaxMode} onChange={(v) => updA(p.id, a.id, { ...a, empPreTaxMode: v })} sm />
                                      </div>
                                      {a.empPreTaxMode === "pct" ? (
                                        <SlN value={a.empPreTaxPct} min={0} max={50} step={0.5} suffix="% sal" color={PT} onChange={(v) => updA(p.id, a.id, { ...a, empPreTaxPct: v })} />
                                      ) : (
                                        <SlN value={a.empPreTaxDollar} min={0} max={3000} step={25} prefix="$" suffix="/mo" color={PT} onChange={(v) => updA(p.id, a.id, { ...a, empPreTaxDollar: v })} />
                                      )}
                                      <div className="hint">{fmt(empPT)}/mo</div>
                                    </div>
                                    <div>
                                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: ".3rem", gap: 4 }}>
                                        <span style={{ fontSize: ".62rem", fontWeight: 700, color: RT, background: `${RT}18`, padding: "1px 5px", borderRadius: 3, textTransform: "uppercase" }}>Roth</span>
                                        <Seg opts={[{ v: "pct", l: "%" }, { v: "dollar", l: "$" }]} val={a.empRothMode} onChange={(v) => updA(p.id, a.id, { ...a, empRothMode: v })} sm />
                                      </div>
                                      {a.empRothMode === "pct" ? (
                                        <SlN value={a.empRothPct} min={0} max={50} step={0.5} suffix="% sal" color={RT} onChange={(v) => updA(p.id, a.id, { ...a, empRothPct: v })} />
                                      ) : (
                                        <SlN value={a.empRothDollar} min={0} max={3000} step={25} prefix="$" suffix="/mo" color={RT} onChange={(v) => updA(p.id, a.id, { ...a, empRothDollar: v })} />
                                      )}
                                      <div className="hint">{fmt(empRT)}/mo</div>
                                    </div>
                                  </div>
                                  <div className="hint" style={{ marginTop: ".35rem", paddingTop: ".35rem", borderTop: `1px solid ${BD}` }}>Total employee: <strong>{fmt(empPT + empRT)}/mo</strong></div>
                                </div>
                                <div className="sb2 full">
                                  <div className="sb2-hdr">
                                    <span style={{ fontSize: ".65rem", fontWeight: 800, color: N, textTransform: "uppercase", letterSpacing: ".04em" }}>Employer Match</span>
                                    <Seg opts={[{ v: "pretax", l: "Pre-Tax" }, { v: "roth", l: "Roth" }]} val={a.erTax} onChange={(v) => updA(p.id, a.id, { ...a, erTax: v })} sm />
                                  </div>
                                  <div className="g2">
                                    <label className="fld">Match %<NI value={a.erPct} min={0} max={200} step={5} suffix="%" onChange={(v) => updA(p.id, a.id, { ...a, erPct: v })} /></label>
                                    <label className="fld">Up to<NI value={a.erCap} min={0} max={20} step={0.5} suffix="% sal" onChange={(v) => updA(p.id, a.id, { ...a, erCap: v })} /></label>
                                  </div>
                                  <div className="hint" style={{ marginTop: ".3rem" }}>{fmt(erAmt)}/mo from employer</div>
                                </div>
                                <label className="fld full">Expected Return<NI value={a.growth} min={0} max={20} step={0.1} suffix="%/yr" onChange={(v) => updA(p.id, a.id, { ...a, growth: v })} /></label>
                              </div>
                            ) : (
                              <div className="acf">
                                {a.type !== "brok" && (
                                  <div className="full">
                                    <div style={{ fontSize: ".65rem", color: MU, textTransform: "uppercase", letterSpacing: ".04em", fontWeight: 700, marginBottom: ".3rem" }}>Tax Treatment</div>
                                    <Seg opts={[{ v: "pretax", l: "Pre-Tax" }, { v: "roth", l: "Roth" }]} val={a.taxType} onChange={(v) => updA(p.id, a.id, { ...a, taxType: v })} />
                                  </div>
                                )}
                                <label className="fld full">Balance<NI value={a.balance} min={0} step={1000} prefix="$" onChange={(v) => updA(p.id, a.id, { ...a, balance: v })} /></label>
                                <label className="fld full">
                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                    <span>Contribution</span>
                                    <Seg opts={[{ v: "dollar", l: "$/mo" }, { v: "pct", l: "%" }]} val={a.mode} onChange={(v) => updA(p.id, a.id, { ...a, mode: v })} sm />
                                  </div>
                                  {a.mode === "dollar" ? (
                                    <SlN value={a.contribDollar} min={0} max={3000} step={25} prefix="$" suffix="/mo" color={cfg.color} onChange={(v) => updA(p.id, a.id, { ...a, contribDollar: v })} />
                                  ) : (
                                    <SlN value={a.contribPct} min={0} max={50} step={0.5} suffix="% sal" color={cfg.color} onChange={(v) => updA(p.id, a.id, { ...a, contribPct: v })} />
                                  )}
                                </label>
                                <label className="fld full">Expected Return<NI value={a.growth} min={0} max={20} step={0.1} suffix="%/yr" onChange={(v) => updA(p.id, a.id, { ...a, growth: v })} /></label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div className="add-row">
                      <span className="add-lbl">Add:</span>
                      {Object.entries(ATYPES).map(([type, cfg]) => (
                        <button key={type} className="btn-ghost" style={{ fontSize: ".68rem", padding: ".24rem .58rem" }} onClick={() => addA(p.id, type)}>+ {cfg.label}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </CollapseCard>

              <CollapseCard
                title="Pension and Social Security"
                sub="Optional income sources outside the investment portfolio"
                summary={incomeSummary}
                open={panelOpen.income}
                onToggle={() => togglePanel("income")}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: ".75rem" }}>
                  <div className="eic">
                    <div className="eic-hdr">
                      <Toggle on={pension.on} onChange={(v) => setPension((s) => ({ ...s, on: v }))} />
                      <span style={{ fontWeight: 800, fontSize: ".85rem", color: N }}>Pension</span>
                      {pension.on && <span style={{ fontSize: ".68rem", color: GR, marginLeft: "auto", fontWeight: 700 }}>{fmt(pensionMo)}/mo at retire</span>}
                    </div>
                    {pension.on && (
                      <div className="eic-f">
                        <label className="fld">Monthly<NI value={pension.monthly} min={0} step={50} prefix="$" onChange={(v) => setPension((s) => ({ ...s, monthly: v }))} /></label>
                        <label className="fld">Start Age<NI value={pension.startAge} min={40} max={80} step={1} onChange={(v) => setPension((s) => ({ ...s, startAge: v }))} /></label>
                        <label className="fld">COLA<NI value={pension.cola} min={0} max={10} step={0.1} suffix="%" onChange={(v) => setPension((s) => ({ ...s, cola: v }))} /></label>
                      </div>
                    )}
                  </div>
                  <div className="eic">
                    <div className="eic-hdr">
                      <Toggle on={ss.on} onChange={(v) => setSS((s) => ({ ...s, on: v }))} />
                      <span style={{ fontWeight: 800, fontSize: ".85rem", color: N }}>Social Security</span>
                      {ss.on && <span style={{ fontSize: ".68rem", color: GR, marginLeft: "auto", fontWeight: 700 }}>{fmt(ssMo)}/mo at retire</span>}
                    </div>
                    {ss.on && (
                      <div className="eic-f">
                        <label className="fld">Est. Monthly<NI value={ss.monthly} min={0} step={50} prefix="$" onChange={(v) => setSS((s) => ({ ...s, monthly: v }))} /></label>
                        <label className="fld">Start Age<NI value={ss.startAge} min={62} max={70} step={1} onChange={(v) => setSS((s) => ({ ...s, startAge: v }))} /></label>
                        <label className="fld">COLA<NI value={ss.cola} min={0} max={5} step={0.1} suffix="%" onChange={(v) => setSS((s) => ({ ...s, cola: v }))} /></label>
                      </div>
                    )}
                  </div>
                </div>
              </CollapseCard>

              <CollapseCard
                title="Tax and Withdrawal Settings"
                sub="Portfolio income, taxes, and retirement-stage return assumptions"
                summary={settingsSummary}
                open={panelOpen.settings}
                onToggle={() => togglePanel("settings")}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: ".85rem" }}>
                  <div>
                    <label className="fld" style={{ marginBottom: ".35rem" }}>Pre-Tax Withdrawal Tax Rate</label>
                    <SlN value={taxRate} min={0} max={50} step={1} suffix="%" color={PT} onChange={setTaxRate} />
                    <div className="hint">Common rates: 12%, 22%, 24%</div>
                  </div>
                  <div>
                    <label className="fld" style={{ marginBottom: ".35rem" }}>Long-Term Capital Gains Rate</label>
                    <SlN value={ltcgRate} min={0} max={25} step={1} suffix="%" color={TXC} onChange={setLtcgRate} />
                    <div className="hint">Roth is still treated as tax-free.</div>
                  </div>
                  <div>
                    <label className="fld" style={{ marginBottom: ".35rem" }}>Annual Withdrawal Rate</label>
                    <SlN value={wRate} min={1} max={10} step={0.1} suffix="%" color={wRate <= 4 ? GR : wRate <= 5.5 ? AM : RD} onChange={setWRate} />
                  </div>
                  <div>
                    <label className="fld" style={{ marginBottom: ".35rem" }}>Growth Rate During Retirement</label>
                    <SlN value={retirementGrowth} min={0} max={10} step={0.1} suffix="%/yr" color={SSC} onChange={setRetirementGrowth} />
                    <div className="hint">Used in the lifetime drawdown projection after retirement.</div>
                  </div>
                </div>
              </CollapseCard>
            </div>

            <div className="right-col">
              <Card title="Wealth Map" sub="Your household financial picture">
                <WealthMap persons={persons} allA={allA} baseTotal={baseTotal} basePT={basePT} baseRT={baseRT} baseTX={baseTX} pension={pension} pensionMo={pensionMo} ss={ss} ssMo={ssMo} totalNetAnnual={totalNetAnnual} />
              </Card>

              {mode === "backward" && (
                <Card title="Goal Income" sub="What monthly income do you want in retirement?">
                  <div style={{ marginBottom: ".85rem" }}>
                    <Seg opts={[{ v: "estimate", l: "Help Me Estimate" }, { v: "manual", l: "I Know My Number" }]} val={goalMode} onChange={setGoalMode} />
                  </div>
                  {goalMode === "manual" ? (
                    <div>
                      <label className="fld" style={{ marginBottom: ".4rem" }}>Target Annual Income (today dollars)</label>
                      <SlN value={goalManual} min={20000} max={500000} step={1000} prefix="$" suffix="/yr" color={GR} onChange={setGoalManual} />
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: ".75rem" }}>
                      <div className="info">Enter monthly retirement expenses. The planner totals them and inflates them to your retirement date.</div>
                      {[
                        { l: "Housing", v: goalHousing, set: setGoalHousing, hint: "Paid off? Use taxes, insurance, and maintenance only.", max: 10000 },
                        { l: "Healthcare", v: goalHealth, set: setGoalHealth, hint: "Medicare plus supplemental often lands around $500-$800/mo.", max: 5000 },
                        { l: "Travel and Fun", v: goalTravel, set: setGoalTravel, hint: "Vacations, hobbies, dining out.", max: 5000 },
                        { l: "Food and Other", v: goalOther, set: setGoalOther, hint: "Groceries, utilities, subscriptions.", max: 5000 },
                      ].map((f) => (
                        <div key={f.l}>
                          <label className="fld" style={{ marginBottom: ".3rem" }}>{f.l}</label>
                          <SlN value={f.v} min={0} max={f.max} step={50} prefix="$" suffix="/mo" color={GR} onChange={f.set} />
                          <div className="hint">{f.hint}</div>
                        </div>
                      ))}
                      <div style={{ background: S, border: `1px solid ${BD}`, borderRadius: 10, padding: ".7rem .9rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                          <span style={{ fontSize: ".75rem", color: MU }}>Monthly today</span>
                          <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, color: TX }}>{fmt(goalHousing + goalHealth + goalTravel + goalOther)}/mo</span>
                        </div>
                        <div style={{ marginTop: ".55rem" }}>
                          <label className="fld" style={{ marginBottom: ".3rem" }}>Inflation Rate ({maxRetYrs} yrs to retire)</label>
                          <SlN value={goalInflation} min={0} max={6} step={0.1} suffix="%/yr" color={AM} onChange={setGoalInflation} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: ".6rem", paddingTop: ".6rem", borderTop: `1px solid ${BD}` }}>
                          <span style={{ fontSize: ".75rem", color: MU, fontWeight: 700 }}>Estimated at retirement</span>
                          <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700, color: N, fontSize: ".95rem" }}>{fmt(goalEstimated / 12)}/mo</span>
                        </div>
                      </div>
                    </div>
                  )}
                </Card>
              )}

              {mode === "backward" && (
                <Card title="Gap Analysis" sub="What you have vs. what you need">
                  <div style={{ borderRadius: 12, padding: ".9rem 1rem", marginBottom: ".9rem", background: onTrack ? "#F0FDF4" : gap > reqPortfolio * 0.5 ? "#FEF2F2" : "#FFFBEB", border: `1.5px solid ${onTrack ? `${GR}55` : gap > reqPortfolio * 0.5 ? `${RD}55` : `${AM}55`}` }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: ".6rem" }}>
                      <span style={{ fontSize: "1.3rem", lineHeight: 1, flexShrink: 0 }}>{onTrack ? "✓" : "!"}</span>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: ".88rem", color: onTrack ? "#14532D" : gap > reqPortfolio * 0.5 ? "#7F1D1D" : "#78350F" }}>
                          {onTrack ? `On track. Surplus of ${fmtK(Math.abs(gap))}.` : `Portfolio gap of ${fmtK(Math.abs(gap))}.`}
                        </div>
                        <div style={{ fontSize: ".72rem", marginTop: 3, color: MU }}>
                          {onTrack ? `${fmtK(baseTotal)} projected versus ${fmtK(reqPortfolio)} needed for ${fmt(goalEstimated / 12)}/mo.` : `Need ${fmtK(reqPortfolio)} at retirement. Projected: ${fmtK(baseTotal)}.`}
                        </div>
                      </div>
                    </div>
                  </div>
                  <GapMeter have={baseTotal} need={reqPortfolio} label="Portfolio Funded" />
                  <GapMeter have={totalNetAnnual} need={goalEstimated} label="Income Funded" />
                </Card>
              )}

              <Card title="Savings Overview">
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(135px,1fr))", gap: ".6rem" }}>
                  {[
                    { l: "Gross Income", v: fmt(totalSal), c: N },
                    { l: "Monthly Saving", v: `${fmt(streams.total)}/mo`, c: B },
                    { l: "Pre-Tax Monthly", v: `${fmt(streams.pt)}/mo`, c: PT },
                    { l: "Roth Monthly", v: `${fmt(streams.rt)}/mo`, c: RT },
                    { l: "Savings Rate", v: pct(savRate), c: savRate >= 15 ? GR : savRate >= 10 ? AM : RD, bar: true },
                    { l: "Pre-Tax at Retire", v: fmtK(basePT), c: PT },
                    { l: "Roth at Retire", v: fmtK(baseRT), c: RT },
                    { l: "Taxable at Retire", v: fmtK(baseTX), c: TXC },
                    { l: "Total Portfolio", v: fmtK(baseTotal), c: N },
                  ].map((s) => (
                    <div key={s.l} className="stat">
                      <div className="sl">{s.l}</div>
                      <div className="sv" style={{ color: s.c }}>{s.v}</div>
                      {s.bar && <div className="sbar2"><div className="sbar2f" style={{ width: `${cl(savRate * 3, 0, 100)}%`, background: s.c }} /></div>}
                    </div>
                  ))}
                </div>
              </Card>

              <Card
                title="Growth Projection"
                right={
                  <div className="chart-control-row">
                    <div className="chart-tabs">
                      <button className={`chart-tab${chartTab === "accum" ? " on" : ""}`} onClick={() => setChartTab("accum")}>To Retire</button>
                      <button className={`chart-tab${chartTab === "lifetime" ? " on" : ""}`} onClick={() => setChartTab("lifetime")}>Lifetime</button>
                    </div>
                    <Seg opts={[{ v: "area", l: "Area" }, { v: "line", l: "Line" }, { v: "bar", l: "Bar" }]} val={chartStyle} onChange={setChartStyle} sm />
                  </div>
                }
              >
                <div style={{ fontSize: ".72rem", color: MU, marginBottom: ".75rem", lineHeight: 1.5 }}>
                  {chartTab === "accum" ? (
                    <>{CY} to {CY + maxRetYrs} · <strong style={{ color: PT }}>Pre-Tax {fmtK(basePT)}</strong> · <strong style={{ color: RT }}>Roth {fmtK(baseRT)}</strong> · <strong style={{ color: TXC }}>Taxable {fmtK(baseTX)}</strong> · <strong style={{ color: N }}>Total {fmtK(baseTotal)}</strong></>
                  ) : (
                    <>Accumulation plus drawdown through age {p0.lifeExp} using {pct(wRate)} withdrawals and {pct(retirementGrowth)} retirement growth.</>
                  )}
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <RenderProjectionChart
                    type={chartStyle}
                    data={chartRows}
                    xKey={xKey}
                    xFmt={xFmt}
                    xInt={xInt}
                    chartTab={chartTab}
                    maxRetYrs={maxRetYrs}
                    maxLifeYrs={maxLifeYrs}
                    p0={p0}
                    reqPortfolio={reqPortfolio}
                    mode={mode}
                  />
                </ResponsiveContainer>
                {chartTab === "lifetime" && lifeRows.length > 0 && lifeRows[lifeRows.length - 1].TOT === 0 && (
                  <div className="warn" style={{ marginTop: ".75rem" }}>
                    Portfolio depletes before age {p0.lifeExp} at {pct(wRate)} withdrawal with {pct(retirementGrowth)} retirement growth.
                  </div>
                )}
              </Card>

              <Card title="Retirement Income Breakdown" sub={`${pct(wRate)} withdrawal · ${pct(taxRate)} pre-tax tax · ${pct(ltcgRate)} LTCG taxable`}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(155px,1fr))", gap: ".65rem", marginBottom: ".9rem" }}>
                  {[
                    { l: "Pre-Tax Accounts", g: portIncome.pt / (1 - taxRate / 100 + 0.001), n: portIncome.pt, sub: `after ${taxRate}% tax`, c: PT, bg: "#EFF6FF" },
                    { l: "Roth Accounts", g: portIncome.rt, n: portIncome.rt, sub: "tax-free", c: RT, bg: "#ECFDF5" },
                    { l: "Taxable Brokerage", g: portIncome.tx / (1 - ltcgRate / 100 + 0.001), n: portIncome.tx, sub: `after ${ltcgRate}% LTCG`, c: TXC, bg: "#FFFBEB" },
                    ...(pension.on ? [{ l: "Pension", g: pensionMo * 12, n: pensionMo * 12, sub: `${pension.cola}% COLA`, c: PS, bg: "#F5F3FF" }] : []),
                    ...(ss.on ? [{ l: "Social Security", g: ssMo * 12, n: ssMo * 12, sub: `${ss.cola}% COLA`, c: SSC, bg: "#F0FDFA" }] : []),
                  ].map((b) => (
                    <div key={b.l} className="ib" style={{ background: b.bg, borderColor: `${b.c}44` }}>
                      <div className="ib-l" style={{ color: b.c }}>{b.l}</div>
                      <div className="ib-g">Gross: {fmt(b.g)}/yr</div>
                      <div className="ib-n" style={{ color: b.c }}>{fmt(b.n)}/yr</div>
                      <div className="ib-s">{fmt(b.n / 12)}/mo · {b.sub}</div>
                    </div>
                  ))}
                </div>
                <div className="grand">
                  <div><div className="gl">Annual Net</div><div className="gv">{fmt(totalNetAnnual)}</div><div className="gs">after taxes</div></div>
                  <div><div className="gl">Monthly Net</div><div className="gv">{fmt(totalNetMonthly)}</div><div className="gs">after taxes</div></div>
                  <div><div className="gl">Income Replace</div><div className="gv">{totalSal > 0 ? pct(totalNetAnnual / totalSal * 100) : "—"}</div><div className="gs">target 80%+</div></div>
                </div>
              </Card>

              <Card title="What-If Explorer" sub="Stress test the plan with savings, timing, and return changes">
                <div className="wi-tabs">
                  {[
                    { v: "monthly", l: "Save More" },
                    { v: "lumpsum", l: "Invest Cash" },
                    { v: "retire", l: "Retire Age" },
                    { v: "growth", l: "Returns" },
                    { v: "combined", l: "Combined" },
                  ].map((t) => (
                    <button key={t.v} className="wi-tab" onClick={() => setWiTab(t.v)} style={{ background: wiTab === t.v ? N : "transparent", color: wiTab === t.v ? "#fff" : MU }}>
                      {t.l}
                    </button>
                  ))}
                </div>

                {wiTab === "monthly" && (
                  <div>
                    <div className="info" style={{ marginBottom: ".65rem" }}>Extra monthly savings are modeled 60% pre-tax, 30% Roth, 10% taxable.</div>
                    <WIHead />
                    {whatIfMonthly.map((r) => <WIRow key={r.extra} {...wiShared} label={r.extra === 0 ? "Current Plan" : `+${fmt(r.extra)}/mo`} portfolio={r.portfolio} income={r.income} isBase={r.extra === 0} />)}
                  </div>
                )}
                {wiTab === "lumpsum" && (
                  <div>
                    <div className="info" style={{ marginBottom: ".65rem" }}>Invest a lump sum today from savings, bonus, inheritance, or asset sale proceeds.</div>
                    <div style={{ display: "flex", gap: ".45rem", alignItems: "center", marginBottom: ".75rem", flexWrap: "wrap" }}>
                      <span style={{ fontSize: ".7rem", color: MU, fontWeight: 700 }}>Custom:</span>
                      <NI value={wiLumpSum} min={0} max={2000000} step={1000} prefix="$" onChange={setWiLumpSum} style={{ maxWidth: 150 }} />
                      <span style={{ fontSize: ".7rem", color: GR, fontWeight: 700 }}>→ {fmtK(scenarioResult(0, wiLumpSum, 0, null).portfolio)} · {fmt(scenarioResult(0, wiLumpSum, 0, null).income / 12)}/mo</span>
                    </div>
                    <WIHead />
                    {whatIfLumpSum.map((r) => <WIRow key={r.lump} {...wiShared} label={r.lump === 0 ? "No extra cash" : `Invest ${fmtK(r.lump)}`} portfolio={r.portfolio} income={r.income} isBase={r.lump === 0} />)}
                  </div>
                )}
                {wiTab === "retire" && (
                  <div>
                    <div className="info" style={{ marginBottom: ".65rem" }}>Working longer adds compounding years and shortens the drawdown window.</div>
                    <WIHead />
                    {whatIfRetireAge.map((r) => <WIRow key={r.age} {...wiShared} label={r.age === p0.retireAge ? `Age ${r.age} (Current)` : `Retire at ${r.age}`} portfolio={r.portfolio} income={r.income} isBase={r.age === p0.retireAge} />)}
                  </div>
                )}
                {wiTab === "growth" && (
                  <div>
                    <div className="info" style={{ marginBottom: ".65rem" }}>Base accumulation return is 7% per year. Use this to sanity-check optimistic or conservative cases.</div>
                    <WIHead />
                    {whatIfGrowth.map((r) => <WIRow key={r.adj} {...wiShared} label={`${r.rate}%/yr${r.adj === 0 ? " (Current)" : r.adj < 0 ? " (Conservative)" : r.adj <= 2 ? " (Growth)" : " (Aggressive)"}`} portfolio={r.portfolio} income={r.income} isBase={r.adj === 0} />)}
                  </div>
                )}
                {wiTab === "combined" && (
                  <div>
                    <div className="info" style={{ marginBottom: ".65rem" }}>Combine extra monthly savings with one-time investments for a faster path to goal.</div>
                    <WIHead />
                    {whatIfCombined.map((r, i) => <WIRow key={r.label} {...wiShared} label={r.label} portfolio={r.portfolio} income={r.income} isBase={i === 0} />)}
                  </div>
                )}
                {mode === "backward" && !onTrack && <div className="success" style={{ marginTop: ".85rem" }}>To reach {fmt(goalEstimated / 12)}/mo you need about <strong>{fmt(additionalNeeded)}/mo</strong> more in savings.</div>}
              </Card>

              <div className="footer">
                Educational planning tool only. It does not model inflation-adjusted withdrawals, RMDs, state taxes, Medicare premiums, or sequence-of-returns risk.
                <br />
                Pension and Social Security are shown in nominal dollars. Review assumptions with a qualified financial planner before using with clients.
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
