// supa.jsx — Supabase client + data loader
// Loads all HR data from Postgres into window globals so the existing
// screens (which read DEPARTMENTS, EMPLOYEES, KPI_DEFS, …) keep working.
// --------------------------------------------------------------------

const SUPABASE_URL = "https://actkvftfcikegodvyebn.supabase.co";
// Publishable key — safe to expose in client code; access is gated by RLS.
const SUPABASE_KEY = "sb_publishable_4dkNVOZYH2975pJd32gwig_IAOzMLtm";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
window.sb = sb;

// ตัวทำ Excel (SheetJS ~200 KB) — โหลดเฉพาะตอนกดออก/นำเข้า Excel ไม่ต้องโหลดทุกครั้งที่เปิดเว็บ (27/11/2569)
// ใช้: await window.needXLSX() ก่อนเรียก window.XLSX
let _xlsxP = null;
window.needXLSX = () => {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!_xlsxP) _xlsxP = new Promise((ok, bad) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
    s.onload = () => ok(window.XLSX);
    s.onerror = () => { _xlsxP = null; bad(new Error("โหลดตัวทำ Excel ไม่สำเร็จ — ตรวจอินเทอร์เน็ตแล้วลองใหม่")); };
    document.head.appendChild(s);
  });
  return _xlsxP;
};

// ===== โหมด "ดูในมุมมองของบัญชีอื่น" (HR/admin ใช้ทดสอบ · 16/11/2569) =====
// เลือกบัญชีจากเมนูบนแถบด้านบน → เก็บใน sessionStorage แล้วโหลดหน้าใหม่
// · ใบประเมิน/สถานะ คำนวณในฐานด้วยสิทธิ์ของบัญชีนั้นจริง (RPC perf_view_as — ฐานตรวจว่าผู้เรียกเป็น HR/admin)
// · อ่านอย่างเดียว: ทุกคำสั่งบันทึก/แก้ไข/ส่ง ถูกปิด เพื่อไม่ให้เผลอทำแทนคนอื่น
window.VIEW_AS = null;
(function () {
  let email = null;
  try { email = sessionStorage.getItem("bwp_view_as"); } catch (e) { /* ignore */ }
  if (!email) return;
  window.VIEW_AS = { email: email.toLowerCase() };
  const BLOCK_MSG = "โหมดดูแทน (อ่านอย่างเดียว) — บันทึก/แก้ไขไม่ได้ กดปุ่ม \"กลับมุมมองตัวเอง\" ก่อน";
  const blocked = () => Promise.resolve({ data: null, error: { message: BLOCK_MSG } });
  // ตัวต่อคำสั่งปลอม: เรียก .eq() .select() ฯลฯ ต่อได้ แต่ผลคือ error เสมอ
  const blockedBuilder = () => { const p = new Proxy(function () {}, { get: (_t, k) => k === "then" ? (res, rej) => blocked().then(res, rej) : () => p, apply: () => p }); return p; };
  const READ_AS = { perf_list: "p_cycle", perf_get_form: null, perf_gap: "p_cycle", perf_revisions: "p_cycle" };
  const _rpc = sb.rpc.bind(sb);
  sb.rpc = (fn, args, opts) => {
    if (!window.VIEW_AS) return _rpc(fn, args, opts);
    if (fn in READ_AS) {
      const a = args || {}; const arg = READ_AS[fn] ? a[READ_AS[fn]] : Object.values(a)[0];
      return _rpc("perf_view_as", { p_email: window.VIEW_AS.email, p_fn: fn, p_arg: arg == null ? null : String(arg) });
    }
    return blocked();
  };
  const _from = sb.from.bind(sb);
  const WRITE = ["insert", "update", "upsert", "delete"];
  sb.from = (t) => {
    const q = _from(t);
    if (!window.VIEW_AS) return q;
    return new Proxy(q, { get: (o, k) => WRITE.indexOf(k) > -1 ? () => blockedBuilder() : (typeof o[k] === "function" ? o[k].bind(o) : o[k]) });
  };
  const _inv = sb.functions.invoke.bind(sb.functions);
  sb.functions.invoke = (name, o) => window.VIEW_AS ? blocked() : _inv(name, o);
  const _upd = sb.auth.updateUser.bind(sb.auth);
  sb.auth.updateUser = (x) => window.VIEW_AS ? blocked() : _upd(x);
})();
window.setViewAs = (email) => {
  try { if (email) sessionStorage.setItem("bwp_view_as", email); else sessionStorage.removeItem("bwp_view_as"); } catch (e) { /* ignore */ }
  location.reload();
};
// URL สาธารณะคงที่ของโลโก้ (ใช้ได้แม้ยังไม่ล็อกอิน เช่น หน้าล็อกอิน)
window.LOGO_PUBLIC_URL = SUPABASE_URL + "/storage/v1/object/public/branding/org-logo";

// ---------- role definitions (permissions) ----------
const ROLES = [
  { id: "admin",      label: "ผู้ดูแลระบบ",      desc: "เข้าถึงทุกฟังก์ชัน",          cls: "b-blue",
    perms: ["จัดการผู้ใช้และสิทธิ์", "ตั้งค่าระบบทั้งหมด", "เข้าถึงทุกหน้าและรายงาน", "อนุมัติ/แก้ไขทุกข้อมูล"] },
  { id: "hr",         label: "ฝ่ายบุคคล (HR)",   desc: "จัดการการประเมินทั้งองค์กร", cls: "b-teal",
    perms: ["จัดการพนักงานและหน่วยงาน", "ตั้งค่ารอบประเมิน/น้ำหนักคะแนน", "ดูรายงานทั้งองค์กร", "อนุมัติผลการประเมิน"] },
  { id: "manager",    label: "ผู้จัดการฝ่าย",     desc: "ประเมินและอนุมัติทีม",        cls: "b-green",
    perms: ["ดูพนักงานในหน่วยงานตนเอง", "ประเมินและอนุมัติผลของทีม", "เสนอ KPI หน่วยงาน", "ดูรายงานระดับหน่วยงาน"] },
  { id: "supervisor", label: "หัวหน้างาน",        desc: "ประเมินผู้ใต้บังคับบัญชา",     cls: "b-amber",
    perms: ["ประเมินผู้ใต้บังคับบัญชา", "บันทึก/ส่งผลการประเมิน", "ดูผลของทีมตนเอง"] },
  { id: "viewer",     label: "พนักงานทั่วไป",     desc: "ดูผลและประเมินตนเอง",         cls: "b-gray",
    perms: ["ดูผลการประเมินของตนเอง", "ทำแบบประเมินตนเอง"] },
];
const roleMeta = (id) => ROLES.find((r) => r.id === id) || { id, label: id, desc: "", cls: "b-gray" };
window.ROLES = ROLES;
window.roleMeta = roleMeta;

// ---------- CSV export (real download) ----------
function downloadCSV(filename, headers, rows) {
  const esc = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = [headers.map(esc).join(",")].concat(rows.map((r) => r.map(esc).join(",")));
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
window.downloadCSV = downloadCSV;

// ---------- notifications helpers ----------
// อีเมล (บัญชีล็อกอิน) ของพนักงานจาก employee_id
window.empEmail = (empId) => { const a = (window.APP_USERS || []).find((u) => u.employee_id === empId); return a ? a.email : null; };
// ส่งการแจ้งเตือนถึงผู้รับ (ถ้าไม่มีอีเมลผู้รับ จะไม่ส่ง)
window.notify = async (recipientEmail, type, title, body) => {
  if (!recipientEmail) return;
  try { await window.sb.from("notifications").insert({ type: type || "info", title, body: body || null, recipient_email: recipientEmail }); } catch (e) { /* ignore */ }
};
// บันทึก audit log (ใครทำอะไร) — เงียบถ้าพลาด
window.audit = async (action, entity, detail) => {
  try {
    const email = (window.CURRENT_USER || {}).email || (await window.sb.auth.getUser()).data?.user?.email || null;
    await window.sb.from("hr_audit_log").insert({ actor_email: email, action, entity: entity || null, detail: detail || null });
  } catch (e) { /* ignore */ }
};
window.markNotifsRead = async () => {
  const email = (window.CURRENT_USER || {}).email; if (!email) return;
  try { await window.sb.from("notifications").update({ read: true }).eq("recipient_email", email).eq("read", false); } catch (e) { /* ignore */ }
};

const _num = (x) => (x == null ? null : Number(x));

async function loadHRData() {
  // who is logged in right now (for permission gating + showing the real user)
  let authEmail = "";

  const tables = [
    "hr_departments", "competencies", "employees", "jd_library", "notifications",
    "kpi_items", "jd_items", "kpi_defs", "submissions", "teams", "app_users", "performance_trend",
  ];
  // 27/11/2569 — ดึงทุกอย่างที่ไม่ต้องรอกันพร้อมกันในรอบเดียว (เดิมดึงต่อกัน ~9 รอบ ทำให้รอนานหลังล็อกอิน)
  const [userRes, results, appSetRes, extra, perfPair, hrRes] = await Promise.all([
    sb.auth.getUser().catch(() => ({ data: null })),
    Promise.all(tables.map((t) => sb.from(t).select("*").order("sort", { ascending: true }))),
    // app_settings is a single row (no sort column) — fetch separately
    sb.from("app_settings").select("*").eq("id", 1).maybeSingle(),
    // ตารางใหม่ (ไม่มีคอลัมน์ sort) — error ไม่ทำให้ทั้งระบบล่ม
    Promise.all([
      sb.from("disciplinary").select("*").order("date", { ascending: false }),
      sb.from("hr_trainings").select("*").order("date", { ascending: false }),
      sb.from("cycle_archive").select("*").order("cycle_year", { ascending: true }),
      sb.from("hr_audit_log").select("*").order("at", { ascending: false }).limit(50),
    ]),
    Promise.all([
      sb.from("perf_cycles").select("*").order("id", { ascending: false }).limit(1).maybeSingle(),
      sb.from("perf_exclusions").select("employee_id, reason"),
    ]),
    // HR roster (demographic dataset for the HR data dashboard) — separate from eval employees
    sb.from("hr_roster").select("*").order("sort", { ascending: true }),
  ]);
  authEmail = ((userRes && userRes.data && userRes.data.user && userRes.data.user.email) || "").toLowerCase();
  results.push(appSetRes);
  const failed = results.filter((r) => r.error);
  if (failed.length) throw new Error(failed.map((r) => r.error.message).join(" · "));

  const [disc, trains, cycArc, audit] = extra;
  window.DISCIPLINARY = disc.data || [];
  window.TRAININGS = trains.data || [];
  window.CYCLE_ARCHIVE = cycArc.data || [];
  window.AUDIT_LOG = audit.data || [];

  const [
    departments, competencies, empRows, jdLibrary, notifications,
    kpiItems, jdItems, kpiDefRows, subRows, teams, appUsers, trendRows, appSettings,
  ] = results.map((r) => r.data);

  // การแจ้งเตือน: แสดงเฉพาะของผู้ใช้ปัจจุบัน (recipient_email = ตัวเอง) + broadcast (null) เรียงใหม่สุดก่อน
  const _relTime = (iso) => { if (!iso) return ""; const s = Math.floor((Date.now() - new Date(iso)) / 1000); if (s < 60) return "เมื่อสักครู่"; const m = Math.floor(s / 60); if (m < 60) return m + " นาทีที่แล้ว"; const h = Math.floor(m / 60); if (h < 24) return h + " ชั่วโมงที่แล้ว"; return Math.floor(h / 24) + " วันที่แล้ว"; };
  const myNotifs = (notifications || [])
    .filter((n) => !n.recipient_email || (n.recipient_email || "").toLowerCase() === authEmail)
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .map((n) => ({ ...n, time: n.time || _relTime(n.created_at) }));

  // evaluation cycle year — derived early so we can match this year's records
  let cycleYear = 2569;
  if (appSettings && appSettings.cycle_name) {
    const ym = String(appSettings.cycle_name).match(/(25\d{2}|20\d{2})/);
    if (ym) cycleYear = Number(ym[1]);
  }

  // evaluations are the single source of truth for an employee's final score & grade
  // (weighted KPI+Competency+JD per app_settings). Fall back to kpi/comp when not evaluated.
  // รอบที่ 2 (ต้องรู้ปี/รอบก่อน) — ดึงพร้อมกัน 3 อย่าง
  const [perfCyc, perfEx] = perfPair;
  window.PERF_CYCLE = perfCyc.data || null;
  const [evalRes, annRes, monthlyRes] = await Promise.all([
    sb.from("evaluations").select("*").eq("cycle_year", cycleYear),
    window.PERF_CYCLE ? sb.rpc("perf_list", { p_cycle: window.PERF_CYCLE.id }) : Promise.resolve({ data: [] }),
    sb.from("kpi_monthly").select("*").eq("year", cycleYear),
  ]);
  if (evalRes.error) throw new Error(evalRes.error.message);
  const evalByEmp = {};
  (evalRes.data || []).forEach((r) => { evalByEmp[r.employee_id] = r; });

  // employees → re-attach computed fields the screens expect
  // น้ำหนักจากหน้าตั้งค่า (เดิม fallback ใช้ 60/40 ตายตัว ไม่ตรงกับ 70/30 ที่ตั้งไว้)
  const _wK = appSettings && appSettings.w_kpi != null ? Number(appSettings.w_kpi) : 70;
  const _wC = appSettings && appSettings.w_comp != null ? Number(appSettings.w_comp) : 30;
  const ALL_EMPLOYEES = empRows.map((e) => {
    const ev = evalByEmp[e.id];
    const overall = ev && ev.overall != null
      ? Math.round(Number(ev.overall) * 10) / 10
      : Math.round(((Number(e.kpi) || 0) * _wK + (Number(e.comp) || 0) * _wC) / ((_wK + _wC) || 100) * 10) / 10;
    const parts = (e.name || "").split(" ");
    const initials = (parts[0] ? parts[0][0] : "") + (parts[1] ? parts[1][0] : "");
    // อายุงาน is computed live from hire_date when available
    const tenure = e.hire_date ? tenureFrom(e.hire_date) : e.tenure;
    return {
      ...e, tenure, overall, initials, band: bandOf(overall),
      eval: ev || null, jd_score: ev ? _num(ev.jd_score) : null,
    };
  });
  // ===== ผลประเมินประจำปีแบบใหม่ (perf_list) เป็นแหล่งข้อมูลเดียวของคะแนน/เกรด/สถานะทุกหน้า =====
  // ระบบเดิม (evaluations / employees.kpi / comp) ไม่มีข้อมูลแล้ว — ถ้าไม่แทนที่ หน้าแดชบอร์ด/รายชื่อจะไม่ตรงกับหน้าประเมินประจำปี
  window.PERF_EXCLUDED = {}; (perfEx.data || []).forEach((x) => { window.PERF_EXCLUDED[x.employee_id] = x.reason || "ไม่ต้องประเมิน"; });
  if (window.PERF_CYCLE && window.PERF_CYCLE.config && window.PERF_CYCLE.config.bands) window.PERF_BANDS = window.PERF_CYCLE.config.bands;
  const annByEmp = {}; (annRes.data || []).forEach((r) => { annByEmp[r.employee_id] = r; });
  // รหัสพนักงานที่เป็นผู้ประเมินคนที่ 1/2 ในรอบนี้ — บัญชี admin ที่ผูกรหัสแต่ไม่ได้เป็นผู้ประเมิน (เช่น ceo@ ประธาน) ไม่ต้องเข้าโหมดผู้ประเมิน
  window.PERF_EVALUATOR_IDS = {}; (annRes.data || []).forEach((r) => { if (r.evaluator_id) window.PERF_EVALUATOR_IDS[r.evaluator_id] = 1; if (r.reviewer_id) window.PERF_EVALUATOR_IDS[r.reviewer_id] = 1; });
  const _ST = { pending: "pending", draft: "progress", returned: "progress", submitted: "review", reviewed: "review", approved: "done" };
  const _p = (av) => av == null ? 0 : Math.round((70 + (Number(av) - 3) * 15) * 10) / 10;
  ALL_EMPLOYEES.forEach((e) => {
    const r = annByEmp[e.id];
    e.perfExcluded = !!window.PERF_EXCLUDED[e.id];
    if (!r) return;
    e.annual = r;
    e.status = _ST[r.status] || "pending";
    e.overall = r.complete && r.total != null ? Number(r.total) : 0;
    e.band = bandOf(e.overall, r.complete ? r.grade : null);
    // คอลัมน์เดิม "KPI" = ส่วน A งานตาม JD (%) · "Competency" = ส่วน B+C (%)
    e.kpi = _p(r.avg_a);
    e.comp = r.avg_b == null && r.avg_c == null ? 0 : Math.round(((_p(r.avg_b) || _p(r.avg_c)) + (_p(r.avg_c) || _p(r.avg_b))) / 2 * 10) / 10;
  });

  // ยังไม่มีคะแนน (ไม่ครบ/ไม่อยู่ในรอบ) → ไม่ให้ขึ้นเกรด F จากคะแนน 0
  ALL_EMPLOYEES.forEach((e) => { if (!(e.overall > 0)) e.band = { key: "—", label: "ยังไม่มีผล", cls: "b-gray", color: "#94a3b8" }; });

  // พนักงานที่ยังทำงานอยู่เท่านั้นเข้าสู่ทุกหน้าจอ/สถิติ · ผู้ที่ลาออกจัดการได้ที่หน้า "จัดการข้อมูล"
  // คนที่ HR ติ๊ก "ไม่ต้องประเมิน" (มีชื่อเพื่อทำเงินเดือนอย่างเดียว) ไม่นำมาวิเคราะห์ในแอปนี้
  const _WORKING = ["ACTIVE", "PROBATION", "ON_LEAVE", "SUSPENDED"];
  const EMPLOYEES = ALL_EMPLOYEES.filter((e) => _WORKING.indexOf(String(e.employment_status || "ACTIVE").toUpperCase()) > -1 && !e.perfExcluded);
  // ผังองค์กร: ผู้บริหาร (ฝ่ายบริหาร) ติ๊ก "ไม่ต้องประเมิน" แต่ต้องอยู่ในผัง · คน "เฉพาะเงินเดือน" หน่วยงานอื่นไม่อยู่ในโครงสร้าง (HR 07/11/2569)
  window.ORG_EMPLOYEES = ALL_EMPLOYEES.filter((e) => _WORKING.indexOf(String(e.employment_status || "ACTIVE").toUpperCase()) > -1 && (!e.perfExcluded || e.dept === "mgmt"));
  window.EMPLOYEES_ALL = ALL_EMPLOYEES;
  // เรียงทุกหน้า: หน่วยงาน → ส่วนงานย่อย → ตำแหน่งใหญ่ไปเล็ก (ต้องตั้ง DEPARTMENTS ก่อนถึงจะเรียงหน่วยงานถูก)
  window.DEPARTMENTS_ALL = departments;
  try { EMPLOYEES.sort(window.empOrderCmp); ALL_EMPLOYEES.sort(window.empOrderCmp); } catch (e) {}

  // department aggregates (head / done / avg score) computed LIVE from employees — never stale
  departments.forEach((d) => {
    const es = EMPLOYEES.filter((e) => e.dept === d.id);
    const dn = es.filter((e) => e.status === "done");
    d.head = es.length;
    d.done = dn.length;
    d.score = dn.length ? Math.round(dn.reduce((a, e) => a + e.overall, 0) / dn.length * 10) / 10 : 0;
  });

  // kpi_defs → shape back into the nested form { target:{m,q,y}, range:[lo,hi], … }
  const KPI_DEFS = kpiDefRows.map((k) => ({
    id: k.id, dept: k.dept, name: k.name, en: k.en, unit: k.unit,
    method: k.method, weight: Number(k.weight),
    target: { m: _num(k.target_m), q: _num(k.target_q), y: _num(k.target_y) },
    actual: _num(k.actual), type: k.type, status: k.status, owner: k.owner,
    range: (k.range_lo != null && k.range_hi != null) ? [Number(k.range_lo), Number(k.range_hi)] : undefined,
    customScore: _num(k.custom_score), formula: k.formula, trendDown: k.trend_down, section: k.section || null,
    detail: k.detail || null, target2568: k.target_2568 || null, frequency: k.frequency || "monthly",
  }));

  // monthly KPI results for the current cycle → map { [kpi_id]: { 1..12: value } }
  const KPI_MONTHLY = {};
  if (!monthlyRes.error) (monthlyRes.data || []).forEach((m) => { (KPI_MONTHLY[m.kpi_id] = KPI_MONTHLY[m.kpi_id] || {})[m.month] = _num(m.value); });
  // actual = average of entered monthly results (so overview/scoring reflect monthly data)
  KPI_DEFS.forEach((k) => { const mm = KPI_MONTHLY[k.id]; if (mm) { const vs = Object.values(mm).filter((v) => v != null); if (vs.length) k.actual = Math.round(vs.reduce((a, b) => a + b, 0) / vs.length * 100) / 100; } });


  // submissions: files/versions/audit already arrive as parsed JSON
  const SUBMISSIONS = subRows.map((s) => ({ ...s }));

  const HR_ROSTER = hrRes.error ? [] : (hrRes.data || []);

  // ----- company summary: headcount & status from the REAL employee records -----
  const total = EMPLOYEES.length;
  const cnt = (s) => EMPLOYEES.filter((e) => e.status === s).length;
  const done = cnt("done");
  const scored = EMPLOYEES.filter((e) => e.overall > 0);
  // weighted dept average (used as a fallback when employee scores aren't entered yet)
  const headSum = departments.reduce((a, d) => a + d.head, 0) || 1;
  const deptWavg = Math.round(departments.reduce((a, d) => a + Number(d.score) * d.head, 0) / headSum * 10) / 10;
  const avgScore = scored.length ? Math.round(scored.reduce((a, e) => a + e.overall, 0) / scored.length * 10) / 10 : deptWavg;
  const avgTrend = Math.round(departments.reduce((a, d) => a + Number(d.trend) * d.head, 0) / headSum * 10) / 10;
  const top = [...departments].sort((a, b) => b.score - a.score)[0] || { name: "—", score: 0 };
  const SUMMARY = {
    total, done, pending: total - done,
    avgScore, avgTrend,
    topDept: top.name, topDeptScore: Number(top.score),
    highPotential: EMPLOYEES.filter((e) => e.potential >= 3 && e.perf >= 3).length,
    atRisk: scored.filter((e) => e.overall < 70).length, // เกรด D (ต้องพัฒนา)
  };

  // status pie — real counts straight from the employee records (sums to total)
  const STATUS_PIE = [
    { label: "ประเมินแล้ว", v: done, color: "#16a34a" },
    { label: "กำลังประเมิน", v: cnt("progress"), color: "#2563eb" },
    { label: "รออนุมัติ", v: cnt("review"), color: "#e08a00" },
    { label: "รอประเมิน", v: cnt("pending"), color: "#cbd5e1" },
  ];

  if (window.COMPANY) window.COMPANY.cycle = "รอบประเมินปี " + cycleYear;

  // monthly trend (historical, from DB if available)
  const trCur = (trendRows || []).filter((t) => t.kind === "cur").map((t) => ({ m: t.label, v: Number(t.value) }));
  const trPrev = (trendRows || []).filter((t) => t.kind === "prev").map((t) => ({ m: t.label, v: Number(t.value) }));

  // competency radar — คำนวณจากคะแนนสมรรถนะหลัก (Core/B1) ในใบประเมินจริง
  const coreAgg = {};
  (evalRes.data || []).forEach((r) => { const it = r.items; if (it && Array.isArray(it.b)) it.b.forEach((x) => { if ((x.grp || "") === "core") { const a = coreAgg[x.name] = coreAgg[x.name] || { s: 0, n: 0 }; a.s += Number(x.score) || 0; a.n++; } }); });
  const doneEmps2 = EMPLOYEES.filter((e) => e.status === "done");
  const avgCompScore = doneEmps2.length ? Math.round(doneEmps2.reduce((s, e) => s + (e.comp || 0), 0) / doneEmps2.length) : 0;
  const coreMinN = Math.max(3, Math.floor(doneEmps2.length * 0.5)); // ใช้คะแนนรายสมรรถนะเมื่อมีข้อมูลมากพอ ไม่งั้นใช้ค่าเฉลี่ยรวม
  let COMP_RADAR = (competencies || []).map((c) => { const a = coreAgg[c.name]; return { id: c.id, name: c.name, v: (a && a.n >= coreMinN) ? Math.round(a.s / a.n) : avgCompScore }; });
  if (!COMP_RADAR.length) COMP_RADAR = [{ id: "x", name: "สมรรถนะ", v: avgCompScore }];

  // grade distribution (real) for dashboard
  const GRADE_KEYS = (window.PERF_BANDS || window.BANDS_DEFAULT).map((b) => [b[1], (window.BAND_STYLE[b[1]] || [0, "#64748b"])[1]]);
  const GRADE_DIST = GRADE_KEYS.map(([g, color]) => ({ g, color, n: EMPLOYEES.filter((e) => e.status === "done" && e.band.key === g).length }));

  let currentUser = (appUsers || []).find((u) => (u.email || "").toLowerCase() === authEmail)
    || (authEmail ? { name: authEmail.split("@")[0], email: authEmail, role: "viewer", active: true } : null);
  // โหมดดูแทน: ใช้ได้เฉพาะ HR/admin ตัวจริง — ไม่ใช่ก็ยกเลิกโหมด
  window.REAL_USER = currentUser;
  if (window.VIEW_AS) {
    const target = (appUsers || []).find((u) => (u.email || "").toLowerCase() === window.VIEW_AS.email);
    const realIsHR = currentUser && (currentUser.role === "admin" || currentUser.role === "hr");
    if (realIsHR && target && target.email.toLowerCase() !== authEmail) {
      window.VIEW_AS = { email: window.VIEW_AS.email, name: target.name || target.email, role: target.role, dept: target.dept };
      currentUser = target;
    } else {
      // ไม่ใช่ HR/admin หรือไม่พบบัญชีนั้น → ยกเลิกโหมด แล้วโหลดใหม่ (ข้อมูลรอบนี้ถูกดึงผ่านโหมดดูแทนไปแล้ว)
      window.VIEW_AS = null;
      try { sessionStorage.removeItem("bwp_view_as"); } catch (e) { /* ignore */ }
      location.reload(); return;
    }
  }
  // ขอบเขตการมองเห็นตามหน่วยงาน: admin/hr เห็นทุกหน่วยงาน · อื่นๆ เห็นเฉพาะ dept_scope (หรือ dept ของตัวเอง)
  const _allAccess = !currentUser || currentUser.role === "admin" || currentUser.role === "hr";
  const _scopeDepts = _allAccess ? [] : (Array.isArray(currentUser.dept_scope) && currentUser.dept_scope.length
    ? currentUser.dept_scope
    : (currentUser.dept ? [currentUser.dept] : []));
  // บัญชีที่มีขอบเขตระดับส่วนงาน (app_users.unit_scope, 20/11/2569) เช่น production@ เห็นส่วนงานแกนที่สังกัดคลังสินค้า
  // → ฐานข้อมูลกรองรายคนให้แล้ว เพิ่มหน่วยงานของคนที่เห็นเข้าไปในขอบเขต ไม่งั้นหน้าเว็บจะกรองทิ้ง
  if (!_allAccess && Array.isArray(currentUser.unit_scope) && currentUser.unit_scope.length)
    ALL_EMPLOYEES.forEach((e) => { if (e.dept && _scopeDepts.indexOf(e.dept) < 0) _scopeDepts.push(e.dept); });
  window.SCOPE = { all: _allAccess, depts: _scopeDepts };
  window.inScope = (deptId) => window.SCOPE.all || window.SCOPE.depts.indexOf(deptId) > -1;
  window.scopeEmployees = (list) => window.SCOPE.all ? (list || []) : (list || []).filter((e) => window.SCOPE.depts.indexOf(e.dept) > -1);
  // บัญชีหน่วยงานเห็นเฉพาะหน่วยงานตนเองทุกหน้า (ข้อมูลถูกกันที่ฐานข้อมูลแล้ว — ตรงนี้กันไม่ให้รายชื่อ/กราฟแสดงหน่วยงานอื่นแม้เป็นค่า 0)
  window.DEPARTMENTS_ALL = departments;
  const _myDepartments = _allAccess ? departments : departments.filter((d) => _scopeDepts.indexOf(d.id) > -1);

  Object.assign(window, {
    DEPARTMENTS: _myDepartments, COMPETENCIES: competencies, EMPLOYEES,
    // JD ชุดเก่า (status = archived) ไม่แสดงในรายการ/ตัวเลือก — ใช้ JD Rev.01 ตั้งแต่ 16/11/2569 · ค้นย้อนหลังได้จาก JD_LIBRARY_ALL
    JD_LIBRARY: jdLibrary.filter((j) => j.status !== "archived"), JD_LIBRARY_ALL: jdLibrary, NOTIFS: myNotifs, KPI_ITEMS: kpiItems, JD_ITEMS: jdItems,
    KPI_DEFS, KPI_MONTHLY, SUBMISSIONS, TEAMS: teams, SUMMARY, STATUS_PIE, COMP_RADAR, GRADE_DIST, HR_ROSTER,
    APP_USERS: appUsers || [], APP_SETTINGS: appSettings || null, CYCLE_YEAR: cycleYear,
    CURRENT_USER: currentUser,
    KPI_DEPTS: _myDepartments.filter((d) => KPI_DEFS.some((k) => k.dept === d.id)).map((d) => d.id),
    ...(trCur.length ? { TREND: trCur } : {}),
    ...(trPrev.length ? { TREND_PREV: trPrev } : {}),
  });
}

window.loadHRData = loadHRData;
