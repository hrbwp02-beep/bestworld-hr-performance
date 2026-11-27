// screens-annual.jsx — ประเมินผลประจำปีแบบใหม่ (ตาม JD เพื่อคิดโบนัส/ขึ้นเงินเดือน)
// ข้อมูลอยู่ในตาราง perf_* และคิดคะแนนในฐานข้อมูล (ฟังก์ชัน perf_results) — หน้าจอนี้แสดงผลและส่งคำสั่งเท่านั้น
// บัญชีหน่วยงาน (เช่น maintenance@) ประเมินพนักงานในหน่วยงานของตน · HR/admin เห็นและจัดการทั้งหมด
const { useState: useAnnS, useEffect: useAnnE, useMemo: useAnnM } = React;

const ANN_STATUS = {
  pending: ["ยังไม่เริ่ม", "b-gray"],
  draft: ["กำลังประเมิน", "b-blue"],
  submitted: ["รอผู้จัดการทบทวน", "b-amber"],
  reviewed: ["รอ HR อนุมัติ", "b-amber"],
  approved: ["อนุมัติแล้ว", "b-green"],
  returned: ["ตีกลับแก้ไข", "b-red"],
};
const ANN_LEVEL = { ops: "พนักงานปฏิบัติการ", office: "เจ้าหน้าที่สำนักงาน", supervisor: "หัวหน้างาน", manager: "ผู้จัดการขึ้นไป" };
const ANN_SECTION = {
  A: "A · รายละเอียดงาน (JD)",
  B_skill: "B · การบริหารจัดการงานและบุคลากร",
  B_lead: "B · การบริหารจัดการงานและบุคลากร",
  C: "C · ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น",
};
const ANN_RATING = [
  [1, "ต่ำกว่าที่คาดหวังมาก"], [2, "ต่ำกว่าที่คาดหวัง"], [3, "ตามที่คาดหวัง"], [4, "ดีกว่าที่คาดหวัง"], [5, "โดดเด่น"],
];
const ANN_GRADE_COLOR = { "A+": "#15803d", A: "#16a34a", "B+": "#0d9488", B: "#0891b2", C: "#e08a00", D: "#e11d48", F: "#9f1239" };
const ANN_DEDUCT = [
  ["late", "มาสาย (ครั้ง)"], ["absent", "ขาดงาน (วัน)"], ["no_scan", "ไม่สแกนนิ้ว เข้า/ออก (ครั้ง) — ปี 2569 แจ้งให้ทราบ ยังไม่หัก"], ["personal_over", "ลากิจเกินสิทธิ์ (เลิกใช้ 19/11/2569)"], ["sick_over", "ลาป่วยเกินสิทธิ์ (วัน)"],
  ["sick_no_cert", "ลาป่วยไม่มีใบรับรองแพทย์ (ครั้ง)"], ["unapproved", "ลาโดยไม่ได้รับอนุมัติ (ครั้ง)"], ["unpaid", "ลาไม่รับค่าจ้าง / ลากิจเกินสิทธิ์ (ครั้ง)"],
  ["warn_verbal", "หนังสือเตือนด้วยวาจา"], ["warn_written_1", "หนังสือเตือนลายลักษณ์อักษร ครั้งที่ 1"],
  ["warn_written_2", "หนังสือเตือนลายลักษณ์อักษร ครั้งที่ 2"], ["warn_written_3", "หนังสือเตือนลายลักษณ์อักษร ครั้งที่ 3"],
  ["suspend", "พักงาน"], ["adjust", "ปรับคะแนน (ใส่ติดลบเพื่อคืนคะแนน)"],
];
// สรุปเวลาทำงาน/การลาทั้งปีจากตอกบัตร — ให้ผู้ประเมินดูประกอบ (26/11/2569 HR สั่ง) · ข้อมูลจาก perf_get_form.attendance
const ANN_LEAVE_ROWS = [
  ["sick_days", "ลาป่วย", "วัน"], ["personal_days", "ลากิจ", "วัน"], ["annual_days", "พักผ่อนประจำปี", "วัน"],
  ["maternity_days", "ลาคลอด", "วัน"], ["military_days", "ลาทหาร", "วัน"], ["ordination_days", "ลาบวช", "วัน"],
  ["training_days", "ลาอบรม", "วัน"], ["sterilize_days", "ลาเพื่อทำหมัน", "วัน"], ["marriage_days", "ลาเพื่อสมรส", "วัน"],
  ["funeral_days", "ลาเพื่องานศพ", "วัน"], ["accident_days", "อุบัติเหตุในงาน", "วัน"], ["other_days", "ลาอื่นๆ", "วัน"],
];
function AnnLeaveCard({ att }) {
  const n = (v) => Number(v || 0);
  const f = (v) => n(v).toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (!att) return (
    <Card><CardHead title="การมาทำงานและการลา" sub="ยังไม่มีข้อมูลตอกบัตรของพนักงานคนนี้ในปีประเมิน" /></Card>
  );
  const leaves = ANN_LEAVE_ROWS.filter(([k]) => n(att[k]) > 0);
  const box = (label, val, unit, warn) => (
    <div key={label} style={{ border: "1px solid var(--line, #e4e9f2)", borderRadius: 10, padding: "10px 12px" }}>
      <div className="muted" style={{ fontSize: 12 }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: 18, color: warn ? "var(--red, #e11d48)" : undefined }}>{val} <span className="muted" style={{ fontSize: 12, fontWeight: 500 }}>{unit}</span></div>
    </div>
  );
  return (
    <Card>
      <CardHead title="การมาทำงานและการลา" sub={"ข้อมูลตอกบัตร " + (att.periods || "") + " · แสดงเพื่อประกอบการประเมิน (คะแนนหักดูในตารางด้านล่าง)"} />
      <div style={{ padding: "0 20px 16px", display: "grid", gap: 14 }}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
          {box("วันทำงาน", f(att.work_days), "วัน")}
          {box("ลารวม", f(att.total_leave_days), "วัน")}
          {box("ขาดงาน", f(att.absent_days), "วัน", n(att.absent_days) > 0)}
          {box("มาสาย", f(att.late_count), "ครั้ง · " + f(att.late_minutes) + " นาที", n(att.late_count) > 0)}
          {box("กลับก่อน", f(att.early_count), "ครั้ง · " + f(att.early_minutes) + " นาที", n(att.early_count) > 0)}
          {box("ไม่สแกนนิ้ว", f(att.no_scan_count), "ครั้ง", n(att.no_scan_count) > 0)}
        </div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>ประเภทการลา</th><th style={{ textAlign: "right" }}>จำนวน</th></tr></thead>
          <tbody>
            {leaves.map(([k, l, u]) => <tr key={k}><td>{l}</td><td className="num">{f(att[k])} {u}</td></tr>)}
            {!leaves.length && <tr><td colSpan={2} className="muted" style={{ textAlign: "center", padding: 16 }}>ไม่มีการลาในช่วงนี้</td></tr>}
          </tbody>
        </table></div>
        {att.notes ? <div className="muted" style={{ fontSize: 12.5 }}>หมายเหตุจาก HR: {att.notes}</div> : null}
      </div>
    </Card>
  );
}

const annDeductLabel = (k) => (ANN_DEDUCT.find((x) => x[0] === k) || [k, k])[1];

async function annRpc(fn, args) {
  const { data, error } = await window.sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}
function annIsHR() { if (window.EVAL_MODE) return false; const r = (window.CURRENT_USER || {}).role; return r === "admin" || r === "hr"; }
function annFmt(n, d) { if (n == null || n === "") return "—"; const v = Number(n); return Number.isInteger(v) && !d ? String(v) : v.toFixed(d == null ? 1 : d); }
function annDate(s) { if (!s) return "—"; const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return d + "/" + m + "/" + (y + 543); }

// ขั้นถัดไปของใบ (แบบคอลัมน์ Next Level ของระบบตัวอย่าง)
const ANN_NEXT = { pending: "หน่วยงานให้คะแนน", draft: "หน่วยงานให้คะแนน", returned: "หน่วยงานแก้ไขแล้วส่งใหม่", submitted: "ผู้จัดการทบทวน", reviewed: "HR อนุมัติ", approved: "เสร็จสิ้น" };
function annDateTime(s) { if (!s) return "—"; const d = new Date(s); return annDate(new Date(d.getTime() + 7 * 3600e3).toISOString()) + " " + d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }); }
function annEsc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
// ระดับเฉลี่ย 1–5 → เปอร์เซ็นต์ (ระดับ 3 = 70, ระดับ 5 = 100) สูตรเดียวกับฐานข้อมูล
function annPct(av) { return av == null ? null : 70 + (Number(av) - 3) * 15; }
// คะแนนรายส่วนที่นับเข้าคะแนนรวม: [ส่วน, คะแนนที่ได้, คะแนนเต็ม]
function annParts(r, w) {
  const av = { A: r.avg_a, B: r.avg_b, C: r.avg_c };
  const ks = ["A", "B", "C"].filter((k) => av[k] != null && (w[k] || 0) > 0);
  const sw = ks.reduce((s, k) => s + w[k], 0);
  return ks.map((k) => [k, 0.9 * w[k] / sw * annPct(av[k]), 0.9 * w[k] / sw * 100]);
}
function AnnTotal({ r }) {
  if (r.total == null) return <span className="muted">—</span>;
  return <span title={r.adjusted ? "HR ปรับผล · ระบบคิดได้ " + annFmt(r.calc_total) + " (" + (r.calc_grade || "—") + ")" + (r.adj_reason ? " · " + r.adj_reason : "") : undefined}>
    {r.adjusted && <span style={{ color: "#c2410c", fontSize: 11, fontWeight: 700, marginRight: 4 }}>(ปรับ)</span>}<b>{annFmt(r.total)}</b></span>;
}
// เปิดหน้าพิมพ์ (บันทึกเป็น PDF ได้จากหน้าต่างพิมพ์ของเบราว์เซอร์)
function annPrint(title, body, landscape) {
  const w = window.open("", "_blank");
  if (!w) { toast("เบราว์เซอร์บล็อกหน้าต่างใหม่ — อนุญาต pop-up ก่อน", "x"); return; }
  // แถวหัวตาราง (แถวแรกที่เป็น <th>) → <thead> เพื่อให้หัวตารางขึ้นซ้ำทุกหน้าเมื่อพิมพ์/บันทึก PDF
  body = String(body).replace(/(<table[^>]*>)\s*(<tr>\s*<th[\s\S]*?<\/tr>)/g, "$1<thead>$2</thead>");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${annEsc(title)}</title>
    <style>@page{size:A4 ${landscape ? "landscape" : "portrait"};margin:12mm}body{font-family:'Sarabun','TH Sarabun New',Tahoma,sans-serif;color:#1a1a1a;font-size:13px;margin:0;padding:18px}
    h1{font-size:18px;margin:0}h2{font-size:15px;margin:16px 0 6px;color:#1d4ed8}.sub{color:#555;font-size:12.5px}
    table{border-collapse:collapse;width:100%;margin-top:8px}th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;vertical-align:top}th{background:#1d4ed8;color:#fff;font-weight:600}
    thead{display:table-header-group}tr{page-break-inside:avoid;break-inside:avoid}td.n,th.n{text-align:right}.adj{color:#c2410c;font-weight:700}.box{display:inline-block;border:1px solid #cbd5e1;border-radius:8px;padding:6px 12px;margin:4px 6px 0 0}
    .page{page-break-after:always}.page:last-child{page-break-after:auto}.sign{display:flex;gap:30px;margin-top:40px}.sign div{flex:1;text-align:center;border-top:1px dotted #555;padding-top:4px}
    .bar{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1d4ed8;padding-bottom:8px;margin-bottom:8px}@media print{.noprint{display:none}}</style></head>
    <body><div class="noprint" style="text-align:right;margin-bottom:8px"><button onclick="window.print()" style="padding:8px 16px;background:#1d4ed8;color:#fff;border:none;border-radius:8px;cursor:pointer">พิมพ์ / บันทึก PDF</button></div>${body}</body></html>`);
  w.document.close();
}
// แถบกราฟสำหรับหน้าพิมพ์ (แสดงคะแนนเป็นภาพ)
function annBar(label, v, max, strong, color) {
  const p = max ? Math.max(0, Math.min(100, v / max * 100)) : 0;
  const c = color || (p >= 90 ? "#16a34a" : p >= 70 ? "#2f6db5" : p >= 60 ? "#e08a00" : "#e11d48");
  return `<div style="display:flex;align-items:center;gap:8px;margin:4px 0;font-size:12.5px"><span style="width:170px${strong ? ";font-weight:700" : ""}">${annEsc(label)}</span>
    <span style="flex:1;height:14px;background:#eef2f6;border-radius:7px;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact"><span style="display:block;height:100%;width:${p.toFixed(1)}%;background:${c};-webkit-print-color-adjust:exact;print-color-adjust:exact"></span></span>
    <span style="width:90px;text-align:right">${(Math.round(v * 10) / 10)} / ${max}</span></div>`;
}
function annPrintHead(title, sub) {
  return `<div class="bar"><div><h1>${annEsc(title)}</h1><div class="sub">บริษัท เบสท์เวิลด์ อินเตอร์พลาส จำกัด${sub ? " · " + annEsc(sub) : ""}</div></div><div class="sub">พิมพ์เมื่อ ${annEsc(annDateTime(new Date().toISOString()))}</div></div>`;
}

// Gap = ระดับที่ได้ − ระดับที่คาดหวัง (3 = ตามมาตรฐาน) · ติดลบ = ต้องพัฒนา
function annGapTxt(g) { if (g == null || isNaN(g)) return "—"; const v = Math.round(g * 100) / 100; return (v > 0 ? "+" : "") + v.toFixed(Number.isInteger(v) ? 0 : 2); }
function AnnGap({ g }) {
  const c = g < 0 ? ["#be123c", "#fde4ea", "ต่ำกว่าคาดหวัง"] : g > 0 ? ["#15803d", "#e7f6ec", "เกินคาดหวัง"] : ["#475569", "#eef2f6", "ตามคาดหวัง"];
  return <span className="badge" style={{ background: c[1], color: c[0], marginLeft: 6 }}>Gap {annGapTxt(g)} · {c[2]}</span>;
}
function AnnStatus({ s }) { const m = ANN_STATUS[s] || [s, "b-gray"]; return <Badge cls={m[1]} dot>{m[0]}</Badge>; }
function AnnGrade({ g }) {
  if (!g) return <span className="muted">—</span>;
  return <span className="badge" style={{ background: (ANN_GRADE_COLOR[g] || "#64748b") + "1f", color: ANN_GRADE_COLOR[g] || "#64748b", fontWeight: 700 }}>{g}</span>;
}

/* =========================================================
   หน้าหลัก
   ========================================================= */
// หน้าที่เฉพาะ HR เปิดได้ (บัญชีหน่วยงานเปิดแล้วจะกลับไปหน้าแรก)
const ANN_HR_PAGES = ["forms", "setup", "exclude", "deduct", "items", "reports", "cycle", "calib", "hub", "lines"];
// ใบที่ HR ต้องกรอกเอง = หัวหน้า/ผู้จัดการ (บัญชีหน่วยงานประเมินไม่ได้ กันให้คะแนนตัวเอง)
// HR ต้องกรอกเอง = ไม่มีผู้ประเมินที่ลงทะเบียน และบัญชีหน่วยงานกรอกแทนไม่ได้ (หัวหน้า/ผู้จัดการ) — ฐานข้อมูลคิดให้ใน fill_by
const annHrMustFill = (r) => r.fill_by === "hr";
// ใบที่รอเราในฐานะผู้ประเมินคนที่ 2
const annWaitMe = (r) => (r.my_role === "reviewer" || (window.EVAL_MODE && annMyRev(r))) && r.status === "submitted";
// ใบที่บัญชีนี้ให้คะแนนเองได้ · โหมดผู้ประเมินของผู้บริหาร (EVAL_MODE) = เฉพาะใบที่ตนเป็นผู้ประเมินคนที่ 1 (ฐานให้ can_eval ทุกใบเพราะเป็น admin)
const annCanEval = (r) => window.EVAL_MODE ? annMyEval(r) : r.can_eval;
// รหัสพนักงานของบัญชีที่ล็อกอิน (บัญชี admin บางบัญชีผูกกับผู้บริหารที่เป็นผู้ประเมินด้วย เช่น asst@ = 110002)
const annMyEmp = () => (window.CURRENT_USER || {}).employee_id || null;
const annMyEval = (r) => !!annMyEmp() && r.evaluator_id === annMyEmp();
const annMyRev = (r) => !!annMyEmp() && r.reviewer_id === annMyEmp();
const annTodoStatus = (s) => ["pending", "draft", "returned"].includes(s);
const annWaitStatus = (s) => s === "submitted" || s === "reviewed";

/* =========================================================
   หน้าหลัก — ทุกหน้าที่ใช้ข้อมูลรอบประเมินผ่านตัวนี้ (page มาจากเมนูด้านซ้าย/แถบบน)
   ========================================================= */
function AnnualEval({ ctx, page }) {
  const [cycle, setCycle] = useAnnS(null);
  const [rowsAll, setRows] = useAnnS(null);
  const [err, setErr] = useAnnS("");
  const [formId, setFormId] = useAnnS(null);
  const hr = annIsHR();
  const pg = !hr && (ANN_HR_PAGES.includes(page) || String(page || "").startsWith("reports")) ? "home" : (page || "home");

  const [cycles, setCycles] = useAnnS([]);
  const [cycleId, setCycleId] = useAnnS(null);   // null = รอบล่าสุด
  const load = async (pick) => {
    setErr("");
    try {
      // หลายรอบต่อปีได้ (เช่น ครึ่งปี/ทั้งปี) · ค่าเริ่มต้นคือรอบล่าสุด
      const { data: cs, error } = await window.sb.from("perf_cycles").select("*").order("id", { ascending: false });
      if (error) throw new Error(error.message);
      setCycles(cs || []);
      const want = pick !== undefined ? pick : cycleId;
      const cy = (cs || []).find((c) => c.id === want) || (cs || [])[0];
      if (!cy) { setCycle(null); setRows([]); return; }
      setCycle(cy);
      const rs = await annRpc("perf_list", { p_cycle: cy.id }) || [];
      try { rs.sort(window.empOrderCmp); } catch (e) {} // หน่วยงาน → ส่วนงานย่อย → ตำแหน่งใหญ่ไปเล็ก
      setRows(rs);
      // ตัวเลขบนแถบเมนู (งานของฉัน / ศูนย์อนุมัติ)
      const live = rs.filter((r) => r.eligible && !r.excluded);
      if (ctx && ctx.setAnnCounts) ctx.setAnnCounts({
        todo: live.filter((r) => annTodoStatus(r.status) && (hr ? annHrMustFill(r) || annMyEval(r) : annCanEval(r))).length,
        approve: live.filter((r) => hr ? annWaitStatus(r.status) : annWaitMe(r)).length,
      });
    } catch (e) { setErr(e.message || String(e)); setRows([]); }
  };
  useAnnE(() => { load(); }, []);
  useAnnE(() => { setFormId(null); }, [page]);
  // เปิดใบจากที่อื่น (เช่นหน้าแรก) ผ่าน ctx.annOpen
  useAnnE(() => { if (ctx && ctx.annOpenId) { setFormId(ctx.annOpenId); ctx.setAnnOpenId(null); } }, [ctx && ctx.annOpenId]);

  if (formId) return <AnnualForm id={formId} onBack={() => { setFormId(null); load(); }} />;
  if (rowsAll == null) return <Card pad><div className="muted">กำลังโหลด…</div></Card>;
  if (err) return <Card pad><div style={{ color: "var(--red)" }}>โหลดไม่สำเร็จ: {err}</div></Card>;
  if (!cycle) return <Card pad><div className="muted">ยังไม่มีรอบประเมิน</div></Card>;

  // คนที่ติ๊ก "ไม่ต้องประเมิน" ไม่อยู่ในรายการ/สรุปผล/รายงานใดๆ ยกเว้นหน้ารายชื่อ (ที่ใช้ติ๊กคืน)
  // โหมดผู้ประเมินของผู้บริหาร: เห็นเฉพาะใบที่ตนเป็นผู้ประเมินคนที่ 1 หรือ 2 (เหมือนผู้ประเมินคนอื่น)
  const rows = rowsAll.filter((r) => !r.excluded && (!window.EVAL_MODE || annMyEval(r) || annMyRev(r)));
  const go = (p) => ctx.go("ann:" + p);
  const banner = !["home", "flow", "hub"].includes(pg);
  const pickCycle = (id) => { setCycleId(id); setRows(null); load(id); };
  const cyc = { cycles, pick: pickCycle };

  return (
    <div className="grid">
      {banner && <AnnualCycleBanner cycle={cycle} cyc={cyc} />}
      {pg === "home" && <AnnualHome rows={rows} cycle={cycle} onOpen={setFormId} go={go} cyc={cyc} />}
      {pg === "flow" && <AnnualFlow rows={rows} go={go} />}
      {pg === "hub" && <AnnualSetupHub rowsAll={rowsAll} go={go} goRoute={ctx.go} />}
      {pg === "mine" && <AnnualMine rows={rows} onOpen={setFormId} preset="all" />}
      {pg === "todo" && (hr
        ? <>
            {rows.some(annMyEval) && <AnnualMine rows={rows.filter(annMyEval)} onOpen={setFormId} title="ใบที่คุณเป็นผู้ประเมิน (คนที่ 1)" />}
            <AnnualMine rows={rows.filter((r) => annHrMustFill(r) && !annMyEval(r))} onOpen={setFormId} title="ใบที่ HR ต้องกรอกเอง" />
            {/* 20/11/2569: ใบหัวหน้างานที่มีผู้ประเมิน (เช่น ผจก.ฝ่าย) ให้ผู้ประเมินกรอกเอง — แสดงให้ HR ตามให้ลงทะเบียน (HR ยังกรอกแทนได้ถ้าจำเป็น) */}
            {rows.some((r) => r.fill_by === "evaluator_wait") && <AnnualMine rows={rows.filter((r) => r.fill_by === "evaluator_wait")} onOpen={setFormId} title="รอผู้ประเมินลงทะเบียน (ผู้ประเมินกรอกเอง ไม่ใช่ HR)" />}
          </>
        : <AnnualMine rows={rows.filter(annCanEval)} onOpen={setFormId} title="ใบที่คุณเป็นผู้ประเมิน" />)}
      {pg === "approve" && (hr
        ? <>
            {rows.some(annMyRev) && <AnnualMine rows={rows.filter(annMyRev)} onOpen={setFormId} review title="ใบที่คุณเป็นผู้ประเมินคนที่ 2" />}
            <AnnualAllForms rows={rows} onOpen={setFormId} reload={load} preset="wait" />
          </>
        : <AnnualMine rows={rows.filter((r) => r.my_role === "reviewer" || (window.EVAL_MODE && annMyRev(r)))} onOpen={setFormId} review title="ใบที่คุณเป็นผู้ประเมินคนที่ 2" />)}
      {pg === "overview" && <AnnualOverview rows={rows} rowsAll={rowsAll} cycle={cycle} />}
      {pg === "forms" && <AnnualAllForms rows={rows} onOpen={setFormId} reload={load} />}
      {pg === "calib" && <AnnualCalib rows={rows} cycle={cycle} onOpen={setFormId} />}
      {/* ติ๊ก "ไม่ต้องประเมิน" แล้วโหลดข้อมูลทั้งระบบใหม่ด้วย ให้แดชบอร์ด/สถิติตัดคนนั้นออกทันที */}
      {(pg === "setup" || pg === "exclude") && <AnnualSetup key={pg} rows={rowsAll} cycle={cycle} reload={async () => { await load(); if (ctx.refresh) ctx.refresh(); }} initial={pg === "exclude" ? "excl" : "all"} />}
      {pg === "deduct" && <AnnualDeductions rows={rows} cycle={cycle} reload={load} />}
      {pg === "items" && <AnnualItems rows={rows} />}
      {pg === "deptcheck" && <AnnDeptCheck rows={rows} cycle={cycle} />}
      {pg.startsWith("reports") && <AnnualReports key={pg} rows={rows} cycle={cycle} only={pg.split("-")[1]} />}
      {pg === "lines" && <AnnualLines cycle={cycle} rowsAll={rowsAll} reload={load} />}
      {pg === "cycle" && <AnnualCycleSettings key={cycle.id} cycle={cycle} reload={() => load()} cyc={cyc} rows={rows} />}
    </div>
  );
}

// โหมดทดลอง (perf_cycles.config.trial): หน่วยงานในรายชื่อให้คะแนน/ส่งใบได้ก่อนเปิดจริง ถึงวัน until
// mine = บัญชีนี้อยู่ในหน่วยงานที่เปิดทดลอง (HR ถือว่าเห็นทุกหน่วยงาน)
function annTrial(cycle) {
  const t = (cycle && cycle.config && cycle.config.trial) || {};
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const depts = t.depts || [];
  const on = !!t.until && today <= t.until && depts.length > 0;
  const cu = window.CURRENT_USER || {};
  const my = Array.isArray(cu.dept_scope) && cu.dept_scope.length ? cu.dept_scope : (cu.dept ? [cu.dept] : []);
  const names = depts.map((d) => (window.deptName ? window.deptName(d) : d)).join(", ");
  return { on, depts, until: t.until, names, mine: on && (annIsHR() || depts.some((d) => my.includes(d))) };
}
function AnnTrialNote({ cycle }) {
  const tr = annTrial(cycle);
  if (!tr.mine) return null;
  return (
    <div style={{ padding: "10px 14px", borderRadius: 8, background: "#fff7e6", border: "1px solid #f5c26b", color: "#8a5a00", fontSize: 13.5 }}>
      <b>โหมดทดลองประเมิน</b> — {annIsHR() ? "เปิดให้ " + tr.names + " ทดลอง" : "หน่วยงานของคุณทดลองให้คะแนนและส่งใบได้"} ถึง {annDate(tr.until)} ·
      คะแนนที่กรอกช่วงนี้เป็นการทดลอง HR จะล้างทิ้งก่อนเปิดรับประเมินจริง {annDate(cycle.open_from)}
    </div>
  );
}

/* เลือกรอบประเมิน (มีหลายรอบได้) */
function AnnCyclePick({ cycle, cyc }) {
  if (!cyc || !cyc.cycles || cyc.cycles.length < 2) return null;
  return <select className="select" style={{ width: "auto", minWidth: 200, padding: "6px 34px 6px 10px", fontSize: 13 }} value={cycle.id} onChange={(e) => cyc.pick(e.target.value)}>
    {cyc.cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>;
}

function AnnualCycleBanner({ cycle, cyc }) {
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const open = cycle.status === "open" && today >= cycle.open_from && today <= cycle.open_to;
  const tr = annTrial(cycle);
  const msg = open ? "เปิดรับประเมินอยู่ ถึง " + annDate(cycle.open_to)
    : tr.mine ? "ทดลองประเมิน ถึง " + annDate(tr.until)
    : cycle.status === "draft" ? "ยังไม่เปิดรับประเมิน (เปิด " + annDate(cycle.open_from) + " – " + annDate(cycle.open_to) + ")"
    : today < cycle.open_from ? "เปิดรับประเมิน " + annDate(cycle.open_from) + " – " + annDate(cycle.open_to)
    : "ปิดรับประเมินแล้ว";
  return (
    <Card pad>
      <div className="row wrap" style={{ gap: 14, justifyContent: "space-between" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 17 }}>{cycle.name}</div>
          <div className="muted" style={{ fontSize: 13 }}>ผลงาน {annDate(cycle.period_start)} – {annDate(cycle.period_end)} · จ่ายโบนัส {annDate(cycle.bonus_pay)} · เงินเดือนใหม่มีผล {annDate(cycle.raise_effective)}</div>
        </div>
        <div className="row wrap" style={{ gap: 8 }}><AnnCyclePick cycle={cycle} cyc={cyc} /><Badge cls={open ? "b-green" : tr.mine ? "b-amber" : "b-gray"} dot>{msg}</Badge></div>
      </div>
      {tr.mine && <div style={{ marginTop: 12 }}><AnnTrialNote cycle={cycle} /></div>}
    </Card>
  );
}

/* ---------- สำหรับบัญชีหน่วยงาน: รายชื่อที่ต้องประเมิน ---------- */
function AnnualMine({ rows, onOpen, preset, title, review }) {
  const [q, setQ] = useAnnS("");
  const [only, setOnly] = useAnnS(preset || "todo");
  const isTodo = (st) => review ? st === "submitted" : annTodoStatus(st);
  const list = rows.filter((r) => r.eligible)
    .filter((r) => only === "all" || (only === "sent" ? !isTodo(r.status) : isTodo(r.status)))
    .filter((r) => !q || (r.name + r.employee_id + (r.position || "")).toLowerCase().includes(q.toLowerCase()));
  const done = rows.filter((r) => r.eligible && !["pending", "draft", "returned"].includes(r.status)).length;
  const total = rows.filter((r) => r.eligible).length;
  const el = rows.filter((r) => r.eligible);
  const n = (ss) => el.filter((r) => ss.includes(r.status)).length;
  return (
    <>
    {/* สรุปงานของหน่วยงาน (แบบหน้า Home / Todo List ของระบบตัวอย่าง) */}
    <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14 }}>
      <Stat icon="clock" label="รอให้คะแนน" value={n(["pending", "draft"])} tone="#e08a00" soft="#fdf1dc" />
      <Stat icon="alert" label="ถูกตีกลับ ต้องแก้" value={n(["returned"])} tone="#e11d48" soft="#fde4ea" />
      <Stat icon="checkCircle" label="ส่งแล้ว รออนุมัติ" value={n(["submitted", "reviewed"])} tone="#0d9488" soft="#e2f4f2" />
      <Stat icon="award" label="อนุมัติแล้ว" value={n(["approved"])} tone="#16a34a" soft="#e7f6ec" />
    </div>
    <Card>
      <CardHead title={(title ? title + " · " : "") + "ส่งแล้ว " + done + " จาก " + total + " คน"} sub={review ? "กดชื่อเพื่อตรวจ · แก้คะแนนข้อที่ไม่เห็นด้วยได้ (ต้องใส่เหตุผล) · อนุมัติส่งต่อ HR หรือตีกลับให้ผู้ประเมินคนที่ 1 แก้" : "กดชื่อเพื่อเปิดใบประเมิน · ให้ระดับ 1–5 ทุกข้อ แล้วกด ส่งใบประเมิน"}
        right={<Seg options={review ? [{ value: "todo", label: "รอคุณตรวจ/อนุมัติ" }, { value: "sent", label: "ดำเนินการแล้ว" }, { value: "all", label: "ทั้งหมด" }] : [{ value: "todo", label: "ยังไม่ส่ง" }, { value: "sent", label: "ส่งแล้ว" }, { value: "all", label: "ทั้งหมด" }]} value={only} onChange={setOnly} />} />
      <div style={{ padding: "0 20px 12px" }}><input className="input" placeholder="ค้นหาชื่อ / รหัส" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>พนักงาน</th><th>ตำแหน่ง</th><th>ความคืบหน้า</th><th>สถานะ</th><th>คะแนน</th><th>เกรด</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.assignment_id} style={{ cursor: "pointer" }} onClick={() => onOpen(r.assignment_id)}>
                <td><b>{r.name}</b><div className="muted" style={{ fontSize: 12 }}>{r.employee_id} · {r.line_name || r.dept_name} · {r.doc_no}</div>
                  {review && <div className="muted" style={{ fontSize: 11.5 }}>ผู้ประเมินคนที่ 1: {r.evaluator_name || "—"}</div>}{r.revised_items > 0 && <div style={{ fontSize: 11.5, color: "#7c3aed" }}>แก้คะแนน {r.revised_items} ข้อ</div>}</td>
                <td style={{ fontSize: 13 }}>{r.position}</td>
                <td className="num">{r.items_rated}/{r.items_total}</td>
                <td><AnnStatus s={r.status} />{r.status !== "approved" && <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>ถัดไป: {ANN_NEXT[r.status]}</div>}</td>
                {/* คะแนนระหว่างกรอกยังไม่ครบไม่มีความหมาย แสดงเมื่อให้ครบทุกข้อแล้ว */}
                <td className="num">{r.complete ? annFmt(r.total) : "—"}</td>
                <td><AnnGrade g={r.complete ? r.grade : null} /></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="muted" style={{ textAlign: "center", padding: 28 }}>{only === "todo" ? (review ? "ไม่มีใบรอคุณอนุมัติ" : "ไม่มีงานค้าง — ส่งครบทุกคนแล้ว") : only === "sent" ? "ยังไม่มีใบที่ส่ง" : "ไม่มีรายชื่อ"}</td></tr>}
          </tbody>
        </table>
      </div>
      {!annIsHR() && <div className="muted" style={{ fontSize: 12, padding: "10px 20px 16px" }}>รายชื่อตามสายการประเมินที่ HR ตั้ง · ใบของตัวคุณเองจะไม่อยู่ในรายชื่อนี้ (ผู้ประเมินลำดับถัดไปหรือ HR เป็นผู้กรอก)</div>}
    </Card>
    </>
  );
}

/* =========================================================
   ใบประเมิน 1 ใบ
   ========================================================= */
function AnnualForm({ id, onBack }) {
  const [f, setF] = useAnnS(null);
  const [items, setItems] = useAnnS([]);
  const [comment, setComment] = useAnnS("");
  const [note2, setNote2] = useAnnS("");
  const [busy, setBusy] = useAnnS(false);
  const [err, setErr] = useAnnS("");
  const [dirty, setDirty] = useAnnS(false);
  const [ftab, setFtab] = useAnnS("score");

  const load = async () => {
    try {
      const d = await annRpc("perf_get_form", { p_assignment: id });
      setF(d); setItems(d.items || []); setComment((d.row && d.row.evaluator_comment) || ""); setDirty(false);
    } catch (e) { setErr(e.message); }
  };
  useAnnE(() => { load(); }, [id]);

  if (err && !f) return <Card pad><button className="btn btn-ghost btn-sm" onClick={onBack}><Icon name="chevLeft" size={15} />กลับ</button><div style={{ color: "var(--red)", marginTop: 12 }}>{err}</div></Card>;
  if (!f) return <Card pad><div className="muted">กำลังโหลดใบประเมิน…</div></Card>;
  const r = f.row || {};
  // โหมดผู้ประเมิน (ผู้บริหาร): กรอกได้เฉพาะใบที่ตนเป็นคนที่ 1 และเฉพาะช่วงเปิดรับ เหมือนผู้ประเมินคนอื่น (ฐานยอมให้ admin เสมอ)
  const can = !!f.can_edit && (!window.EVAL_MODE || (annMyEval(r) && !!(f.cycle || {}).is_open));
  // บัญชี admin ที่ผูกกับพนักงาน (asst@ = เบญจมาศ, md@ = ภคกร — 20/11/2569) และเป็นผู้ประเมินคนที่ 2 ของใบนี้
  // → ตอนใบรอคนที่ 2 ให้ทำในฐานะผู้ประเมินคนที่ 2 (อนุมัติ = ส่งต่อ HR) ไม่ใช่อนุมัติขั้น HR ข้ามไปเลย
  const isHrUI = !!f.is_hr && !window.EVAL_MODE; // โหมดผู้ประเมิน: ซ่อนปุ่ม/แผงของ HR
  const meRev = !!f.is_hr && r.status === "submitted" && !!r.reviewer_id && r.reviewer_id === annMyEmp();
  const hrAct = isHrUI && !meRev;
  // ผู้ประเมินคนที่ 2 (หรือ HR) ตรวจใบที่ส่งมา: แก้ระดับรายข้อได้ ต้องเขียนเหตุผล · คะแนนเดิมของผู้ประเมินคนที่ 1 ถูกเก็บไว้ในฐาน
  const rvMode = !!f.can_review || meRev || (isHrUI && r.status === "reviewed");
  const baseRating = {}; (f.items || []).forEach((x) => { baseRating[x.item_id] = x.rating; });
  const changed = rvMode ? items.filter((x) => x.rating !== baseRating[x.item_id]) : [];
  const cfg = (f.cycle && f.cycle.config) || {};
  const lead = r.level === "supervisor" || r.level === "manager";

  const setItem = (iid, patch) => { setItems((xs) => xs.map((x) => x.item_id === iid ? { ...x, ...patch } : x)); setDirty(true); };

  // คำนวณคะแนนสดในหน้าจอ (สูตรเดียวกับฐานข้อมูล) — ตัวเลขจริงยืนยันโดยฐานข้อมูลหลังบันทึก
  const live = (() => {
    const w = (cfg.weights || {})[r.level] || { A: 50, B: 15, C: 35 };
    const avg = (sec) => { const xs = items.filter((x) => x.section === sec && x.rating); const sw = xs.reduce((s, x) => s + Number(x.weight || 1), 0); return sw ? xs.reduce((s, x) => s + Number(x.weight || 1) * x.rating, 0) / sw : null; };
    const av = { A: avg("A"), B: avg("B"), C: avg("C") };
    let sw = 0, s = 0; ["A", "B", "C"].forEach((k) => { if (av[k] != null && w[k] > 0) { sw += w[k]; s += w[k] * (70 + (av[k] - 3) * 15); } });
    const pct = sw ? s / sw : null;
    const att = r.attendance_points != null ? Number(r.attendance_points) : 10;
    const warn = Number(r.warning_points || 0);
    const total = pct == null ? null : Math.round((0.9 * pct + att - warn) * 10) / 10;
    const bands = cfg.bands || [];
    const band = total == null ? null : bands.find((b) => Math.round(total) >= b[0]);
    const rated = items.filter((x) => x.rating).length;
    return { av, pct, att, warn, total, grade: band ? band[1] : null, meaning: band ? band[3] : "", rated };
  })();

  const save = async (quiet) => {
    setBusy(true); setErr("");
    try {
      await annRpc("perf_save", { p_assignment: id, p_scores: items.map((x) => ({ item_id: x.item_id, rating: x.rating || null, note: x.note || "" })), p_comment: comment });
      if (!quiet) toast("บันทึกแล้ว", "check");
      setDirty(false);
      return true;
    } catch (e) { setErr(e.message); return false; } finally { setBusy(false); }
  };
  const submit = async () => {
    const missing = items.filter((x) => !x.rating).length;
    if (missing) { setErr("ยังไม่ได้ให้คะแนน " + missing + " ข้อ"); return; }
    const noReason = items.filter((x) => (x.rating === 1 || x.rating === 5) && !(x.note || "").trim()).length;
    if (noReason) { setErr("ข้อที่ให้ระดับ 1 หรือ 5 ต้องเขียนเหตุผล (ยังขาด " + noReason + " ข้อ)"); return; }
    if (!window.confirm("ส่งใบประเมินของ " + r.name + "?\nส่งแล้วแก้ไม่ได้ จนกว่าจะถูกตีกลับ")) return;
    if (!(await save(true))) return;
    setBusy(true);
    try { await annRpc("perf_submit", { p_assignment: id }); toast("ส่งใบประเมินแล้ว", "checkCircle"); await load(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const recall = async () => {
    if (!window.confirm("ดึงใบของ " + r.name + " กลับมาแก้ไข?\nใบจะกลับเป็น \"กำลังประเมิน\" ต้องกดส่งใหม่อีกครั้ง")) return;
    setBusy(true); setErr("");
    try { await annRpc("perf_recall", { p_assignment: id }); toast("ดึงกลับมาแก้ไขแล้ว", "check"); await load(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const approveReview = async () => {
    const miss = changed.filter((x) => !(x.rnote || "").trim()).length;
    if (miss) { setErr("ข้อที่แก้คะแนนต้องเขียนเหตุผล (ยังขาด " + miss + " ข้อ)"); return; }
    if (changed.length && !window.confirm("แก้คะแนน " + changed.length + " ข้อ แล้วอนุมัติ?\nคะแนนเดิมของผู้ประเมินคนที่ 1 จะถูกเก็บไว้ให้ตรวจสอบได้")) return;
    setBusy(true); setErr("");
    try {
      if (changed.length || !hrAct) await annRpc("perf_review_save", { p_assignment: id, p_scores: changed.map((x) => ({ item_id: x.item_id, rating: x.rating, note: x.rnote })), p_comment: note2, p_approve: !hrAct });
      if (hrAct) await annRpc("perf_hr_decide", { p_ids: [id], p_action: "approve", p_comment: note2 });
      toast(changed.length ? "แก้ " + changed.length + " ข้อ และอนุมัติแล้ว" : "อนุมัติแล้ว", "check"); setNote2(""); await load();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const review = async (action) => {
    if (action === "return" && !note2.trim()) { setErr("ตีกลับต้องเขียนเหตุผล"); return; }
    setBusy(true); setErr("");
    try {
      if (hrAct) await annRpc("perf_hr_decide", { p_ids: [id], p_action: action, p_comment: note2 });
      else await annRpc("perf_review", { p_assignment: id, p_action: action, p_comment: note2 });
      toast(action === "approve" ? "อนุมัติแล้ว" : action === "return" ? "ตีกลับแล้ว" : "เปิดใหม่แล้ว", "check"); setNote2(""); await load();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const groups = [
    ["A", ANN_SECTION.A], ["B", lead ? ANN_SECTION.B_lead : ANN_SECTION.B_skill], ["C", ANN_SECTION.C],
  ].map(([k, label]) => [k, label, items.filter((x) => x.section === k)]).filter((g) => g[2].length);
  const w = (cfg.weights || {})[r.level] || {};
  const hrCanDecide = (isHrUI || meRev) && ["submitted", "reviewed"].includes(r.status);
  // ถ้า HR ปรับผลแล้ว (และยังไม่ได้แก้คะแนนค้างในหน้า) แสดงค่าที่ปรับ ไม่ใช่ค่าที่คิดสด
  const useAdj = r.adjusted && !dirty;
  const shownTotal = useAdj ? r.total : live.total;
  const allRated = live.rated === items.length && items.length > 0;
  const shownGrade = r.eligible && allRated ? (useAdj ? r.grade : live.grade) : null;
  const parts = annParts({ avg_a: live.av.A, avg_b: live.av.B, avg_c: live.av.C }, w);
  const SEC_NAME = { A: "A รายละเอียดงาน (JD)", B: lead ? "B การบริหารจัดการงานและบุคลากร" : "B การบริหารจัดการงานและบุคลากร", C: "C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น" };
  const deds = f.deductions || [];
  const evs = f.events || [];
  const tenure = (() => { if (!r.hire_date) return "—"; const [y, m] = r.hire_date.split("-").map(Number); const now = new Date(); let mm = (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m; return Math.floor(mm / 12) + " ปี " + (mm % 12) + " เดือน"; })();

  const printForm = () => {
    const sec = groups.map(([k, label, xs]) => `<h2>${annEsc(label)} · น้ำหนัก ${w[k] || 0}%</h2><table><tr><th style="width:28px">#</th><th>หัวข้อ</th><th class="n" style="width:60px">ระดับ</th><th>เหตุผล / ตัวอย่างผลงาน</th></tr>${xs.map((x, i) => `<tr><td>${i + 1}</td><td>${annEsc(x.title)}${x.standard ? `<div class="sub">มาตรฐานระดับ 3: ${annEsc(x.standard)}</div>` : ""}</td><td class="n"><b>${x.rating || "—"}</b>${x.orig_rating != null && x.orig_rating !== x.rating ? `<div class="sub">เดิม ${x.orig_rating}</div>` : ""}</td><td>${annEsc(x.note || "")}${x.orig_rating != null && x.orig_rating !== x.rating ? `<div class="sub">แก้โดย ${annEsc(x.revised_by || "")}: ${annEsc(x.revise_note || "")}</div>` : ""}</td></tr>`).join("")}</table>`).join("");
    annPrint("ใบประเมิน " + r.name, annPrintHead("แบบประเมินผลการปฏิบัติงานประจำปี", (f.cycle || {}).name + " · เลขที่ " + (r.doc_no || "")) +
      `<table><tr><td>ชื่อ-สกุล <b>${annEsc(r.name)}</b></td><td>รหัส <b>${annEsc(r.employee_id)}</b></td><td>สถานะ <b>${annEsc((ANN_STATUS[r.status] || [r.status])[0])}</b></td></tr>
       <tr><td>ตำแหน่ง ${annEsc(r.position)}</td><td>หน่วยงาน ${annEsc(r.dept_name)}</td><td>ระดับ ${annEsc(ANN_LEVEL[r.level])}</td></tr>
       <tr><td colspan="2">JD ${annEsc(r.jd_id ? r.jd_id + " " + (r.jd_title || "") : "—")}</td><td>เริ่มงาน ${annEsc(annDate(r.hire_date))} (${annEsc(tenure)})</td></tr></table>
       <div style="margin-top:10px">${parts.map(([k, v, mx]) => `<span class="box">${annEsc(SEC_NAME[k])}: <b>${v.toFixed(1)}</b> / ${mx.toFixed(1)}</span>`).join("")}<span class="box">การมาทำงาน: <b>${annFmt(live.att)}</b> / 10</span><span class="box">หักใบเตือน: <b>${annFmt(live.warn)}</b></span>
       <span class="box">คะแนนรวม: <b>${annFmt(shownTotal)}</b>${useAdj ? ' <span class="adj">(ปรับ)</span>' : ""}</span><span class="box">เกรด: <b>${shownGrade || "—"}</b></span></div>
       ${useAdj ? `<div class="sub" style="margin-top:6px">HR ปรับผล: ระบบคิดได้ ${annFmt(r.calc_total)} (${r.calc_grade || "—"}) · เหตุผล: ${annEsc(r.adj_reason || "")}</div>` : ""}
       ${sec}<h2>ความเห็นของผู้ประเมิน / สิ่งที่ควรพัฒนา</h2><div style="border:1px solid #cbd5e1;min-height:50px;padding:6px">${annEsc(comment)}</div>
       <div class="sign"><div>ผู้ประเมิน</div><div>ผู้จัดการฝ่าย</div><div>ฝ่ายบุคคล</div><div>พนักงานรับทราบ</div></div>`);
  };

  return (
    <div className="grid">
      <div className="row" style={{ gap: 8, justifyContent: "space-between" }}>
        <button className="btn btn-ghost btn-sm" onClick={() => { if (dirty && !window.confirm("ยังไม่ได้บันทึก ออกจากหน้านี้?")) return; onBack(); }}><Icon name="chevLeft" size={15} />กลับรายชื่อ</button>
        <button className="btn btn-ghost btn-sm" onClick={printForm}><Icon name="file" size={14} />พิมพ์ใบประเมิน</button>
      </div>
      <Card pad>
        <div className="row wrap" style={{ gap: 16, justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div className="row" style={{ gap: 10 }}><span style={{ fontWeight: 700, fontSize: 18 }}>{r.name}</span><AnnStatus s={r.status} /></div>
            <div className="muted" style={{ fontSize: 13.5, marginTop: 3 }}>{r.employee_id} · {r.position} · {r.dept_name}</div>
            <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>เลขที่ {r.doc_no} · ระดับ: {ANN_LEVEL[r.level]} · JD: {r.jd_id ? r.jd_id + " " + (r.jd_title || "") : "ยังไม่ผูก JD"}</div>
            <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>{r.line_name ? "สาย: " + r.line_name + " · " : ""}ผู้ประเมินคนที่ 1: <b>{r.evaluator_name || "HR"}</b>{r.evaluator_id && !r.evaluator_registered ? " (ยังไม่ลงทะเบียน — บัญชีหน่วยงาน/HR กรอกแทน)" : ""}{r.reviewer_name ? <> · คนที่ 2: <b>{r.reviewer_name}</b>{!r.reviewer_registered ? " (ยังไม่ลงทะเบียน — ส่งตรงถึง HR)" : ""}</> : " · ไม่มีคนที่ 2 (ส่งตรงถึง HR)"}{r.revised_items ? <span style={{ color: "#7c3aed", fontWeight: 600 }}> · ผู้ประเมินคนที่ 2 แก้คะแนน {r.revised_items} ข้อ</span> : null}</div>
            {r.status !== "approved" && <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>ขั้นถัดไป: <b>{ANN_NEXT[r.status]}</b></div>}
          </div>
          <div style={{ textAlign: "center", minWidth: 150 }}>
            <div className="muted" style={{ fontSize: 12 }}>{useAdj ? "คะแนนรวม (HR ปรับ)" : "คะแนนรวม (ประมาณ)"}</div>
            <div className="mono" style={{ fontSize: 30, fontWeight: 700, color: useAdj ? "#c2410c" : undefined }}>{annFmt(shownTotal)}</div>
            <AnnGrade g={shownGrade} />
            <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>{!r.eligible ? "ไม่อยู่ในรอบประเมิน — ไม่คิดเกรด" : useAdj ? "ระบบคิดได้ " + annFmt(r.calc_total) + " (" + (r.calc_grade || "—") + ")" : live.rated + "/" + items.length + " ข้อ" + (allRated && live.meaning ? " · " + live.meaning : "")}</div>
          </div>
        </div>
        <hr className="divider" style={{ margin: "14px 0" }} />
        {/* สรุปคะแนนรายส่วน (แบบหน้า Summary of Evaluation) — ส่วน A/B/C รวมกันเต็ม 90 + การมาทำงาน 10 − ใบเตือน */}
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
          {parts.map(([k, v, mx]) => (
            <div key={k} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "10px 12px" }}>
              <div className="muted" style={{ fontSize: 12 }}>{SEC_NAME[k]} ({w[k]}%)</div>
              <div className="mono" style={{ fontSize: 20, fontWeight: 700 }}>{v.toFixed(1)}<span className="muted" style={{ fontSize: 12, fontWeight: 400 }}> / {mx.toFixed(1)}</span></div>
              <div className="muted" style={{ fontSize: 11.5 }}>ระดับเฉลี่ย {live.av[k].toFixed(2)}</div>
            </div>
          ))}
          {!parts.length && <div className="muted" style={{ fontSize: 13 }}>ยังไม่ได้ให้คะแนน · น้ำหนัก A {w.A || 0} · B {w.B || 0} · C {w.C || 0}</div>}
          <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "10px 12px" }}>
            <div className="muted" style={{ fontSize: 12 }}>การมาทำงาน</div>
            <div className="mono" style={{ fontSize: 20, fontWeight: 700, color: live.att < 0 ? "var(--red)" : undefined }}>{annFmt(live.att)}<span className="muted" style={{ fontSize: 12, fontWeight: 400 }}> / 10</span></div>
          </div>
          <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "10px 12px" }}>
            <div className="muted" style={{ fontSize: 12 }}>หักใบเตือน</div>
            <div className="mono" style={{ fontSize: 20, fontWeight: 700, color: live.warn ? "var(--red)" : undefined }}>{live.warn ? "−" + annFmt(live.warn) : "0"}</div>
          </div>
        </div>
        {!can && r.status === "pending" && !f.is_hr && <div className="muted" style={{ marginTop: 10, fontSize: 13 }}>ยังไม่อยู่ในช่วงเปิดรับประเมิน — ดูหัวข้อล่วงหน้าได้ แต่ยังให้คะแนนไม่ได้</div>}
        {r.status === "returned" && (r.reviewer_comment || r.hr_comment) && <div style={{ marginTop: 10, padding: "10px 13px", borderRadius: 10, background: "var(--red-soft)", color: "#be123c", fontSize: 13 }}>ถูกตีกลับ: {r.hr_comment || r.reviewer_comment}</div>}
      </Card>

      <Card><div style={{ padding: "0 8px" }}><Tabs tabs={[{ id: "score", label: "ให้คะแนน" }, { id: "emp", label: "ข้อมูลพนักงาน" }, { id: "ded", label: "การมาทำงาน การลา & ใบเตือน", count: deds.filter((d) => !d.waived).length }, { id: "log", label: "ประวัติการดำเนินการ", count: evs.length }]} active={ftab} onChange={setFtab} /></div></Card>

      {ftab === "emp" && (
        <Card pad>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, fontSize: 13.5 }}>
            {[["รหัสพนักงาน", r.employee_id], ["ชื่อ-สกุล", r.name], ["ตำแหน่ง", r.position], ["หน่วยงาน", r.dept_name], ["ระดับตำแหน่ง (ใช้คิดน้ำหนัก)", ANN_LEVEL[r.level]],
              ["JD ที่ใช้ประเมิน", r.jd_id ? r.jd_id + " · " + (r.jd_title || "") : "ยังไม่ผูก"], ["วันเริ่มงาน", annDate(r.hire_date)], ["อายุงาน", tenure],
              ["สถานะพนักงาน", r.employment_status === "RESIGNED" ? "ลาออกแล้ว" : r.employment_status === "PROBATION" ? "ทดลองงาน" : "ปฏิบัติงาน"],
              ["ผู้ประเมินตามสาย", r.evaluator_name || "—"], ["ผู้ทบทวน", r.reviewer_name || "— (ส่งตรงถึง HR)"], ["อยู่ในรอบประเมิน", r.eligible ? "ใช่" : "ไม่ — " + (r.eligible_note || "")]]
              .map(([k, v]) => <div key={k}><div className="muted" style={{ fontSize: 12 }}>{k}</div><div style={{ fontWeight: 600 }}>{v || "—"}</div></div>)}
          </div>
        </Card>
      )}

      {ftab === "ded" && <AnnLeaveCard att={f.attendance} />}
      {ftab === "ded" && (
        <Card>
          <CardHead title="รายการหักคะแนน" sub="การมาทำงานเริ่มที่ 10 แล้วหักตามรายการ · ใบเตือนหักจากคะแนนรวม · ข้อมูลจากตอกบัตรและใบเตือนใน HR Core" />
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>รายการ</th><th>จำนวน</th><th>หัก</th><th>ที่มา</th>{f.is_hr && <th>หมายเหตุ</th>}</tr></thead>
            <tbody>{deds.map((d, i) => (
              <tr key={i} style={{ opacity: d.waived ? 0.45 : 1 }}>
                <td>{annDeductLabel(d.kind)}{d.waived && <span className="muted"> (ไม่นับ)</span>}</td><td className="num">{annFmt(d.qty)}</td><td className="num">{annFmt(d.points)}</td>
                <td style={{ fontSize: 12.5 }}>{d.source === "manual" ? "HR กรอก" : d.source === "warning" ? "ใบเตือน" : "ตอกบัตร"}</td>{f.is_hr && <td style={{ fontSize: 12.5 }}>{d.note}</td>}
              </tr>))}
              {!deds.length && <tr><td colSpan={5} className="muted" style={{ textAlign: "center", padding: 22 }}>ไม่มีรายการหัก — ได้คะแนนการมาทำงานเต็ม 10</td></tr>}
            </tbody>
          </table></div>
        </Card>
      )}

      {ftab === "log" && (
        <Card>
          <CardHead title="ประวัติการดำเนินการ" sub="บันทึกอัตโนมัติทุกครั้งที่เปลี่ยนสถานะหรือ HR ปรับผล · แก้ไขย้อนหลังไม่ได้" />
          <div style={{ padding: "0 20px 16px", display: "grid", gap: 8 }}>
            {evs.map((e, i) => (
              <div key={i} className="row" style={{ gap: 12, alignItems: "flex-start", borderLeft: "3px solid " + (e.action === "status" ? "var(--blue, #2563eb)" : "#c2410c"), paddingLeft: 10 }}>
                <div className="mono muted" style={{ fontSize: 12, minWidth: 120 }}>{annDateTime(e.at)}</div>
                <div style={{ fontSize: 13.5 }}>
                  {e.action === "status" ? <>{(ANN_STATUS[e.from] || [e.from])[0]} → <b>{(ANN_STATUS[e.to] || [e.to])[0]}</b></>
                    : e.action === "revise" ? <b style={{ color: "#7c3aed" }}>แก้คะแนน "{(e.data || {}).title}": {(e.data || {}).from} → {(e.data || {}).to}</b>
                    : e.action === "adjust" ? <b style={{ color: "#c2410c" }}>HR ปรับผล: {e.data && e.data.new_total != null ? "คะแนน " + annFmt(e.data.new_total) : ""}{e.data && e.data.new_grade ? " เกรด " + e.data.new_grade : ""}{e.data && e.data.calc_total != null ? " (ระบบคิด " + annFmt(e.data.calc_total) + " / " + (e.data.calc_grade || "—") + ")" : ""}</b>
                    : <b>ยกเลิกการปรับผล — กลับไปใช้คะแนนที่ระบบคิด</b>}
                  <div className="muted" style={{ fontSize: 12 }}>{e.actor}{e.note ? " · " + e.note : ""}</div>
                </div>
              </div>
            ))}
            {!evs.length && <div className="muted" style={{ fontSize: 13 }}>ยังไม่มีการดำเนินการ</div>}
          </div>
        </Card>
      )}

      {ftab === "score" && isHrUI && r.eligible && r.complete && <AnnAdjustPanel r={r} bands={cfg.bands || []} dirty={dirty} onDone={load} />}

      {ftab === "score" && <>
      {rvMode && <Card pad><div style={{ fontSize: 13.5, color: "#8a5a00" }}><b>คุณเป็น{hrAct ? " HR (ตรวจแทนผู้ประเมินคนที่ 2)" : "ผู้ประเมินคนที่ 2"}</b> — ถ้าไม่เห็นด้วยกับข้อไหน กดระดับใหม่ได้เลยแล้วเขียนเหตุผล · คะแนนเดิมของผู้ประเมินคนที่ 1 ถูกเก็บไว้ ·
        หรือกด "ตีกลับให้แก้" ให้ผู้ประเมินคนที่ 1 แก้เอง {changed.length > 0 && <b> · แก้แล้ว {changed.length} ข้อ</b>}</div></Card>}
      <Card pad>
        <div className="row wrap" style={{ gap: 8, fontSize: 12.5 }}>
          <b>ระดับ:</b>{ANN_RATING.map(([n, t]) => <span key={n} className="badge b-gray">{n} = {t}</span>)}
          <span className="muted">· ให้ 1 หรือ 5 ต้องเขียนเหตุผล</span>
        </div>
      </Card>

      {groups.map(([k, label, xs]) => (
        <Card key={k}>
          <CardHead title={label} sub={"น้ำหนัก " + (w[k] || 0) + "% · ระดับเฉลี่ย " + (live.av[k] == null ? "—" : live.av[k].toFixed(2) + " · Gap เทียบระดับที่คาดหวัง (3) " + annGapTxt(live.av[k] - 3))} />
          <div style={{ padding: "0 20px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
            {xs.map((x, i) => {
              const needNote = (x.rating === 1 || x.rating === 5) && !(x.note || "").trim();
              return (
                <div key={x.item_id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{i + 1}. {x.title}</div>
                  {x.standard && <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>มาตรฐานระดับ 3: {x.standard}</div>}
                  <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
                    {ANN_RATING.map(([n, t]) => (
                      <button key={n} disabled={!(can || rvMode)} onClick={() => setItem(x.item_id, { rating: rvMode ? n : (x.rating === n ? null : n) })} title={t}
                        className={"btn btn-sm " + (x.rating === n ? "btn-pri" : "btn-ghost")} style={{ minWidth: 44, fontWeight: 700 }}>{n}</button>
                    ))}
                    <span className="muted" style={{ fontSize: 12.5, marginLeft: 6 }}>{x.rating ? ANN_RATING[x.rating - 1][1] : "ยังไม่ให้คะแนน"}</span>
                    {x.rating && <AnnGap g={x.rating - 3} />}
                  </div>
                  {/* แก้โดยผู้ประเมินคนที่ 2 แล้ว — แสดงของเดิมเสมอ (ตรวจสอบได้) */}
                  {x.orig_rating != null && x.orig_rating !== baseRating[x.item_id] && x.rating === baseRating[x.item_id] && (
                    <div style={{ marginTop: 8, padding: "8px 11px", borderRadius: 8, background: "#f3eefe", color: "#5b21b6", fontSize: 12.5 }}>
                      ผู้ประเมินคนที่ 1 ให้ <b>{x.orig_rating}</b> → แก้เป็น <b>{x.rating}</b> โดย {x.revised_by} · {annDateTime(x.revised_at)}
                      <div>เหตุผลที่แก้: {x.revise_note}</div>{x.orig_note && <div style={{ opacity: .8 }}>เหตุผลเดิม: {x.orig_note}</div>}
                    </div>)}
                  {rvMode && x.rating !== baseRating[x.item_id] && (
                    <div style={{ marginTop: 8, padding: "8px 11px", borderRadius: 8, background: "#fff7e6", border: "1px solid #f5c26b", fontSize: 12.5 }}>
                      แก้จาก <b>{baseRating[x.item_id] || "—"}</b> เป็น <b>{x.rating}</b> · <button className="btn btn-ghost btn-sm" style={{ padding: "1px 8px" }} onClick={() => setItem(x.item_id, { rating: baseRating[x.item_id], rnote: "" })}>ยกเลิกการแก้ข้อนี้</button>
                      <input className="input" placeholder="เหตุผลที่แก้ (บังคับ) — ผู้ประเมินคนที่ 1 และ HR จะเห็น" value={x.rnote || ""} onChange={(e) => setItem(x.item_id, { rnote: e.target.value })}
                        style={{ marginTop: 6, fontSize: 13, borderColor: (x.rnote || "").trim() ? undefined : "var(--red)" }} />
                    </div>)}
                  {(can || x.note) && <input className="input" disabled={!can} placeholder={needNote ? "ต้องเขียนเหตุผล / ตัวอย่างผลงาน" : "เหตุผล / ตัวอย่างผลงาน (ไม่บังคับ)"} value={x.note || ""}
                    onChange={(e) => setItem(x.item_id, { note: e.target.value })} style={{ marginTop: 10, fontSize: 13.5, borderColor: needNote ? "var(--red)" : undefined }} />}
                </div>
              );
            })}
          </div>
        </Card>
      ))}
      {!groups.length && <Card pad><div className="muted">ใบนี้ยังไม่มีหัวข้อประเมิน — HR ต้องผูก JD ก่อน</div></Card>}

      <Card pad>
        <div className="field"><label>ความเห็นของผู้ประเมิน / สิ่งที่ควรพัฒนา</label>
          <textarea className="input" disabled={!can} value={comment} onChange={(e) => { setComment(e.target.value); setDirty(true); }} /></div>
        {r.reviewer_comment && r.status !== "returned" && <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>ความเห็นผู้ประเมินคนที่ 2: {r.reviewer_comment}</div>}
        {err && <div style={{ marginTop: 12, padding: "10px 13px", borderRadius: 10, background: "var(--red-soft)", color: "#be123c", fontSize: 13 }}>{err}</div>}
        <div className="row wrap" style={{ gap: 10, marginTop: 14, justifyContent: "flex-end" }}>
          {can && <button className="btn btn-ghost" disabled={busy} onClick={() => save(false)}><Icon name="check" size={15} />บันทึก</button>}
          {can && <button className="btn btn-pri" disabled={busy} onClick={submit}><Icon name="checkCircle" size={15} />ส่งใบประเมิน</button>}
          {/* ผู้ประเมินดึงใบที่ส่งแล้ว (ยังไม่อนุมัติ) กลับมาแก้เองได้ — HR ใช้ปุ่มตีกลับแทน */}
          {!isHrUI && annCanEval(r) && ["submitted", "reviewed"].includes(r.status) && <button className="btn btn-ghost" disabled={busy} onClick={recall}><Icon name="refresh" size={15} />ดึงกลับมาแก้ไข</button>}
        </div>
        {(f.can_review || hrCanDecide || (isHrUI && r.status === "approved")) && (
          <div style={{ marginTop: 16, borderTop: "1px solid var(--border)", paddingTop: 14 }}>
            <div className="field"><label>{hrAct ? "ความเห็น HR" : "ความเห็นผู้ประเมินคนที่ 2"} (ตีกลับต้องใส่)</label><input className="input" value={note2} onChange={(e) => setNote2(e.target.value)} /></div>
            <div className="row wrap" style={{ gap: 10, marginTop: 10, justifyContent: "flex-end" }}>
              {r.status === "approved"
                ? <button className="btn btn-ghost" disabled={busy} onClick={() => review("reopen")}>ยกเลิกอนุมัติ</button>
                : <>
                    <button className="btn btn-ghost" disabled={busy} style={{ color: "var(--red)" }} onClick={() => review("return")}><Icon name="x" size={15} />ตีกลับให้แก้</button>
                    <button className="btn btn-pri" disabled={busy} onClick={approveReview}><Icon name="check" size={15} />{changed.length ? "บันทึกการแก้ " + changed.length + " ข้อ + อนุมัติ" : hrAct ? "HR อนุมัติ" : "อนุมัติ ส่งต่อ HR"}</button>
                  </>}
            </div>
          </div>
        )}
      </Card>
      </>}
    </div>
  );
}

/* HR ปรับผล (Calibration) — ใส่เกรด หรือคะแนนรวมใหม่ พร้อมเหตุผล · ระบบเก็บค่าที่คิดไว้และประวัติทุกครั้ง */
function AnnAdjustPanel({ r, bands, dirty, onDone }) {
  const [open, setOpen] = useAnnS(false);
  const [mode, setMode] = useAnnS("grade");
  const [grade, setGrade] = useAnnS(r.adjusted && r.grade ? r.grade : "");
  const [total, setTotal] = useAnnS(r.adjusted ? String(r.total) : "");
  const [reason, setReason] = useAnnS(r.adj_reason || "");
  const [busy, setBusy] = useAnnS(false);
  const run = async (clear) => {
    if (dirty) { toast("บันทึกคะแนนก่อน แล้วค่อยปรับผล", "x"); return; }
    if (!clear && !reason.trim()) { toast("ต้องเขียนเหตุผลการปรับ", "x"); return; }
    if (!clear && mode === "grade" && !grade) { toast("เลือกเกรดก่อน", "x"); return; }
    if (!clear && mode === "total" && (total === "" || isNaN(Number(total)))) { toast("ใส่คะแนนเป็นตัวเลข", "x"); return; }
    if (clear && !window.confirm("ยกเลิกการปรับผล กลับไปใช้คะแนนที่ระบบคิด (" + annFmt(r.calc_total) + " / " + (r.calc_grade || "—") + ")?")) return;
    setBusy(true);
    try {
      await annRpc("perf_adjust", clear ? { p_assignment: r.assignment_id, p_total: null, p_grade: null, p_reason: reason || "ยกเลิกการปรับ" }
        : { p_assignment: r.assignment_id, p_total: mode === "total" ? Number(total) : null, p_grade: mode === "grade" ? grade : null, p_reason: reason.trim() });
      toast(clear ? "ยกเลิกการปรับแล้ว" : "ปรับผลแล้ว", "check"); setOpen(false); await onDone();
    } catch (e) { toast(e.message, "x"); } finally { setBusy(false); }
  };
  return (
    <Card pad>
      <div className="row wrap" style={{ gap: 10, justifyContent: "space-between" }}>
        <div style={{ fontSize: 13.5 }}>
          <b>ปรับผล (Calibration)</b> · ระบบคิดได้ <b className="mono">{annFmt(r.calc_total)}</b> เกรด <AnnGrade g={r.calc_grade} />
          {r.adjusted && <span style={{ color: "#c2410c" }}> → ใช้ <b>{annFmt(r.total)}</b> เกรด <b>{r.grade}</b> · {r.adj_reason} ({r.adj_by}, {annDateTime(r.adj_at)})</span>}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {r.adjusted && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(true)}>ยกเลิกการปรับ</button>}
          <button className="btn btn-soft btn-sm" onClick={() => setOpen(!open)}><Icon name="sliders" size={14} />{r.adjusted ? "แก้การปรับ" : "ปรับผล"}</button>
        </div>
      </div>
      {open && (
        <div className="row wrap" style={{ gap: 10, marginTop: 12, alignItems: "flex-end" }}>
          <Seg options={[{ value: "grade", label: "ปรับเกรด" }, { value: "total", label: "ปรับคะแนนรวม" }]} value={mode} onChange={setMode} />
          {mode === "grade"
            ? <div className="field" style={{ width: 140 }}><label>เกรดใหม่</label><select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}><option value="">— เลือก —</option>{bands.map((b) => <option key={b[1]} value={b[1]}>{b[1]} · {b[3]}</option>)}</select></div>
            : <div className="field" style={{ width: 140 }}><label>คะแนนรวมใหม่</label><input className="input" type="number" step="0.1" value={total} onChange={(e) => setTotal(e.target.value)} /></div>}
          <div className="field" style={{ flex: 1, minWidth: 240 }}><label>เหตุผล (บังคับ — แสดงในรายงานการปรับผล)</label><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น มติคณะกรรมการ Calibration 20/12/2569" /></div>
          <button className="btn btn-pri" disabled={busy} onClick={() => run(false)}><Icon name="check" size={15} />บันทึกการปรับ</button>
        </div>
      )}
      <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>ปรับเกรด = โบนัสตามเกรดใหม่ · ปรับคะแนนรวม = เกรดคิดจากคะแนนใหม่ · ทุกครั้งที่ปรับจะถูกบันทึกในประวัติและรายงานการปรับผล</div>
    </Card>
  );
}

/* =========================================================
   HR: ภาพรวม
   ========================================================= */
function AnnualOverview({ rows, rowsAll, cycle }) {
  const nExcl = (rowsAll || rows).filter((r) => r.excluded).length;
  const el = rows.filter((r) => r.eligible);
  const cnt = (s) => el.filter((r) => r.status === s).length;
  const bands = (cycle.config && cycle.config.bands) || [];
  const byDept = {};
  el.forEach((r) => { const d = byDept[r.dept_name || r.dept] = byDept[r.dept_name || r.dept] || { n: 0, sent: 0, appr: 0, grades: {} }; d.n++; if (!["pending", "draft", "returned"].includes(r.status)) d.sent++; if (r.status === "approved") d.appr++; if (r.grade) d.grades[r.grade] = (d.grades[r.grade] || 0) + 1; });
  const gradeTotal = {}; el.forEach((r) => { if (r.grade) gradeTotal[r.grade] = (gradeTotal[r.grade] || 0) + 1; });
  const graded = Object.values(gradeTotal).reduce((a, b) => a + b, 0);
  const noJd = el.filter((r) => !r.jd_id).length;
  const exportCsv = () => {
    const H = ["เลขที่", "รหัส", "ชื่อ-สกุล", "หน่วยงาน", "ตำแหน่ง", "สถานะ", "ผลงาน(เต็ม90)", "มาทำงาน(เต็ม10)", "หักใบเตือน", "คะแนนรวม", "เกรด", "โบนัส(เดือน)", "สัดส่วนอายุงาน", "ขึ้นเงินเดือน(%)", "HR ปรับผล", "คะแนนที่ระบบคิด", "เกรดที่ระบบคิด", "เหตุผลการปรับ"];
    const R = el.map((r) => [r.doc_no, r.employee_id, r.name, r.dept_name, r.position, (ANN_STATUS[r.status] || [r.status])[0], r.perf_pct == null ? "" : (0.9 * r.perf_pct).toFixed(1), r.attendance_points, r.warning_points, r.total, r.grade || "", r.bonus_months == null ? "" : r.bonus_months, r.bonus_factor == null ? "" : r.bonus_factor, r.raise_pct == null ? "" : r.raise_pct,
      r.adjusted ? "ปรับ" : "", r.adjusted ? r.calc_total : "", r.adjusted ? r.calc_grade || "" : "", r.adjusted ? r.adj_reason || "" : ""]);
    window.downloadCSV("ผลประเมิน-" + cycle.id + ".csv", H, R);
  };
  return (
    <>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14 }}>
        <Stat icon="users" label="ต้องประเมิน" value={el.length} sub={rows.length - el.length + " คนไม่อยู่ในรอบ" + (nExcl ? " · " + nExcl + " คนไม่ต้องประเมิน" : "")} />
        <Stat icon="clock" label="ยังไม่ส่ง" value={cnt("pending") + cnt("draft") + cnt("returned")} tone="#e08a00" soft="#fdf1dc" sub={cnt("returned") + " ใบถูกตีกลับ"} />
        <Stat icon="checkCircle" label="รอ HR อนุมัติ" value={cnt("reviewed") + cnt("submitted")} tone="#0d9488" soft="#e2f4f2" />
        <Stat icon="award" label="อนุมัติแล้ว" value={cnt("approved")} tone="#16a34a" soft="#e7f6ec" />
      </div>
      {noJd > 0 && <Card pad><div style={{ color: "#b45309", fontSize: 13.5 }}><Icon name="alert" size={15} /> มี {noJd} คนที่ยังไม่ผูก JD — ใบของคนกลุ่มนี้มีแค่ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น (แก้ได้ที่แท็บ รายชื่อ & ผู้ประเมิน)</div></Card>}
      <Card>
        <CardHead title="การกระจายเกรด" sub={graded + " คนที่ให้คะแนนครบแล้ว"} right={annIsHR() ? <button className="btn btn-soft btn-sm" onClick={exportCsv}><Icon name="download" size={14} />ส่งออก CSV ไป Bplus</button> : null} />
        <div className="row wrap" style={{ gap: 10, padding: "0 20px 18px" }}>
          {bands.map((b) => (
            <div key={b[1]} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "10px 14px", minWidth: 96 }}>
              <AnnGrade g={b[1]} /><div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{gradeTotal[b[1]] || 0}</div>
              <div className="muted" style={{ fontSize: 11.5 }}>{graded ? Math.round((gradeTotal[b[1]] || 0) / graded * 100) : 0}% · {b[3]}</div>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <CardHead title="ความคืบหน้ารายหน่วยงาน" right={annIsHR() ? <button className="btn btn-soft btn-sm" onClick={async () => {
          if (!window.confirm("ส่งแจ้งเตือนในระบบ (รูปกระดิ่ง) ถึงบัญชีหน่วยงานที่ยังมีใบรอให้คะแนน?")) return;
          try { const d = await annRpc("perf_notify_pending", { p_cycle: cycle.id }); toast("ส่งแจ้งเตือนแล้ว " + d.accounts + " บัญชี", "check"); }
          catch (e) { toast(e.message, "x"); } }}><Icon name="bell" size={14} />แจ้งเตือนหน่วยงานที่ยังไม่ส่ง</button> : null} />
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>หน่วยงาน</th><th>ต้องประเมิน</th><th>ส่งแล้ว</th><th>อนุมัติแล้ว</th>{bands.map((b) => <th key={b[1]}>{b[1]}</th>)}</tr></thead>
          <tbody>{Object.entries(byDept).map(([d, v]) => (
            <tr key={d}><td><b>{d}</b></td><td className="num">{v.n}</td><td className="num">{v.sent}</td><td className="num">{v.appr}</td>{bands.map((b) => <td key={b[1]} className="num">{v.grades[b[1]] || ""}</td>)}</tr>
          ))}</tbody>
        </table></div>
      </Card>
    </>
  );
}

/* ---------- HR: ใบประเมินทั้งหมด + อนุมัติเป็นชุด ---------- */
function AnnualAllForms({ rows, onOpen, reload, preset }) {
  const [st, setSt] = useAnnS(preset || "all");
  const [dept, setDept] = useAnnS("all");
  const [q, setQ] = useAnnS("");
  const [sel, setSel] = useAnnS({});
  const [busy, setBusy] = useAnnS(false);
  const depts = [...new Set(rows.map((r) => r.dept_name || r.dept))];
  const list = rows.filter((r) => r.eligible)
    .filter((r) => st === "all" || (st === "todo" ? annTodoStatus(r.status) : st === "wait" ? annWaitStatus(r.status) : r.status === st))
    .filter((r) => dept === "all" || (r.dept_name || r.dept) === dept)
    .filter((r) => !q || (r.name + r.employee_id).toLowerCase().includes(q.toLowerCase()));
  const picked = list.filter((r) => sel[r.assignment_id] && ["submitted", "reviewed"].includes(r.status)).map((r) => r.assignment_id);
  const approve = async () => {
    if (!picked.length || !window.confirm("อนุมัติ " + picked.length + " ใบ?")) return;
    setBusy(true);
    try { const d = await annRpc("perf_hr_decide", { p_ids: picked, p_action: "approve", p_comment: null }); toast("อนุมัติแล้ว " + d.count + " ใบ", "checkCircle"); setSel({}); await reload(); }
    catch (e) { toast(e.message, "x"); } finally { setBusy(false); }
  };
  return (
    <Card>
      <CardHead title={"ใบประเมิน " + list.length + " ใบ"} sub="เลือกใบที่รอ HR แล้วกดอนุมัติเป็นชุดได้"
        right={<button className="btn btn-pri btn-sm" disabled={busy || !picked.length} onClick={approve}><Icon name="check" size={14} />อนุมัติที่เลือก ({picked.length})</button>} />
      <div className="row wrap" style={{ gap: 10, padding: "0 20px 12px" }}>
        <select className="select" style={{ maxWidth: 200 }} value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="all">ทุกสถานะ</option><option value="wait">รอ HR อนุมัติ (ทั้งหมด)</option><option value="todo">ยังไม่ส่ง</option>
          {Object.entries(ANN_STATUS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}
        </select>
        <select className="select" style={{ maxWidth: 220 }} value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="all">ทุกหน่วยงาน</option>{depts.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <input className="input" style={{ maxWidth: 240 }} placeholder="ค้นหาชื่อ / รหัส" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th></th><th>เลขที่</th><th>พนักงาน</th><th>หน่วยงาน</th><th>สถานะ / ขั้นถัดไป</th><th>ส่งเมื่อ</th><th>ข้อ</th><th>ผลงาน</th><th>มาทำงาน</th><th>ใบเตือน</th><th>รวม</th><th>เกรด</th><th>โบนัส</th><th>ขึ้นเงิน</th></tr></thead>
        <tbody>{list.map((r) => (
          <tr key={r.assignment_id}>
            <td onClick={(e) => e.stopPropagation()}>{["submitted", "reviewed"].includes(r.status) && <input type="checkbox" checked={!!sel[r.assignment_id]} onChange={(e) => setSel({ ...sel, [r.assignment_id]: e.target.checked })} />}</td>
            <td className="mono" style={{ fontSize: 12 }}>{r.doc_no}</td>
            <td style={{ cursor: "pointer" }} onClick={() => onOpen(r.assignment_id)}><b>{r.name}</b><div className="muted" style={{ fontSize: 12 }}>{r.employee_id} · {r.position}</div></td>
            <td style={{ fontSize: 13 }}>{r.dept_name}{r.line_name && <div className="muted" style={{ fontSize: 11.5 }}>{r.line_name}</div>}</td>
            <td><AnnStatus s={r.status} />{r.status !== "approved" && <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>→ {ANN_NEXT[r.status]}</div>}{r.revised_items > 0 && <div style={{ fontSize: 11.5, color: "#7c3aed" }}>คนที่ 2 แก้ {r.revised_items} ข้อ</div>}</td>
            <td style={{ fontSize: 12.5 }}>{r.submitted_at ? annDate(new Date(new Date(r.submitted_at).getTime() + 7 * 3600e3).toISOString()) : "—"}</td>
            <td className="num">{r.items_rated}/{r.items_total}</td>
            <td className="num">{r.perf_pct == null ? "—" : annFmt(0.9 * r.perf_pct)}</td>
            <td className="num" style={{ color: Number(r.attendance_points) < 0 ? "var(--red)" : undefined }}>{annFmt(r.attendance_points)}</td>
            <td className="num">{Number(r.warning_points) ? "−" + annFmt(r.warning_points) : ""}</td>
            <td className="num"><AnnTotal r={r} /></td>
            <td><AnnGrade g={r.grade} /></td>
            <td className="num">{r.bonus_months == null ? "" : annFmt(r.bonus_months, 2)}</td>
            <td className="num">{r.raise_pct == null ? "" : r.raise_pct + "%"}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}

/* ---------- HR: รายชื่อ ผู้ประเมิน ระดับ JD สิทธิ์เข้ารอบ ---------- */
function AnnualSetup({ rows, cycle, reload, initial }) {
  const [busy, setBusy] = useAnnS(false);
  const [q, setQ] = useAnnS("");
  const [flt, setFlt] = useAnnS(initial || "all");
  // ไม่ต้องประเมิน = มีชื่อใน Bplus เพื่อทำเงินเดือนอย่างเดียว → ไม่มีใบ ไม่อยู่ในสรุปผล/รายงาน/สถิติ (ติ๊กคืนได้)
  const setExcl = async (r, on) => {
    let reason = null;
    if (on) {
      reason = window.prompt("ไม่ต้องประเมิน " + r.name + "\nเหตุผล (เช่น มีชื่อเพื่อทำเงินเดือนอย่างเดียว):", "มีชื่อใน Bplus เพื่อทำเงินเดือนอย่างเดียว");
      if (reason == null) return;
    } else if (!window.confirm("นำ " + r.name + " กลับเข้ารอบประเมิน?")) return;
    try { await annRpc("perf_set_excluded", { p_emp: r.employee_id, p_excluded: on, p_reason: reason }); toast(on ? "ตั้งเป็นไม่ต้องประเมินแล้ว" : "นำกลับเข้ารอบแล้ว", "check"); await reload(); }
    catch (e) { toast(e.message, "x"); }
  };
  const emps = (window.EMPLOYEES_ALL || window.EMPLOYEES || []).slice().sort((a, b) => (a.name || "").localeCompare(b.name || "", "th"));
  const jds = (window.JD_LIBRARY || []).slice().sort((a, b) => String(a.id).localeCompare(String(b.id), "en", { numeric: true }));
  const gen = async (refresh) => {
    if (refresh && !window.confirm("คำนวณผู้ประเมิน/ระดับ/JD ใหม่ให้ใบที่ยังไม่เริ่ม?\n(ใบที่เริ่มให้คะแนนแล้วจะไม่ถูกแตะ)")) return;
    setBusy(true);
    try { const d = await annRpc("perf_generate", { p_cycle: cycle.id, p_refresh: !!refresh }); toast("สร้างใหม่ " + d.created + " ใบ · ปรับ " + d.refreshed + " ใบ", "check"); await reload(); }
    catch (e) { toast(e.message, "x"); } finally { setBusy(false); }
  };
  const upd = async (r, patch) => {
    const { error } = await window.sb.from("perf_assignments").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", r.assignment_id);
    if (error) { toast("บันทึกไม่สำเร็จ: " + error.message, "x"); return; }
    toast("บันทึกแล้ว", "check"); reload();
  };
  const list = rows.filter((r) => flt === "excl" ? r.excluded : !r.excluded && (flt === "all" || (flt === "nojd" && !r.jd_id) || (flt === "out" && !r.eligible) || (flt === "noev" && !r.evaluator_id)))
    .filter((r) => !q || (r.name + r.employee_id + (r.dept_name || "")).toLowerCase().includes(q.toLowerCase()));
  return (
    <Card>
      <CardHead title="รายชื่อ & ผู้ประเมิน" sub="ผู้ประเมินมาจาก สายการประเมิน (ตั้งค่าระบบ › สายการประเมิน) — แก้ในตารางนี้ได้ชั่วคราว แต่จะถูกทับเมื่อแก้สาย · คนที่ไม่อยู่ในสายใช้หัวหน้า/ผู้จัดการของหน่วยงาน"
        right={<div className="row" style={{ gap: 8 }}>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => gen(false)}><Icon name="plus" size={14} />เพิ่มพนักงานใหม่</button>
          <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => gen(true)}><Icon name="refresh" size={14} />คำนวณใหม่ (ใบที่ยังไม่เริ่ม)</button>
        </div>} />
      <div className="row wrap" style={{ gap: 10, padding: "0 20px 12px" }}>
        <Seg options={[{ value: "all", label: "ทั้งหมด" }, { value: "nojd", label: "ยังไม่มี JD" }, { value: "out", label: "ไม่อยู่ในรอบ" }, { value: "noev", label: "ไม่มีผู้ประเมิน" }, { value: "excl", label: "ไม่ต้องประเมิน (" + rows.filter((r) => r.excluded).length + ")" }]} value={flt} onChange={setFlt} />
        <input className="input" style={{ maxWidth: 240 }} placeholder="ค้นหา" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>พนักงาน</th><th>ระดับ</th><th>JD</th><th>ผู้ประเมินคนที่ 1</th><th>ผู้ประเมินคนที่ 2</th><th>เข้ารอบ</th><th>ไม่ต้องประเมิน</th></tr></thead>
        <tbody>{list.map((r) => {
          const locked = r.status !== "pending";
          return (
            <tr key={r.assignment_id}>
              <td style={{ minWidth: 210 }}><b>{r.name}</b>{r.employment_status && !["ACTIVE", "PROBATION"].includes(r.employment_status) && <span style={{ marginLeft: 6 }}><Badge cls="b-red">{r.employment_status === "RESIGNED" ? "ลาออกแล้ว" : r.employment_status}</Badge></span>}
                <div className="muted" style={{ fontSize: 12 }}>{r.employee_id} · {r.dept_name} · {r.position}</div></td>
              <td><select className="select" style={{ minWidth: 150 }} disabled={locked} value={r.level} onChange={(e) => upd(r, { level: e.target.value })}>{Object.entries(ANN_LEVEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
              <td><select className="select" style={{ minWidth: 200, borderColor: r.jd_id ? undefined : "#e08a00" }} disabled={locked} value={r.jd_id || ""} onChange={(e) => upd(r, { jd_id: e.target.value || null })}>
                <option value="">— ยังไม่ผูก —</option>{jds.map((j) => <option key={j.id} value={j.id}>{j.id} · {j.title}</option>)}</select></td>
              <td><AnnPersonPick emps={emps} id={r.evaluator_id} name={r.evaluator_name} empty="—" onPick={(v) => upd(r, { evaluator_id: v })} /></td>
              <td><AnnPersonPick emps={emps} id={r.reviewer_id} name={r.reviewer_name} empty="— ไม่มี (ส่งตรงถึง HR) —" onPick={(v) => upd(r, { reviewer_id: v })} /></td>
              <td>
                <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" disabled={r.excluded} checked={!!r.eligible} onChange={(e) => upd(r, { eligible: e.target.checked, eligible_note: e.target.checked ? null : (r.eligible_note || "HR ยกเว้น") })} />{r.eligible ? "ประเมิน" : "ไม่ประเมิน"}</label>
                {!r.eligible && r.eligible_note && <div className="muted" style={{ fontSize: 11.5 }}>{r.eligible_note}</div>}
              </td>
              <td>
                <label className="row" style={{ gap: 6, fontSize: 13 }} title="มีชื่อเพื่อทำเงินเดือนอย่างเดียว — ไม่ประเมินและไม่นำไปวิเคราะห์ผล (มีผลทุกรอบ)">
                  <input type="checkbox" checked={!!r.excluded} onChange={(e) => setExcl(r, e.target.checked)} />{r.excluded ? "ไม่ต้องประเมิน" : ""}</label>
                {r.excluded && r.excluded_reason && <div className="muted" style={{ fontSize: 11.5 }}>{r.excluded_reason}</div>}
              </td>
            </tr>
          );
        })}</tbody>
      </table></div>
      <div className="muted" style={{ fontSize: 12, padding: "10px 20px 16px" }}>ระดับและ JD แก้ได้เฉพาะใบที่ยังไม่เริ่มให้คะแนน เพราะเปลี่ยนหัวข้อประเมิน ·
        <b> ไม่ต้องประเมิน</b> = มีชื่อใน Bplus เพื่อทำเงินเดือนอย่างเดียว: ไม่มีใบประเมิน ไม่นับในสรุปผล รายงาน และสถิติทุกหน้า มีผลทุกรอบจนกว่าจะเอาเครื่องหมายออก</div>
    </Card>
  );
}

/* เลือกคน: แสดงชื่อก่อน กดแล้วค่อยเปิดรายชื่อ (ถ้าสร้าง select ทุกแถวจะมีตัวเลือกหลายหมื่นอัน หน้าค้าง) */
function AnnPersonPick({ emps, id, name, empty, onPick }) {
  const [open, setOpen] = useAnnS(false);
  // ให้เลือกได้เฉพาะระดับเจ้าหน้าที่ขึ้นไป (posRank ≤ 9) · คนที่ถูกเลือกไว้แล้วยังแสดงเสมอ · เรียงตามหน่วยงาน → ตำแหน่งใหญ่ไปเล็ก
  const pick = useAnnM(() => (emps || []).filter((x) => x.id === id || (window.posRank(x.position) <= 9
    && ["ACTIVE", "PROBATION", "ON_LEAVE", "SUSPENDED"].includes(String(x.employment_status || "ACTIVE").toUpperCase()))).slice().sort(window.empOrderCmp), [emps, id]);
  const groups = []; pick.forEach((x) => { const g = groups[groups.length - 1]; if (g && g.dept === x.dept) g.list.push(x); else groups.push({ dept: x.dept, list: [x] }); });
  if (!open) return <button className="btn btn-ghost btn-sm" style={{ minWidth: 180, justifyContent: "flex-start" }} onClick={() => setOpen(true)}>{id ? (name || id) + " (" + id + ")" : empty}<Icon name="chevDown" size={13} /></button>;
  return (
    <select className="select" style={{ minWidth: 180 }} autoFocus value={id || ""} onBlur={() => setOpen(false)}
      onChange={(e) => { setOpen(false); if ((e.target.value || null) !== (id || null)) onPick(e.target.value || null); }}>
      <option value="">{empty}</option>
      {groups.map((g) => <optgroup key={g.dept} label={window.deptName(g.dept)}>{g.list.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.position} ({x.id})</option>)}</optgroup>)}
    </select>
  );
}

/* ---------- HR: นำเข้าใบเตือนจากไฟล์ Excel/CSV (26/11/2569) ----------
   ตรวจในฐานก่อน (disciplinary_import p_commit=false) → แสดงผลรายแถว → นำเข้าจริง → แนะนำให้กดดึงคะแนนหัก */
const WARN_COLS = { "รหัสพนักงาน": "employee_id", "ชื่อ-สกุล": "name", "ชื่อ": "name", "วันที่": "date", "ประเภท": "type", "เหตุผล": "reason", "เลขที่หนังสือ": "doc_no" };
async function annWarnTemplate() {
  try { await window.needXLSX(); } catch (e) { toast(e.message, "x"); return; }
  const X = window.XLSX; if (!X) { toast("โหลดตัวสร้าง Excel ไม่สำเร็จ", "x"); return; }
  const ws = X.utils.aoa_to_sheet([["รหัสพนักงาน", "ชื่อ-สกุล", "วันที่", "ประเภท", "เหตุผล", "เลขที่หนังสือ"]]);
  ws["!cols"] = [{ wch: 14 }, { wch: 28 }, { wch: 14 }, { wch: 20 }, { wch: 48 }, { wch: 16 }];
  const g = X.utils.aoa_to_sheet([["คอลัมน์", "วิธีกรอก"], ["รหัสพนักงาน *", "รหัส 6 หลัก เช่น 180038"], ["ชื่อ-สกุล", "ไม่บังคับ — ใช้ตรวจว่ารหัสตรงคน"],
    ["วันที่ *", "วว/ดด/ปปปป เช่น 15/03/2569 (ตั้งช่องเป็นข้อความ)"], ["ประเภท *", "วาจา / ลายลักษณ์อักษร / พักงาน"],
    ["เหตุผล *", "ถ้าเป็นเรื่องขาดงานให้มีคำว่า ขาดงาน"], ["เลขที่หนังสือ", "ไม่บังคับ"]]);
  g["!cols"] = [{ wch: 16 }, { wch: 60 }];
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, "ใบเตือน"); X.utils.book_append_sheet(wb, g, "วิธีกรอก");
  X.writeFile(wb, "แบบฟอร์มนำเข้าใบเตือน.xlsx");
}
function AnnWarnImport({ onDone }) {
  const [rows, setRows] = useAnnS(null);     // ข้อมูลจากไฟล์
  const [chk, setChk] = useAnnS(null);       // ผลตรวจจากฐาน
  const [fname, setFname] = useAnnS("");
  const [busy, setBusy] = useAnnS(false);
  const [done, setDone] = useAnnS(null);
  const pad = (n) => String(n).padStart(2, "0");
  const cell = (v) => v instanceof Date ? v.getFullYear() + "-" + pad(v.getMonth() + 1) + "-" + pad(v.getDate()) : String(v == null ? "" : v).trim();
  const onFile = async (ev) => {
    const file = ev.target.files && ev.target.files[0]; ev.target.value = "";
    if (!file) return;
    setChk(null); setDone(null); setRows(null); setFname(file.name);
    try {
      const X = await window.needXLSX();
      const wb = /\.csv$/i.test(file.name) ? X.read(await file.text(), { type: "string", raw: true }) : X.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      const raw = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "", raw: true });
      const out = raw.map((r) => { const o = {}; Object.keys(r).forEach((h) => { const k = WARN_COLS[String(h).replace(/\s*\*\s*$/, "").trim()]; if (k) o[k] = cell(r[h]); }); return o; })
        .filter((o) => Object.values(o).some((v) => v !== ""));
      if (!out.length) { toast("ไม่พบข้อมูลในไฟล์ — ตรวจหัวตารางให้ตรงแบบฟอร์ม", "x"); return; }
      if (!("employee_id" in out[0]) || !("date" in out[0]) || !("type" in out[0])) { toast("หัวตารางไม่ตรงแบบฟอร์ม (ต้องมี รหัสพนักงาน / วันที่ / ประเภท / เหตุผล)", "x"); return; }
      setRows(out); setBusy(true);
      setChk(await annRpc("disciplinary_import", { p_rows: out, p_commit: false }));
    } catch (e) { toast("อ่านไฟล์ไม่สำเร็จ: " + e.message, "x"); } finally { setBusy(false); }
  };
  const commit = async () => {
    if (!rows || !chk || !chk.ok) return;
    if (!window.confirm("นำเข้าใบเตือน " + chk.ok + " ใบ?" + (chk.error ? "\n(แถวที่ผิด " + chk.error + " แถวจะถูกข้าม)" : ""))) return;
    setBusy(true);
    try { const d = await annRpc("disciplinary_import", { p_rows: rows, p_commit: true }); setDone(d); setChk(null); setRows(null); toast("นำเข้าใบเตือน " + d.ok + " ใบแล้ว", "check"); }
    catch (e) { toast(e.message, "x"); } finally { setBusy(false); }
  };
  const ST = { ok: ["พร้อม", "var(--green, #16a34a)"], dup: ["ข้าม (ซ้ำ)", "#8a97ab"], error: ["ผิด", "var(--red, #e11d48)"] };
  return (
    <Card>
      <CardHead title="นำเข้าใบเตือน (Excel / CSV)" sub="1 แถว = 1 ใบ · ระบบตรวจทุกแถวก่อนบันทึก · ใบที่ รหัส+วันที่+ประเภท ซ้ำกับที่มีอยู่จะถูกข้าม"
        right={<button className="btn btn-ghost btn-sm" onClick={annWarnTemplate}><Icon name="download" size={14} />แบบฟอร์ม</button>} />
      <div style={{ padding: "0 20px 18px", display: "grid", gap: 12 }}>
        <div className="row wrap" style={{ gap: 10, alignItems: "center" }}>
          <label className="btn btn-soft btn-sm" style={{ cursor: "pointer" }}><Icon name="upload" size={14} />เลือกไฟล์
            <input type="file" accept=".xlsx,.xls,.csv" onChange={onFile} style={{ display: "none" }} /></label>
          <span className="muted" style={{ fontSize: 12.5 }}>{busy ? "กำลังตรวจ…" : fname || "ยังไม่ได้เลือกไฟล์"}</span>
        </div>
        {chk && (
          <>
            <div className="row wrap" style={{ gap: 14, fontSize: 13.5 }}>
              <b style={{ color: "var(--green, #16a34a)" }}>พร้อมนำเข้า {chk.ok}</b>
              {chk.dup > 0 && <span className="muted">ข้าม (ซ้ำ) {chk.dup}</span>}
              {chk.error > 0 && <b style={{ color: "var(--red, #e11d48)" }}>ผิด {chk.error} — แก้ในไฟล์แล้วเลือกใหม่ หรือนำเข้าเฉพาะแถวที่พร้อม</b>}
            </div>
            <div className="tbl-wrap" style={{ maxHeight: 360, overflow: "auto" }}><table className="tbl">
              <thead><tr><th>แถว</th><th>พนักงาน</th><th>วันที่</th><th>ประเภท</th><th>เหตุผล</th><th>ผลตรวจ</th></tr></thead>
              <tbody>{chk.rows.map((r) => (
                <tr key={r.row}>
                  <td className="num">{r.row + 1}</td>
                  <td><b>{r.employee_id}</b><div className="muted" style={{ fontSize: 12 }}>{r.name || "—"}</div></td>
                  <td>{r.date ? annDate(r.date) : "—"}</td><td style={{ fontSize: 13 }}>{r.type}</td>
                  <td style={{ fontSize: 12.5, maxWidth: 260 }}>{r.reason || "—"}</td>
                  <td style={{ fontSize: 12.5 }}><b style={{ color: ST[r.status][1] }}>{ST[r.status][0]}</b>{r.msg && <div style={{ color: r.status === "ok" ? "#b45309" : "#6b7a94" }}>{r.msg}</div>}</td>
                </tr>))}</tbody>
            </table></div>
            <div className="row" style={{ gap: 10 }}>
              <button className="btn btn-pri" disabled={busy || !chk.ok} onClick={commit}><Icon name="check" size={15} />นำเข้า {chk.ok} ใบ</button>
              <button className="btn btn-ghost" disabled={busy} onClick={() => { setChk(null); setRows(null); setFname(""); }}>ยกเลิก</button>
            </div>
          </>
        )}
        {done && (
          <div style={{ border: "1.5px solid #16a34a", borderRadius: 12, padding: 14, background: "#f2fbf5", fontSize: 13.5 }}>
            <b style={{ color: "#16a34a" }}>นำเข้าใบเตือนแล้ว {done.ok} ใบ</b>{done.dup ? " · ข้ามซ้ำ " + done.dup : ""}{done.error ? " · ข้ามแถวผิด " + done.error : ""}
            <div style={{ marginTop: 6 }}>ขั้นต่อไป: กด <b>ดึงจากตอกบัตร + ใบเตือน</b> เพื่อคิดคะแนนหักในใบประเมิน
              <button className="btn btn-pri btn-sm" style={{ marginLeft: 10 }} onClick={() => { setDone(null); onDone(); }}><Icon name="refresh" size={14} />ดึงเลย</button></div>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ---------- HR: คะแนนหักการลา/มาสาย/ขาดงาน และใบเตือน ---------- */
function AnnualDeductions({ rows, cycle, reload }) {
  const [data, setData] = useAnnS(null);
  const [busy, setBusy] = useAnnS(false);
  const [add, setAdd] = useAnnS({ employee_id: "", kind: "sick_no_cert", qty: 1, note: "" });
  const [q, setQ] = useAnnS("");
  const k = (cycle.config && cycle.config.deduct) || {};
  const load = async () => {
    const { data: d, error } = await window.sb.from("perf_deductions").select("*").eq("cycle_id", cycle.id).order("created_at");
    if (error) { toast(error.message, "x"); return; } setData(d || []);
  };
  useAnnE(() => { load(); }, []);
  const sync = async () => {
    if (!window.confirm("ดึงคะแนนหักจากตอกบัตรและใบเตือนใหม่ทั้งหมด?\n(รายการที่ HR กรอกเองไม่ถูกลบ)")) return;
    setBusy(true);
    try { const d = await annRpc("perf_sync_deductions", { p_cycle: cycle.id }); toast("ตอกบัตร " + d.timecard + " รายการ · ใบเตือน " + d.warning + " รายการ", "check"); await load(); await reload(); }
    catch (e) { toast(e.message, "x"); } finally { setBusy(false); }
  };
  const addRow = async () => {
    if (!add.employee_id) { toast("เลือกพนักงานก่อน", "x"); return; }
    const pts = add.kind === "adjust" ? Number(add.qty) : Number(add.qty) * Number(k[add.kind] || 0);
    const { error } = await window.sb.from("perf_deductions").insert({ cycle_id: cycle.id, employee_id: add.employee_id, kind: add.kind, qty: Number(add.qty), points: pts, source: "manual", note: add.note || null, created_by: (window.CURRENT_USER || {}).email });
    if (error) { toast(error.message, "x"); return; }
    toast("เพิ่มแล้ว", "check"); setAdd({ ...add, note: "" }); await load(); reload();
  };
  const del = async (d) => {
    if (!window.confirm("ลบรายการนี้?")) return;
    const { error } = await window.sb.from("perf_deductions").delete().eq("id", d.id);
    if (error) { toast("ลบไม่สำเร็จ: " + error.message, "x"); return; }
    await load(); reload();
  };
  const waive = async (d) => {
    const { error } = await window.sb.from("perf_deductions").update({ waived: !d.waived }).eq("id", d.id);
    if (error) { toast("บันทึกไม่สำเร็จ: " + error.message, "x"); return; }
    await load(); reload();
  };
  if (!data) return <Card pad><div className="muted">กำลังโหลด…</div></Card>;
  const byEmp = {}; data.forEach((d) => { (byEmp[d.employee_id] = byEmp[d.employee_id] || []).push(d); });
  const people = rows.filter((r) => byEmp[r.employee_id]).filter((r) => !q || (r.name + r.employee_id).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Card pad>
        <div className="row wrap" style={{ gap: 12, justifyContent: "space-between" }}>
          <div style={{ fontSize: 13.5 }}>การมาทำงานเริ่มที่ 10 คะแนนแล้วหักตามเกณฑ์ปี 2568 (หักเกิน 10 ได้) · <b>ลากิจที่เกินสิทธิ์ 7 วัน ให้บันทึกเป็น "ลาไม่รับค่าจ้าง / ลากิจเกินสิทธิ์" (HR กรอกเอง นับเป็นครั้ง ลาไม่เต็มวันก็นับ 1 ครั้ง)</b> — ระบบไม่คิดจากตอกบัตรแล้ว กันหักซ้ำ · ใบเตือนหักจากคะแนนรวม · <b>ขาดงานที่ออกใบเตือนเรื่องขาดงานแล้ว</b> ระบบหักครั้งเดียวโดยใช้ค่าที่มากกว่าให้อัตโนมัติ (ใบเตือนต้องเขียนเหตุผลว่า "ขาดงาน")</div>
          <button className="btn btn-pri btn-sm" disabled={busy} onClick={sync}><Icon name="refresh" size={14} />ดึงจากตอกบัตร + ใบเตือน</button>
        </div>
      </Card>
      <AnnWarnImport onDone={sync} />
      <Card>
        <CardHead title="เพิ่มรายการเอง" sub="สำหรับข้อมูลที่ตอกบัตรไม่มี เช่น ลาป่วยไม่มีใบรับรองแพทย์ ลาโดยไม่ได้รับอนุมัติ" />
        <div className="row wrap" style={{ gap: 10, padding: "0 20px 18px", alignItems: "flex-end" }}>
          <div className="field" style={{ minWidth: 220 }}><label>พนักงาน</label><select className="select" value={add.employee_id} onChange={(e) => setAdd({ ...add, employee_id: e.target.value })}>
            <option value="">— เลือก —</option>{rows.slice().sort((a, b) => a.name.localeCompare(b.name, "th")).map((r) => <option key={r.employee_id} value={r.employee_id}>{r.name} ({r.employee_id})</option>)}</select></div>
          <div className="field" style={{ minWidth: 260 }}><label>ประเภท</label><select className="select" value={add.kind} onChange={(e) => setAdd({ ...add, kind: e.target.value })}>
            {ANN_DEDUCT.filter(([v]) => v !== "personal_over" && v !== "no_scan").map(([v, l]) => <option key={v} value={v}>{l}{k[v] != null ? " · หัก " + k[v] : ""}</option>)}</select></div>
          <div className="field" style={{ width: 110 }}><label>{add.kind === "adjust" ? "คะแนน (+/−)" : "จำนวน"}</label><input className="input" type="number" value={add.qty} onChange={(e) => setAdd({ ...add, qty: e.target.value })} /></div>
          <div className="field" style={{ flex: 1, minWidth: 200 }}><label>หมายเหตุ</label><input className="input" value={add.note} onChange={(e) => setAdd({ ...add, note: e.target.value })} /></div>
          <button className="btn btn-soft" onClick={addRow}><Icon name="plus" size={15} />เพิ่ม</button>
        </div>
      </Card>
      <Card>
        <CardHead title={"มีคะแนนหัก " + people.length + " คน"} right={<input className="input" style={{ width: 220 }} placeholder="ค้นหา" value={q} onChange={(e) => setQ(e.target.value)} />} />
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>พนักงาน</th><th>รายการ</th><th>หัก</th><th>ที่มา</th><th></th></tr></thead>
          <tbody>{people.map((r) => byEmp[r.employee_id].map((d, i) => (
            <tr key={d.id} style={{ opacity: d.waived ? 0.45 : 1 }}>
              <td>{i === 0 && <><b>{r.name}</b><div className="muted" style={{ fontSize: 12 }}>{r.employee_id} · มาทำงาน {annFmt(r.attendance_points)} · ใบเตือน −{annFmt(r.warning_points)}</div></>}</td>
              <td style={{ fontSize: 13 }}>{annDeductLabel(d.kind)}<div className="muted" style={{ fontSize: 12 }}>{d.note}</div></td>
              <td className="num">{annFmt(d.points)}</td>
              <td style={{ fontSize: 12.5 }}>{d.source === "manual" ? "HR กรอก" : d.source === "warning" ? "ใบเตือน" : "ตอกบัตร"}</td>
              <td><div className="row" style={{ gap: 6 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => waive(d)}>{d.waived ? "นับคืน" : "ไม่นับ"}</button>
                {d.source === "manual" && <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => del(d)}>ลบ</button>}
              </div></td>
            </tr>
          )))}</tbody>
        </table></div>
        <div className="muted" style={{ fontSize: 12, padding: "10px 20px 16px" }}>"ไม่นับ" ของรายการจากตอกบัตรจะหายเมื่อกดดึงข้อมูลใหม่ — ถ้าต้องการถาวรให้ใช้รายการ "ปรับคะแนน"</div>
      </Card>
    </>
  );
}

/* แถวแก้หัวข้อ 1 ข้อ — ต้องอยู่นอก AnnualItems ไม่งั้นทุกครั้งที่หน้าวาดใหม่ ข้อความที่พิมพ์ค้างไว้จะหาย */
function AnnItemRow({ it, onSave, onDel, showW }) {
  const [t, setT] = useAnnS(it.title); const [s, setS] = useAnnS(it.standard || ""); const [w, setW] = useAnnS(it.weight);
  const ch = t !== it.title || s !== (it.standard || "") || (showW && Number(w) !== Number(it.weight));
  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <input className="input" value={t} onChange={(e) => setT(e.target.value)} />
      <input className="input" placeholder="มาตรฐานระดับ 3 — ทำได้ตามที่คาดหวังคืออะไร (เห็นได้จริง)" value={s} onChange={(e) => setS(e.target.value)} style={{ fontSize: 13 }} />
      <div className="row" style={{ gap: 8 }}>
        {showW && <><span className="muted" style={{ fontSize: 12.5 }}>น้ำหนัก</span><input className="input" type="number" min="0.1" step="0.5" style={{ width: 90 }} value={w} onChange={(e) => setW(e.target.value)} /></>}
        <div className="spacer" style={{ flex: 1 }} />
        {onDel && <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={onDel}>ลบ</button>}
        <button className="btn btn-soft btn-sm" disabled={!ch} onClick={() => onSave(showW ? { title: t, standard: s || null, weight: Number(w) || 1 } : { title: t, standard: s || null })}>บันทึก</button>
      </div>
    </div>
  );
}

/* ---------- HR: หัวข้อประเมินตาม JD และหัวข้อกลาง ---------- */
function AnnualItems({ rows }) {
  const [jd, setJd] = useAnnS("");
  const [items, setItems] = useAnnS(null);
  const [common, setCommon] = useAnnS([]);
  const [counts, setCounts] = useAnnS({});
  const jds = (window.JD_LIBRARY || []).slice().sort((a, b) => String(a.id).localeCompare(String(b.id), "en", { numeric: true }));
  const used = {}; rows.forEach((r) => { if (r.jd_id && r.eligible) used[r.jd_id] = (used[r.jd_id] || 0) + 1; });
  const loadCounts = async () => {
    const { data } = await window.sb.from("perf_jd_items").select("jd_id, section");
    const c = {}; (data || []).forEach((x) => { const o = c[x.jd_id] = c[x.jd_id] || { A: 0, B: 0 }; o[x.section]++; }); setCounts(c);
    const { data: cm } = await window.sb.from("perf_common_items").select("*").order("kind").order("seq"); setCommon(cm || []);
  };
  const load = async (id) => {
    if (!id) { setItems(null); return; }
    const { data, error } = await window.sb.from("perf_jd_items").select("*").eq("jd_id", id).order("section").order("seq");
    if (error) { toast(error.message, "x"); return; } setItems(data || []);
  };
  useAnnE(() => { loadCounts(); }, []);
  useAnnE(() => { load(jd); }, [jd]);
  const save = async (it, patch) => {
    const { error } = await window.sb.from("perf_jd_items").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", it.id);
    if (error) toast(error.message, "x"); else { toast("บันทึกแล้ว", "check"); load(jd); }
  };
  const addItem = async (section) => {
    const seq = Math.max(0, ...items.filter((x) => x.section === section).map((x) => x.seq)) + 1;
    const { error } = await window.sb.from("perf_jd_items").insert({ jd_id: jd, section, seq, title: "หัวข้อใหม่", weight: 1 });
    if (error) toast(error.message, "x"); else { load(jd); loadCounts(); }
  };
  const delItem = async (it) => {
    if (!window.confirm("ลบหัวข้อ \"" + it.title + "\"?\nคะแนนที่ให้ไปแล้วในข้อนี้จะไม่ถูกนับ")) return;
    const { error } = await window.sb.from("perf_jd_items").delete().eq("id", it.id);
    if (error) { toast(error.message, "x"); return; }
    load(jd); loadCounts();
  };
  const saveCommon = async (c, patch) => { const { error } = await window.sb.from("perf_common_items").update(patch).eq("id", c.id); if (error) toast(error.message, "x"); else { toast("บันทึกแล้ว", "check"); loadCounts(); } };
  const ItemRow = AnnItemRow;
  return (
    <>
      <Card pad>
        <div style={{ fontSize: 13.5 }}>แนะนำ: ส่วน A ให้เหลือ <b>3–6 ข้อ</b> ต่อ JD และเขียน "มาตรฐานระดับ 3" ทุกข้อ · ส่วน B การบริหารจัดการงานและบุคลากร 2–4 ข้อ (สิ่งที่ทำได้จริงในงาน ไม่ใช่คุณสมบัติตอนรับสมัคร) · แก้ก่อนเปิดรับประเมิน</div>
        <div className="row wrap" style={{ gap: 10, marginTop: 12 }}>
          <select className="select" style={{ maxWidth: 420 }} value={jd} onChange={(e) => setJd(e.target.value)}>
            <option value="">— เลือก JD (เรียงตามรหัส) —</option>
            {jds.map((j) => { const c = counts[j.id] || { A: 0, B: 0 }; return <option key={j.id} value={j.id}>{j.id} · {j.title} · ใช้ {used[j.id] || 0} คน · A {c.A} ข้อ{c.A > 6 ? " (เกิน 6)" : ""}</option>; })}
          </select>
        </div>
      </Card>
      {items && ["A", "B"].map((sec) => (
        <Card key={sec}>
          <CardHead title={sec === "A" ? ANN_SECTION.A : ANN_SECTION.B_skill + " (ใช้กับพนักงานและเจ้าหน้าที่)"} sub={items.filter((x) => x.section === sec).length + " ข้อ"}
            right={<button className="btn btn-soft btn-sm" onClick={() => addItem(sec)}><Icon name="plus" size={14} />เพิ่มหัวข้อ</button>} />
          <div style={{ padding: "0 20px 16px", display: "grid", gap: 10 }}>
            {items.filter((x) => x.section === sec).map((it) => <ItemRow key={it.id + it.updated_at} it={it} showW onSave={(p) => save(it, p)} onDel={() => delItem(it)} />)}
          </div>
        </Card>
      ))}
      <Card>
        <CardHead title="หัวข้อกลางทั้งบริษัท" sub="C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น (ทุกคน) · B การบริหารจัดการงานและบุคลากร (หัวหน้างานและผู้จัดการ)" />
        <div style={{ padding: "0 20px 16px", display: "grid", gap: 10 }}>
          {common.map((c) => <div key={c.id}><div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>{c.kind === "core" ? "C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น" : "B การบริหารจัดการงานและบุคลากร"} ข้อ {c.seq}</div><ItemRow it={c} onSave={(p) => saveCommon(c, p)} /></div>)}
        </div>
      </Card>
    </>
  );
}

/* ---------- ตรวจข้อมูล & หัวข้อประเมินของหน่วยงาน (19/11/2569) ----------
   บัญชีหน่วยงานตรวจรายชื่อ/JD/ผู้ประเมินของหน่วยงานตน แก้หัวข้อ JD (ส่วน A/B) ที่คนในหน่วยงานใช้ได้ถึง config.dept_item_edit_until
   แล้วกด "ยืนยันถูกต้อง" หรือ "แจ้ง HR แก้" (perf_dept_review_submit → แจ้งเตือน HR) · ฐานข้อมูลคุมสิทธิ์จริง (perf_dept_jd_editable) */
function AnnDeptCheck({ rows, cycle }) {
  const hr = annIsHR();
  const until = (cycle.config || {}).dept_item_edit_until || null;
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const open = hr || (until && today <= until);
  // คนที่บัญชีเห็นผ่านขอบเขตส่วนงาน (unit_scope) แต่สังกัดหน่วยงานนอก dept_scope ของบัญชี (เช่น ส่วนงานแกนสังกัดคลัง → production@)
  // ให้อยู่ใต้หน่วยงานหลักของบัญชี — ยืนยันข้อมูลได้ (perf_dept_review_submit เช็ก in_my_scope ของหน่วยงานหลัก) และไม่ทับผลตรวจของคลัง
  const cu = window.CURRENT_USER || {};
  const ownDepts = hr ? null : (Array.isArray(cu.dept_scope) && cu.dept_scope.length ? cu.dept_scope : (cu.dept ? [cu.dept] : []));
  const home = (r) => ownDepts && ownDepts.length && !ownDepts.includes(r.dept) ? ownDepts[0] : r.dept;
  const dname = (d, r) => d === r.dept ? (r.dept_name || r.dept) : (window.deptName ? window.deptName(d) : d);
  // บัญชีหน่วยงาน: ใช้ perf_deptcheck_list (20/11/2569) ซึ่งรวมหัวหน้า/ผู้จัดการในขอบเขตด้วย — perf_list ซ่อนใบเหล่านี้เพราะ HR กรอก
  // (ข้อมูลสำหรับตรวจเท่านั้น ไม่มีคะแนน) · HR หรือโหมดดูแทน (rpc ถูกกัน) ใช้ rows เดิม
  const [dcRows, setDcRows] = useAnnS(null);
  useAnnE(() => { if (hr) return; window.sb.rpc("perf_deptcheck_list", { p_cycle: cycle.id }).then(({ data, error }) => { if (!error && data) setDcRows(data); }); }, [cycle.id]);
  const src = !hr && dcRows ? dcRows : rows;
  const el = src.filter((r) => r.eligible).map((r) => { const d = home(r); return d === r.dept ? r : { ...r, dept: d, dept_name: dname(d, r) }; });
  const depts = [...new Map(el.map((r) => [r.dept, r.dept_name || r.dept])).entries()];
  const [dept, setDept] = useAnnS(depts.length === 1 ? depts[0][0] : (depts[0] || [""])[0]);
  useAnnE(() => { if (depts.length && !depts.some((d) => d[0] === dept)) setDept(depts[0][0]); }, [depts.map((d) => d[0]).join()]);
  const [jd, setJd] = useAnnS("");
  const [items, setItems] = useAnnS(null);
  const [common, setCommon] = useAnnS([]);
  const [logs, setLogs] = useAnnS([]);
  const [reviews, setReviews] = useAnnS([]);
  const [st, setSt] = useAnnS("ok");
  const [note, setNote] = useAnnS("");
  const [busy, setBusy] = useAnnS(false);
  const [own, setOwn] = useAnnS({});      // assignment_id → ใช้หัวข้อเฉพาะคน
  const people = el.filter((r) => r.dept === dept);
  // ตัวเลือกหัวข้อ: JD (คีย์ = รหัส JD) และคนที่แยกหัวข้อเฉพาะตัว (คีย์ = "p:" + assignment_id)
  const jds = [...new Map(people.filter((r) => r.jd_id && !own[r.assignment_id]).map((r) => [r.jd_id, r.jd_title || r.jd_id])).entries()];
  const persons = people.filter((r) => own[r.assignment_id]);
  const useBy = (id) => people.filter((r) => r.jd_id === id && !own[r.assignment_id]);
  const isP = String(jd).startsWith("p:");
  const pRow = isP ? people.find((r) => "p:" + r.assignment_id === jd) : null;
  const tbl = isP ? "perf_person_items" : "perf_jd_items";
  const byAsg = {}; src.forEach((r) => { byAsg[r.assignment_id] = r; });
  const myRev = reviews.find((x) => x.dept === dept);

  const loadRev = async () => {
    const { data } = await window.sb.from("perf_dept_reviews").select("*").eq("cycle_id", cycle.id);
    setReviews(data || []);
  };
  const loadOwn = async () => {
    const { data } = await window.sb.from("perf_assignments").select("id, own_items").eq("cycle_id", cycle.id).eq("own_items", true);
    const o = {}; (data || []).forEach((x) => { o[x.id] = true; }); setOwn(o); return o;
  };
  const loadLogs = async () => {
    const ids = [...new Set(people.map((r) => r.jd_id).filter(Boolean))];
    if (!ids.length) { setLogs([]); return; }
    const { data } = await window.sb.from("perf_jd_item_log").select("*").in("jd_id", ids).order("at", { ascending: false }).limit(200);
    setLogs(data || []);
  };
  const loadItems = async (id) => {
    if (!id) { setItems(null); return; }
    const p = String(id).startsWith("p:");
    const { data, error } = await window.sb.from(p ? "perf_person_items" : "perf_jd_items").select("*").eq(p ? "assignment_id" : "jd_id", p ? id.slice(2) : id).order("section").order("seq");
    if (error) { toast(error.message, "x"); return; } setItems(data || []);
  };
  useAnnE(() => { loadOwn(); loadRev(); window.sb.from("perf_common_items").select("*").order("kind").order("seq").then(({ data }) => setCommon(data || [])); }, []);
  useAnnE(() => { setJd(jds.length ? jds[0][0] : ""); loadLogs(); const r = reviews.find((x) => x.dept === dept); setSt(r ? r.status : "ok"); setNote(r && r.note || ""); }, [dept, reviews.length, dcRows]);
  useAnnE(() => { loadItems(jd); }, [jd]);

  const after = () => { loadItems(jd); loadLogs(); };
  const save = async (it, patch) => {
    const { data, error } = await window.sb.from(tbl).update({ ...patch, updated_at: new Date().toISOString() }).eq("id", it.id).select("id");
    if (error) toast(error.message, "x"); else if (!data || !data.length) toast("บันทึกไม่ได้ — หมดเวลาแก้ไข ใบส่งแล้ว หรือไม่มีสิทธิ์", "x"); else { toast("บันทึกแล้ว", "check"); after(); }
  };
  const addItem = async (section) => {
    const seq = Math.max(0, ...items.filter((x) => x.section === section).map((x) => x.seq)) + 1;
    const { error } = await window.sb.from(tbl).insert({ ...(isP ? { assignment_id: jd.slice(2) } : { jd_id: jd }), section, seq, title: "หัวข้อใหม่ (แก้ข้อความแล้วกดบันทึก)", weight: 1 });
    if (error) toast(/row-level security/.test(error.message) ? "เพิ่มไม่ได้ — หมดเวลาแก้ไขหรือไม่มีสิทธิ์ใน JD นี้" : "เพิ่มไม่ได้: " + error.message, "x"); else after();
  };
  const delItem = async (it) => {
    if (!window.confirm("ลบหัวข้อ \"" + it.title + "\"?")) return;
    const { data, error } = await window.sb.from(tbl).delete().eq("id", it.id).select("id");
    if (error) toast(error.message, "x"); else if (!data || !data.length) toast("ลบไม่ได้ — หมดเวลาแก้ไขหรือไม่มีสิทธิ์", "x"); else after();
  };
  // แยกหัวข้อเฉพาะคน (คัดลอกจาก JD) / กลับไปใช้ตาม JD
  const split = async (r) => {
    if (!window.confirm("แยกหัวข้อประเมินเฉพาะ " + r.name + "?\nระบบคัดลอกหัวข้อจาก JD " + r.jd_id + " มาให้แก้ได้อิสระ — คนอื่นที่ใช้ JD เดียวกันไม่เปลี่ยน")) return;
    try { await annRpc("perf_person_items_split", { p_assignment: r.assignment_id }); await loadOwn(); setJd("p:" + r.assignment_id); toast("แยกหัวข้อแล้ว — แก้ได้ด้านล่าง", "check"); loadLogs(); }
    catch (e) { toast(e.message, "x"); }
  };
  const revert = async (r) => {
    if (!window.confirm("กลับไปใช้หัวข้อตาม JD " + r.jd_id + " สำหรับ " + r.name + "?\nหัวข้อเฉพาะคนที่แก้ไว้จะถูกลบ")) return;
    try { await annRpc("perf_person_items_revert", { p_assignment: r.assignment_id }); await loadOwn(); setJd(r.jd_id || ""); toast("กลับไปใช้หัวข้อตาม JD แล้ว", "check"); loadLogs(); }
    catch (e) { toast(e.message, "x"); }
  };
  const submit = async () => {
    if (st === "issue" && !note.trim()) { toast("กรุณาเขียนสิ่งที่ต้องให้ HR แก้", "x"); return; }
    setBusy(true);
    try { await annRpc("perf_dept_review_submit", { p_cycle: cycle.id, p_dept: dept, p_status: st, p_note: note }); toast("ส่งถึง HR แล้ว", "check"); await loadRev(); }
    catch (e) { toast(e.message, "x"); }
    setBusy(false);
  };
  const hrDone = async (r, v) => {
    const { error } = await window.sb.from("perf_dept_reviews").update({ hr_done: v }).eq("cycle_id", r.cycle_id).eq("dept", r.dept);
    if (error) toast(error.message, "x"); else loadRev();
  };
  const fillTxt = { evaluator: "ผู้ประเมินกรอกเอง", evaluator_wait: "ผู้ประเมินกรอกเอง (รอลงทะเบียน)", dept: "บัญชีหน่วยงานกรอก", hr: "HR กรอก" };
  const actTxt = { insert: "เพิ่มหัวข้อ", update: "แก้หัวข้อ", delete: "ลบหัวข้อ", person_insert: "เพิ่มหัวข้อเฉพาะคน", person_update: "แก้หัวข้อเฉพาะคน", person_delete: "ลบหัวข้อเฉพาะคน" };
  const secTxt = { A: "A รายละเอียดงาน (JD)", B: "B การบริหารจัดการงานและบุคลากร" };

  return (
    <>
      <Card pad>
        <div style={{ fontSize: 14, lineHeight: 1.7 }}>
          <b>ขั้นตอน:</b> ① ตรวจรายชื่อ ตำแหน่ง JD และผู้ประเมินของหน่วยงานด้านล่าง ② ตรวจ/แก้หัวข้อประเมินตาม JD (ส่วน A รายละเอียดงาน (JD) และ B การบริหารจัดการงานและบุคลากร) ③ กด <b>ยืนยันข้อมูลถูกต้อง</b> หรือ <b>แจ้ง HR แก้</b> (เช่น ชื่อตก ตำแหน่งผิด ผู้ประเมินผิด)
          <div style={{ marginTop: 6, color: open ? "#15803d" : "#be123c" }}>
            <Icon name="clock" size={14} /> {until ? (open ? "แก้หัวข้อได้ถึง " + annDate(until) : "หมดเวลาแก้หัวข้อแล้ว (" + annDate(until) + ") — ถ้าต้องแก้เพิ่ม แจ้ง HR") : (hr ? "HR แก้ได้ตลอด · ยังไม่ได้เปิดให้หน่วยงานแก้" : "ยังไม่เปิดให้หน่วยงานแก้หัวข้อ")}
            {hr && " · (HR เปลี่ยนวันได้ที่ perf_cycles.config.dept_item_edit_until)"}
          </div>
          <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>หัวข้อ C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น และ B การบริหารจัดการงานและบุคลากร ใช้ทั้งบริษัท หน่วยงานแก้ไม่ได้ · การแก้ทุกครั้งบันทึกชื่อผู้แก้และเวลา HR ตรวจย้อนหลังได้</div>
        </div>
        {depts.length > 1 && <div className="row wrap" style={{ gap: 10, marginTop: 12, alignItems: "center" }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>หน่วยงาน</span>
          <select className="select" style={{ maxWidth: 320 }} value={dept} onChange={(e) => setDept(e.target.value)}>
            {depts.map(([id, n]) => { const r = reviews.find((x) => x.dept === id); return <option key={id} value={id}>{n}{r ? (r.status === "ok" ? " · ✓ ยืนยันแล้ว" : " · ! แจ้งแก้") : ""}</option>; })}
          </select>
        </div>}
      </Card>

      {hr && <Card>
        <CardHead title="สถานะการตรวจของแต่ละหน่วยงาน" sub={reviews.filter((r) => r.status === "ok").length + " ยืนยันแล้ว · " + reviews.filter((r) => r.status === "issue" && !r.hr_done).length + " รอ HR แก้ · " + (depts.length - reviews.length) + " ยังไม่ตอบ"} />
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>หน่วยงาน</th><th>ผล</th><th>สิ่งที่แจ้ง</th><th>โดย</th><th>เวลา</th><th>HR แก้แล้ว</th></tr></thead>
          <tbody>{depts.map(([id, n]) => { const r = reviews.find((x) => x.dept === id); return (
            <tr key={id}><td><a href="#" onClick={(e) => { e.preventDefault(); setDept(id); }}><b>{n}</b></a></td>
              <td>{!r ? <Badge cls="b-gray">ยังไม่ตอบ</Badge> : r.status === "ok" ? <Badge cls="b-green" dot>ยืนยันถูกต้อง</Badge> : <Badge cls="b-red" dot>แจ้งแก้</Badge>}</td>
              <td style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{r && r.note || ""}</td><td style={{ fontSize: 12.5 }}>{r ? r.by_email : ""}</td><td style={{ fontSize: 12.5 }}>{r ? annDateTime(r.at) : ""}</td>
              <td>{r && r.status === "issue" ? <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={!!r.hr_done} onChange={(e) => hrDone(r, e.target.checked)} />แก้แล้ว</label> : ""}</td></tr>); })}</tbody>
        </table></div>
      </Card>}

      <Card>
        <CardHead title={"① รายชื่อที่ต้องประเมิน · " + ((depts.find((d) => d[0] === dept) || [])[1] || "")} sub={people.length + " คน · ตรวจว่าครบ ตำแหน่ง/JD/ผู้ประเมินถูกต้อง"} />
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>รหัส</th><th>ชื่อ-สกุล</th><th>ตำแหน่ง</th><th>ระดับ</th><th>JD</th><th>สาย</th><th>ผู้ประเมินคนที่ 1 (ให้คะแนน)</th><th>ผู้ประเมินคนที่ 2 (ตรวจ/อนุมัติ)</th><th>ผู้กรอกใบ</th><th>หัวข้อประเมิน</th></tr></thead>
          <tbody>{people.map((r) => (
            <tr key={r.assignment_id}><td className="mono">{r.employee_id}</td><td><b>{r.name}</b></td><td style={{ fontSize: 13 }}>{r.position}</td><td style={{ fontSize: 13 }}>{ANN_LEVEL[r.level] || r.level}</td>
              <td style={{ fontSize: 13 }}>{r.jd_id ? <a href="#" onClick={(e) => { e.preventDefault(); setJd(r.jd_id); }}>{r.jd_id}</a> : <span style={{ color: "#be123c" }}>ยังไม่มี JD</span>}</td>
              <td style={{ fontSize: 13 }}>{r.line_name || "—"}</td><td style={{ fontSize: 13 }}>{r.evaluator_name || "—"}</td><td style={{ fontSize: 13 }}>{r.reviewer_name || "—"}</td>
              <td style={{ fontSize: 12.5 }}>{fillTxt[r.fill_by] || r.fill_by || ""}</td>
              <td style={{ whiteSpace: "nowrap" }}>{own[r.assignment_id]
                ? <><a href="#" onClick={(e) => { e.preventDefault(); setJd("p:" + r.assignment_id); }}><Badge cls="b-blue">เฉพาะคน</Badge></a>{open && <button className="btn btn-ghost btn-sm" onClick={() => revert(r)}>กลับไปใช้ตาม JD</button>}</>
                : <><span className="muted" style={{ fontSize: 12.5 }}>ตาม JD</span>{open && r.jd_id && annTodoStatus(r.status) && <button className="btn btn-ghost btn-sm" onClick={() => split(r)}>แยกเฉพาะคนนี้</button>}</>}</td></tr>))}
            {!people.length && <tr><td colSpan={10} className="muted" style={{ textAlign: "center", padding: 20 }}>ไม่มีรายชื่อ</td></tr>}</tbody>
        </table></div>
      </Card>

      <Card pad>
        <div className="row wrap" style={{ gap: 10, alignItems: "center" }}>
          <b style={{ fontSize: 15 }}>② หัวข้อประเมินตาม JD</b>
          <select className="select" style={{ maxWidth: 440 }} value={jd} onChange={(e) => setJd(e.target.value)}>
            {jds.length > 0 && <optgroup label="ตาม JD (ใช้กับทุกคนในตำแหน่งนี้)">{jds.map(([id, t]) => <option key={id} value={id}>{id} · {t} · ใช้ {useBy(id).length} คน</option>)}</optgroup>}
            {persons.length > 0 && <optgroup label="หัวข้อเฉพาะบุคคล">{persons.map((r) => <option key={r.assignment_id} value={"p:" + r.assignment_id}>เฉพาะ {r.name} ({r.jd_id})</option>)}</optgroup>}
          </select>
        </div>
        {jd && !isP && <div className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>ใช้กับ: {useBy(jd).map((r) => r.name).join(", ")}{people.some((r) => r.jd_id === jd && own[r.assignment_id]) ? " · (" + people.filter((r) => r.jd_id === jd && own[r.assignment_id]).map((r) => r.name).join(", ") + " ใช้หัวข้อเฉพาะคน)" : ""}</div>}
        {isP && pRow && <div style={{ fontSize: 13, marginTop: 6, color: "#1d4ed8" }}>หัวข้อเฉพาะของ <b>{pRow.name}</b> (คัดลอกจาก JD {pRow.jd_id}) — แก้ตรงนี้ไม่กระทบคนอื่น{open && <> · <a href="#" onClick={(e) => { e.preventDefault(); revert(pRow); }}>กลับไปใช้ตาม JD</a></>}</div>}
        {jds.length + persons.length > 0 && <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>ถ้าตำแหน่งเดียวกันแต่ทำงานต่างกัน กด "แยกเฉพาะคนนี้" ในตารางรายชื่อด้านบน</div>}
        <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>แนะนำ: ส่วน A 3–6 ข้อ เขียน "มาตรฐานระดับ 3" (ทำได้ตามที่คาดหวังคืออะไร เห็นได้จริง) ทุกข้อ · ส่วน B 2–4 ข้อ · น้ำหนักมาก = ข้อนั้นสำคัญกว่า</div>
      </Card>
      {items && ["A", "B"].map((sec) => {
        const its = items.filter((x) => x.section === sec);
        const bUsed = sec === "A" || (isP ? !!(pRow && (pRow.level === "ops" || pRow.level === "office")) : useBy(jd).some((r) => r.level === "ops" || r.level === "office"));
        return (
          <Card key={sec}>
            <CardHead title={sec === "A" ? ANN_SECTION.A : ANN_SECTION.B_skill} sub={its.length + " ข้อ" + (bUsed ? "" : " · คนที่ใช้ JD นี้เป็นหัวหน้า/ผู้จัดการ ส่วน B ใช้หัวข้อกลางของบริษัทแทน (ข้อด้านล่างไม่ถูกใช้)")}
              right={open ? <button className="btn btn-soft btn-sm" onClick={() => addItem(sec)}><Icon name="plus" size={14} />เพิ่มหัวข้อ</button> : null} />
            <div style={{ padding: "0 20px 16px", display: "grid", gap: 10 }}>
              {its.map((it, i) => open
                ? <div key={it.id + it.updated_at}><div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>ข้อ {i + 1}</div><AnnItemRow it={it} showW onSave={(p) => save(it, p)} onDel={() => delItem(it)} /></div>
                : <div key={it.id} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 12 }}><b>{i + 1}. {it.title}</b> <span className="muted" style={{ fontSize: 12 }}>· น้ำหนัก {annFmt(it.weight)}</span><div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{it.standard || "—"}</div></div>)}
              {!its.length && <div className="muted">ยังไม่มีหัวข้อ</div>}
            </div>
          </Card>);
      })}
      <Card>
        <CardHead title="หัวข้อกลางทั้งบริษัท (ดูอย่างเดียว)" sub="C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น ใช้กับทุกคน · B การบริหารจัดการงานและบุคลากร ใช้กับหัวหน้างานและผู้จัดการ" />
        <div style={{ padding: "0 20px 16px", display: "grid", gap: 6 }}>
          {common.map((c) => <div key={c.id} style={{ fontSize: 13 }}><span className="muted">{c.kind === "core" ? "C" : "B การบริหารจัดการงานและบุคลากร"} {c.seq}.</span> <b>{c.title}</b>{c.standard ? <span className="muted"> — {c.standard}</span> : null}</div>)}
        </div>
      </Card>

      <Card>
        <CardHead title="③ ผลการตรวจของหน่วยงาน" sub={myRev ? "ส่งล่าสุด " + annDateTime(myRev.at) + " โดย " + myRev.by_email + (myRev.status === "issue" ? (myRev.hr_done ? " · HR แก้แล้ว" : " · รอ HR แก้") : "") : "ยังไม่ได้ส่ง"} />
        <div style={{ padding: "0 20px 18px", display: "grid", gap: 10 }}>
          <div className="row wrap" style={{ gap: 16, fontSize: 14 }}>
            <label className="row" style={{ gap: 6 }}><input type="radio" checked={st === "ok"} onChange={() => setSt("ok")} />ข้อมูลถูกต้องครบถ้วน</label>
            <label className="row" style={{ gap: 6 }}><input type="radio" checked={st === "issue"} onChange={() => setSt("issue")} />มีสิ่งที่ต้องให้ HR แก้</label>
          </div>
          <textarea className="input" rows={3} placeholder={st === "issue" ? "เช่น 180xxx ตำแหน่งผิด ควรเป็น… / ผู้ประเมินของ … ควรเป็น … / ขาดชื่อ …" : "หมายเหตุ (ถ้ามี)"} value={note} onChange={(e) => setNote(e.target.value)} />
          <div><button className="btn btn-pri" disabled={busy || !dept} onClick={submit}>{st === "ok" ? "ยืนยันข้อมูลถูกต้อง" : "ส่งให้ HR แก้"}</button></div>
        </div>
      </Card>

      <Card>
        <CardHead title="ประวัติการแก้หัวข้อของหน่วยงานนี้" sub={logs.length + " รายการ (แก้ย้อนหลังไม่ได้)"} />
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>เวลา</th><th>JD</th><th>การแก้</th><th>เดิม</th><th>ใหม่</th><th>ผู้แก้</th></tr></thead>
          <tbody>{logs.map((l) => { const o = l.old_data || {}, n = l.new_data || {};
            const txt = (x) => x && x.title ? secTxt[x.section] + " · " + x.title + (x.standard ? " — " + x.standard : "") + " (น้ำหนัก " + annFmt(x.weight) + ")" : "";
            return <tr key={l.id}><td style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>{annDateTime(l.at)}</td><td className="mono" style={{ fontSize: 12.5 }}>{l.jd_id}</td><td style={{ fontSize: 13 }}>{actTxt[l.action] || l.action}{l.assignment_id && byAsg[l.assignment_id] ? " · " + byAsg[l.assignment_id].name : ""}</td>
              <td style={{ fontSize: 12.5, color: "#be123c" }}>{txt(l.old_data)}</td><td style={{ fontSize: 12.5, color: "#15803d" }}>{txt(l.new_data)}</td><td style={{ fontSize: 12.5 }}>{l.by_email || "ระบบ"}</td></tr>; })}
            {!logs.length && <tr><td colSpan={6} className="muted" style={{ textAlign: "center", padding: 18 }}>ยังไม่มีการแก้</td></tr>}</tbody>
        </table></div>
      </Card>
    </>
  );
}

/* ---------- HR: รายงาน (แบบเมนู Report ของระบบตัวอย่าง) — ทุกรายงานพิมพ์/บันทึก PDF และส่งออก CSV ได้ ---------- */
const ANN_REPORTS = [
  ["exec", "รายงานผลการประเมิน (เสนอผู้บริหาร)", "เลือกทั้งบริษัท / หน่วยงาน / ส่วน / รายคน · ส่งออก Excel หลายชีตหรือ PDF พร้อมข้อสังเกตและข้อเสนอแนะอัตโนมัติ"],
  ["annual", "รายงานผลประเมินประจำปี", "ผลรายคนทุกปีที่มีในระบบ: คะแนนแต่ละส่วน คะแนนหัก คะแนนรวม เกรด (ปรับ = HR ปรับผล)"],
  ["approval", "รายงานตรวจสอบสถานะการอนุมัติ", "เลขที่ใบ วันที่ส่ง/ทบทวน/อนุมัติ ผู้อนุมัติ ค้างกี่วัน และขั้นถัดไป"],
  ["adjust", "รายงานการปรับเกรด/คะแนน", "ทุกครั้งที่ HR ปรับผล: ค่าที่ระบบคิด → ค่าที่ปรับ เหตุผล ผู้ปรับ เวลา"],
  ["deduct", "รายงานคะแนนหักการมาทำงานและใบเตือน", "สรุปรายคนจากตอกบัตร ใบเตือน และรายการที่ HR กรอก"],
  ["revise", "การแก้คะแนนโดยผู้ประเมินคนที่ 2", "ทุกข้อที่ผู้จัดการแก้จากคะแนนของหัวหน้า: เดิม → ใหม่ เหตุผล ผู้แก้ เวลา"],
  ["gap", "วิเคราะห์ Gap (หัวข้อที่ต้องพัฒนา)", "ระดับเฉลี่ยรายหัวข้อ × หน่วยงาน เทียบระดับที่คาดหวัง (3) — ใช้วางแผนฝึกอบรม/พัฒนา"],
  ["dept", "สรุปผลรายหน่วยงาน", "ความคืบหน้า คะแนนเฉลี่ย การกระจายเกรด และโบนัสรวมของแต่ละหน่วยงาน"],
  ["inform", "ใบแจ้งผลการประเมินรายบุคคล", "พิมพ์ใบแจ้งผลให้พนักงานลงนามรับทราบ ทีละหน่วยงาน (1 คน / 1 หน้า)"],
];
function AnnualReports({ rows, cycle, only }) {
  const [rep, setRep] = useAnnS(only || "exec");
  const [dept, setDept] = useAnnS("all");
  const [extra, setExtra] = useAnnS({});   // ข้อมูลที่โหลดเพิ่มตามรายงาน
  const [showMoney, setShowMoney] = useAnnS(false);
  const [onlyAppr, setOnlyAppr] = useAnnS(true);
  const cfg = cycle.config || {};
  const bands = cfg.bands || [];
  const depts = [...new Set(rows.map((r) => r.dept_name || r.dept))];
  const inDept = (r) => dept === "all" || (r.dept_name || r.dept) === dept;

  useAnnE(() => {
    let off = false;
    (async () => {
      try {
        if (rep === "annual" && !extra.cycles) {
          const { data: cs, error } = await window.sb.from("perf_cycles").select("id, name, year_th").order("id");
          if (error) throw new Error(error.message);
          const all = [];
          for (const c of cs || []) {
            const rs = c.id === cycle.id ? rows : (await annRpc("perf_list", { p_cycle: c.id }) || []);
            rs.forEach((r) => all.push({ ...r, _year: c.year_th || c.id }));
          }
          if (!off) setExtra((x) => ({ ...x, cycles: cs, allRows: all }));
        }
        if (rep === "adjust" && !extra.events) {
          const { data, error } = await window.sb.from("perf_events").select("*").in("action", ["adjust", "unadjust"]).order("at", { ascending: false });
          if (error) throw new Error(error.message);
          if (!off) setExtra((x) => ({ ...x, events: data || [] }));
        }
        if (rep === "revise" && !extra.revs) {
          const g = await annRpc("perf_revisions", { p_cycle: cycle.id }) || [];
          if (!off) setExtra((x) => ({ ...x, revs: g }));
        }
        if (rep === "gap" && !extra.gap) {
          const g = await annRpc("perf_gap", { p_cycle: cycle.id }) || [];
          if (!off) setExtra((x) => ({ ...x, gap: g }));
        }
        if (rep === "deduct" && !extra.deds) {
          const { data, error } = await window.sb.from("perf_deductions").select("*").eq("cycle_id", cycle.id);
          if (error) throw new Error(error.message);
          if (!off) setExtra((x) => ({ ...x, deds: data || [] }));
        }
      } catch (e) { toast("โหลดรายงานไม่สำเร็จ: " + e.message, "x"); }
    })();
    return () => { off = true; };
  }, [rep]);

  const el = rows.filter((r) => r.eligible && inDept(r));
  const byId = {}; rows.forEach((r) => { byId[r.assignment_id] = r; });
  const days = (a, b) => Math.floor(((b ? new Date(b) : new Date()) - new Date(a)) / 864e5);
  const pct = (v) => v == null ? "" : annPct(v).toFixed(1);
  const totalTxt = (r) => r.total == null ? "" : (r.adjusted ? "(ปรับ) " : "") + annFmt(r.total);

  // แต่ละรายงาน = หัวคอลัมน์ + แถว (ข้อความ) · คอลัมน์ที่ขึ้นต้นด้วย # ชิดขวา
  let H = [], R = [], note = "", loading = false;
  if (rep === "annual") {
    if (!extra.allRows) loading = true;
    H = ["รหัส", "ชื่อ-สกุล", "ตำแหน่ง", "หน่วยงาน", "#ปี", "#A รายละเอียดงาน (JD) (%)", "#B (%)", "#C ระเบียบพื้นฐาน/ทำงานร่วมกัน (%)", "#ผลงาน (เต็ม 90)", "#มาทำงาน (เต็ม 10)", "#หักใบเตือน", "#คะแนนรวม", "เกรด"];
    R = (extra.allRows || []).filter((r) => r.eligible && inDept(r) && (!onlyAppr || r.status === "approved"))
      .sort((a, b) => String(a.employee_id).localeCompare(String(b.employee_id)) || String(a._year).localeCompare(String(b._year)))
      .map((r) => [r.employee_id, r.name, r.position, r.dept_name, r._year, pct(r.avg_a), pct(r.avg_b), pct(r.avg_c), r.perf_pct == null ? "" : (0.9 * r.perf_pct).toFixed(1), annFmt(r.attendance_points), Number(r.warning_points) ? "−" + annFmt(r.warning_points) : "0", totalTxt(r), r.grade || ""]);
    note = "A/B/C เป็นเปอร์เซ็นต์ของแต่ละส่วน (ระดับ 3 = 70%, ระดับ 5 = 100%) · ผลงาน = รวม A/B/C ตามน้ำหนักระดับตำแหน่ง × 0.9 · (ปรับ) = HR ปรับผลใน Calibration";
  } else if (rep === "approval") {
    H = ["เลขที่", "รหัส", "ชื่อ-สกุล", "หน่วยงาน", "สถานะ", "ส่งเมื่อ", "ทบทวนเมื่อ", "อนุมัติเมื่อ", "อนุมัติโดย", "#ค้าง (วัน)", "ขั้นถัดไป"];
    R = el.map((r) => [r.doc_no, r.employee_id, r.name, r.dept_name, (ANN_STATUS[r.status] || [r.status])[0], annDateTime(r.submitted_at), annDateTime(r.reviewed_at), annDateTime(r.approved_at), r.approved_by || "",
      r.submitted_at && r.status !== "approved" ? String(days(r.submitted_at)) : "", r.status === "approved" ? "เสร็จสิ้น" : ANN_NEXT[r.status]]);
    note = "ค้าง = จำนวนวันนับจากวันที่ส่งใบ จนถึงวันนี้ (เฉพาะใบที่ยังไม่อนุมัติ)";
  } else if (rep === "adjust") {
    if (!extra.events) loading = true;
    H = ["เวลา", "เลขที่", "ชื่อ-สกุล", "หน่วยงาน", "การกระทำ", "#ระบบคิด", "เกรดระบบ", "#ปรับเป็น", "เกรดที่ปรับ", "เหตุผล", "ผู้ปรับ"];
    R = (extra.events || []).filter((e) => byId[e.assignment_id] && inDept(byId[e.assignment_id])).map((e) => {
      const r = byId[e.assignment_id], d = e.data || {};
      return [annDateTime(e.at), r.doc_no, r.name, r.dept_name, e.action === "adjust" ? "ปรับผล" : "ยกเลิกการปรับ", d.calc_total == null ? "" : annFmt(d.calc_total), d.calc_grade || "",
        d.new_total == null ? "" : annFmt(d.new_total), d.new_grade || (d.new_total != null ? "(คิดจากคะแนน)" : ""), e.note || "", e.actor || ""];
    });
    note = "ทุกการปรับผลบันทึกอัตโนมัติ แก้ไขหรือลบย้อนหลังไม่ได้";
  } else if (rep === "deduct") {
    if (!extra.deds) loading = true;
    const ds = (extra.deds || []).filter((d) => !d.waived);
    const kinds = ANN_DEDUCT.map((x) => x[0]).filter((k) => ds.some((d) => d.kind === k));
    const by = {}; ds.forEach((d) => { const o = by[d.employee_id] = by[d.employee_id] || {}; o[d.kind] = (o[d.kind] || 0) + Number(d.qty || 0); });
    H = ["รหัส", "ชื่อ-สกุล", "หน่วยงาน", ...kinds.map((k) => "#" + annDeductLabel(k)), "#คะแนนมาทำงาน (เต็ม 10)", "#หักใบเตือน"];
    R = el.filter((r) => by[r.employee_id]).map((r) => [r.employee_id, r.name, r.dept_name, ...kinds.map((k) => by[r.employee_id][k] ? annFmt(by[r.employee_id][k]) : ""), annFmt(r.attendance_points), Number(r.warning_points) ? "−" + annFmt(r.warning_points) : "0"]);
    note = "ตัวเลขในช่องประเภท = จำนวนครั้ง/วัน (ไม่รวมรายการที่ตั้ง \"ไม่นับ\") · คนที่ไม่อยู่ในตารางได้คะแนนมาทำงานเต็ม 10";
  } else if (rep === "revise") {
    if (!extra.revs) loading = true;
    H = ["เวลา", "เลขที่", "พนักงาน", "หน่วยงาน", "หัวข้อ", "#เดิม (คนที่ 1)", "#ใหม่ (คนที่ 2)", "#ต่าง", "เหตุผล", "ผู้แก้"];
    R = (extra.revs || []).filter((g) => dept === "all" || g.dept_name === dept)
      .map((g) => [annDateTime(g.revised_at), g.doc_no, g.name, g.dept_name, g.title, g.orig_rating, g.rating, (g.rating - g.orig_rating > 0 ? "+" : "") + (g.rating - g.orig_rating), g.revise_note || "", g.revised_by_name || g.revised_by]);
    note = "คะแนนเดิมของผู้ประเมินคนที่ 1 ถูกเก็บถาวร แก้หรือลบไม่ได้ · ใช้ประกอบการ Calibration";
  } else if (rep === "gap") {
    if (!extra.gap) loading = true;
    const SEC = { A: "A รายละเอียดงาน (JD)", B: "B การบริหารจัดการงานและบุคลากร", C: "C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น" };
    H = ["ส่วน", "หัวข้อ", "หน่วยงาน", "#จำนวนคน", "#ระดับเฉลี่ย", "#Gap", "#ต่ำกว่าคาดหวัง (คน)", "#เกินคาดหวัง (คน)"];
    R = (extra.gap || []).filter((g) => dept === "all" || g.dept_name === dept)
      .sort((a, b) => Number(a.gap) - Number(b.gap) || b.n_below - a.n_below)
      .map((g) => [SEC[g.section] || g.section, g.title, g.dept_name, g.n_rated, Number(g.avg_rating).toFixed(2), annGapTxt(Number(g.gap)), g.n_below || "", g.n_above || ""]);
    note = "Gap = ระดับเฉลี่ย − 3 (ระดับที่คาดหวัง) · เรียงจากติดลบมากสุด = หัวข้อที่ควรพัฒนาก่อน · นับเฉพาะหัวข้อที่ให้คะแนนแล้ว";
  } else if (rep === "dept") {
    const g = {}; el.forEach((r) => { const k = r.dept_name || r.dept; const o = g[k] = g[k] || { n: 0, sent: 0, appr: 0, sum: 0, cnt: 0, gr: {}, bonus: 0 };
      o.n++; if (!["pending", "draft", "returned"].includes(r.status)) o.sent++; if (r.status === "approved") o.appr++;
      if (r.grade) { o.sum += Number(r.total); o.cnt++; o.gr[r.grade] = (o.gr[r.grade] || 0) + 1; o.bonus += Number(r.bonus_months || 0) * Number(r.bonus_factor == null ? 1 : r.bonus_factor); } });
    H = ["หน่วยงาน", "#ต้องประเมิน", "#ส่งแล้ว", "#อนุมัติแล้ว", "#คะแนนเฉลี่ย", ...bands.map((b) => "#" + b[1]), "#โบนัสรวม (เดือน)"];
    R = Object.entries(g).map(([k, o]) => [k, o.n, o.sent, o.appr, o.cnt ? (o.sum / o.cnt).toFixed(1) : "", ...bands.map((b) => o.gr[b[1]] || ""), o.bonus ? o.bonus.toFixed(2) : ""]);
    note = "คะแนนเฉลี่ย/เกรด นับเฉพาะใบที่ให้คะแนนครบ · โบนัสรวม = ผลรวม (เดือนโบนัสตามเกรด × สัดส่วนอายุงาน) ยังไม่คูณเงินเดือน";
  } else if (rep === "inform") {
    H = ["เลขที่", "รหัส", "ชื่อ-สกุล", "ตำแหน่ง", "หน่วยงาน", "สถานะ", "#คะแนนรวม", "เกรด"];
    R = el.filter((r) => r.grade && (!onlyAppr || r.status === "approved")).map((r) => [r.doc_no, r.employee_id, r.name, r.position, r.dept_name, (ANN_STATUS[r.status] || [r.status])[0], totalTxt(r), r.grade]);
    note = "กด \"พิมพ์ใบแจ้งผล\" เพื่อพิมพ์ทุกคนในรายการนี้ คนละ 1 หน้า";
  }

  const title = (ANN_REPORTS.find((x) => x[0] === rep) || [])[1];
  const sub = cycle.name + (dept !== "all" ? " · " + dept : "");
  const clean = (h) => h.replace(/^#/, "");
  const csv = () => window.downloadCSV(title + "-" + cycle.id + ".csv", H.map(clean), R);
  const xlsx = () => annXlsx(title + "-" + cycle.id + (dept !== "all" ? "-" + dept : "") + ".xlsx", [[title, [[title + " — " + cycle.name], ["บริษัท เบสท์เวิลด์ อินเตอร์พลาส จำกัด" + (dept !== "all" ? " · " + dept : "")], [],
    H.map(clean), ...R.map((row) => row.map((c, i) => { if (H[i][0] !== "#" || c === "" || c == null) return c; const t = String(c).replace(/^(ปรับ)s*/, "").replace("−", "-"); return t !== "" && !isNaN(Number(t)) ? Number(t) : c; })),
    [], [note]], 3]]);
  const printTable = () => annPrint(title, annPrintHead(title, sub) +
    `<table><tr>${H.map((h) => `<th${h[0] === "#" ? ' class="n"' : ""}>${annEsc(clean(h))}</th>`).join("")}</tr>${R.map((row) => `<tr>${row.map((c, i) => `<td${H[i][0] === "#" ? ' class="n"' : ""}>${String(c).startsWith("(ปรับ)") ? '<span class="adj">(ปรับ)</span>' + annEsc(String(c).slice(6)) : annEsc(c)}</td>`).join("")}</tr>`).join("")}</table>
     <div class="sub" style="margin-top:8px">${R.length} รายการ · ${annEsc(note)}</div>`, H.length > 8);
  const printInform = () => {
    const list = el.filter((r) => r.grade && (!onlyAppr || r.status === "approved"));
    if (!list.length) { toast("ไม่มีรายชื่อที่จะพิมพ์", "x"); return; }
    annPrint("ใบแจ้งผลการประเมิน " + sub, list.map((r) => annInformPage(r, cycle, showMoney)).join(""));
  };

  return (
    <>
      {!only && <Card pad>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
          {ANN_REPORTS.map(([id, t, d]) => (
            <button key={id} onClick={() => setRep(id)} className="btn" style={{ display: "block", textAlign: "left", padding: "10px 12px", height: "auto", whiteSpace: "normal",
              border: "1px solid " + (rep === id ? "var(--pri, #2563eb)" : "var(--border)"), background: rep === id ? "var(--pri-soft, #eef3ff)" : "transparent" }}>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}><Icon name="file" size={13} /> {t}</div><div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{d}</div>
            </button>
          ))}
        </div>
      </Card>}
      {rep === "exec" ? <AnnExecReport rows={rows} cycle={cycle} /> : <Card>
        <CardHead title={title} sub={R.length + " รายการ · " + sub}
          right={<div className="row" style={{ gap: 8 }}>
            {rep === "inform" && <button className="btn btn-pri btn-sm" onClick={printInform}><Icon name="file" size={14} />พิมพ์ใบแจ้งผล</button>}
            <button className="btn btn-soft btn-sm" disabled={loading} onClick={printTable}><Icon name="file" size={14} />พิมพ์ / PDF</button>
            <button className="btn btn-soft btn-sm" disabled={loading} onClick={xlsx}><Icon name="download" size={14} />Excel</button>
            <button className="btn btn-ghost btn-sm" disabled={loading} onClick={csv}><Icon name="download" size={14} />CSV</button>
          </div>} />
        <div className="row wrap" style={{ gap: 12, padding: "0 20px 12px", alignItems: "center" }}>
          <select className="select" style={{ maxWidth: 240 }} value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="all">ทุกหน่วยงาน</option>{depts.map((d) => <option key={d} value={d}>{d}</option>)}</select>
          {(rep === "annual" || rep === "inform") && <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={onlyAppr} onChange={(e) => setOnlyAppr(e.target.checked)} />เฉพาะใบที่อนุมัติแล้ว</label>}
          {rep === "inform" && <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={showMoney} onChange={(e) => setShowMoney(e.target.checked)} />แสดงโบนัส/ขึ้นเงินเดือนในใบแจ้ง</label>}
        </div>
        {loading ? <div className="muted" style={{ padding: "0 20px 20px" }}>กำลังโหลด…</div> : (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr>{H.map((h) => <th key={h} className={h[0] === "#" ? "num" : undefined}>{clean(h)}</th>)}</tr></thead>
            <tbody>
              {R.slice(0, 500).map((row, i) => <tr key={i}>{row.map((c, j) => <td key={j} className={H[j][0] === "#" ? "num" : undefined} style={{ fontSize: 13 }}>
                {String(c).startsWith("(ปรับ)") ? <><span style={{ color: "#c2410c", fontSize: 11, fontWeight: 700 }}>(ปรับ)</span>{String(c).slice(6)}</> : c}</td>)}</tr>)}
              {!R.length && <tr><td colSpan={H.length} className="muted" style={{ textAlign: "center", padding: 26 }}>ยังไม่มีข้อมูล{rep === "annual" || rep === "inform" ? (onlyAppr ? " — ยังไม่มีใบที่อนุมัติ (เอาเครื่องหมายถูก \"เฉพาะใบที่อนุมัติแล้ว\" ออกเพื่อดูทั้งหมด)" : " — ยังไม่มีใครถูกประเมินครบ") : ""}</td></tr>}
            </tbody>
          </table></div>
        )}
        <div className="muted" style={{ fontSize: 12, padding: "10px 20px 16px" }}>{note}{R.length > 500 ? " · หน้าจอแสดง 500 แถวแรก (พิมพ์/Excel/CSV ได้ครบ)" : ""}</div>
      </Card>}
    </>
  );
}

/* =========================================================
   รายงานผลการประเมิน (เสนอผู้บริหาร) — เลือกขอบเขต ทั้งบริษัท / หน่วยงาน / ส่วน / รายคน
   ส่งออก Excel (หลายชีต) หรือ PDF (สรุป + ข้อสังเกตอัตโนมัติ + ใบแจ้งผลรายคนถ้าต้องการ)
   ========================================================= */
// "ส่วน" = สายการประเมิน (เช่น 09-1 เป่า) · ถ้าไม่มีสาย ใช้ส่วนงานจากชื่อตำแหน่ง
function annSecOf(r) { return r.line_name || (window.sectionOf ? window.sectionOf(r.position) : "") || "—"; }
function annDeptOf(r) { return r.dept_name || r.dept || "—"; }
function annNum(v, d) { if (v == null || v === "" || isNaN(Number(v))) return null; const k = Math.pow(10, d == null ? 1 : d); return Math.round(Number(v) * k) / k; }
function annGroupBy(list, keyFn) { const g = {}; list.forEach((r) => { const k = keyFn(r); (g[k] = g[k] || []).push(r); }); return g; }

// สถิติของกลุ่ม · ok(r) = ใบนี้นับคะแนนได้ไหม (ให้คะแนนครบ และถ้าเลือก "เฉพาะอนุมัติ" ต้องอนุมัติแล้ว)
function annStats(list, ok) {
  const sc = list.filter(ok);
  const t = sc.map((r) => Number(r.total)).sort((a, b) => a - b);
  const avg = t.length ? t.reduce((a, b) => a + b, 0) / t.length : null;
  const sd = t.length > 1 ? Math.sqrt(t.reduce((s, v) => s + (v - avg) * (v - avg), 0) / (t.length - 1)) : null;
  const med = t.length ? (t.length % 2 ? t[(t.length - 1) / 2] : (t[t.length / 2 - 1] + t[t.length / 2]) / 2) : null;
  const gr = {}; sc.forEach((r) => { gr[r.grade] = (gr[r.grade] || 0) + 1; });
  const bonus = sc.reduce((s, r) => s + Number(r.bonus_months || 0) * Number(r.bonus_factor == null ? 1 : r.bonus_factor), 0);
  return { n: list.length, sent: list.filter((r) => !annTodoStatus(r.status)).length, appr: list.filter((r) => r.status === "approved").length,
    scored: sc.length, avg, med, sd, min: t.length ? t[0] : null, max: t.length ? t[t.length - 1] : null, gr, bonus, adj: sc.filter((r) => r.adjusted).length };
}

// ข้อสังเกตอัตโนมัติ → [[ระดับ, ข้อความ]] ระดับ: good / warn / bad / info
function annInsights(list, ok, bands, gap, money) {
  const out = [];
  if (!list.length) return out;
  const st = annStats(list, ok);
  const pc = (a, b) => (b ? Math.round(a / b * 100) : 0);
  if (st.scored < st.n) out.push(["warn", "ให้คะแนนครบแล้ว " + st.scored + " จาก " + st.n + " คน (" + pc(st.scored, st.n) + "%) · อนุมัติแล้ว " + st.appr + " คน — ตัวเลขในรายงานยังไม่ใช่ผลสุดท้ายจนกว่าจะอนุมัติครบ"]);
  else out.push(["good", "ประเมินครบทุกคน " + st.n + " คน · อนุมัติแล้ว " + st.appr + " คน (" + pc(st.appr, st.n) + "%)"]);
  if (!st.scored) return out;
  out.push(["info", "คะแนนเฉลี่ย " + st.avg.toFixed(1) + " (มัธยฐาน " + st.med.toFixed(1) + ") · ต่ำสุด " + st.min.toFixed(1) + " · สูงสุด " + st.max.toFixed(1) + (st.sd != null ? " · ส่วนเบี่ยงเบนมาตรฐาน " + st.sd.toFixed(1) : "")]);

  // การกระจายเกรด: ผลงานดีเด่น (A ขึ้นไป) / ต่ำกว่ามาตรฐาน (ต่ำกว่าช่วง 70)
  const topG = bands.filter((b) => b[0] >= 90).map((b) => b[1]);
  const lowG = bands.filter((b) => b[0] < 70).map((b) => b[1]);
  const nTop = topG.reduce((s, g) => s + (st.gr[g] || 0), 0);
  const nLow = lowG.reduce((s, g) => s + (st.gr[g] || 0), 0);
  if (st.scored >= 5 && nTop / st.scored > 0.3) out.push(["warn", "ได้เกรด " + topG.join("/") + " ถึง " + pc(nTop, st.scored) + "% ของคนที่ประเมิน — สูงกว่าที่ควรเป็น (ทั่วไปไม่เกิน 20–30%) ควรทบทวน (Calibration) ว่าผู้ประเมินให้คะแนนง่ายไปหรือไม่ เพราะกระทบงบโบนัสโดยตรง"]);
  else if (nTop) out.push(["good", "ผลงานดีเด่น (เกรด " + topG.join("/") + ") " + nTop + " คน (" + pc(nTop, st.scored) + "%) — ควรพิจารณาเป็นกลุ่ม Talent / ผู้สืบทอดตำแหน่ง"]);
  if (nLow) out.push(["bad", "ต่ำกว่ามาตรฐาน (เกรด " + lowG.join("/") + ") " + nLow + " คน (" + pc(nLow, st.scored) + "%) — ควรทำแผนพัฒนารายบุคคล (IDP) หรือแผนปรับปรุงผลงาน (PIP) และติดตามรายไตรมาส"]);
  if (st.scored >= 10 && st.sd != null && st.sd < 5) out.push(["warn", "คะแนนกระจุกตัวมาก (ส่วนเบี่ยงเบน " + st.sd.toFixed(1) + ") — ผู้ประเมินอาจให้คะแนนกลางๆ ใกล้กันทุกคน ทำให้แยกคนผลงานดีกับไม่ดีไม่ออก"]);

  // หน่วยงาน / ผู้ประเมินที่ให้คะแนนต่างจากค่าเฉลี่ยมาก (≥ 5 คะแนน, มีอย่างน้อย 3 คน)
  const diffOf = (keyFn, label) => {
    const g = annGroupBy(list.filter(ok), keyFn);
    const hi = [], lo = [];
    Object.entries(g).forEach(([k, rs]) => { if (rs.length < 3 || k === "—") return; const a = rs.reduce((s, r) => s + Number(r.total), 0) / rs.length; const d = a - st.avg;
      if (d >= 5) hi.push(k + " (" + a.toFixed(1) + ")"); else if (d <= -5) lo.push(k + " (" + a.toFixed(1) + ")"); });
    if (hi.length) out.push(["warn", label + "ที่เฉลี่ยสูงกว่าภาพรวม 5 คะแนนขึ้นไป: " + hi.join(", ") + " — ตรวจว่าผลงานดีจริงหรือให้คะแนนง่าย"]);
    if (lo.length) out.push(["warn", label + "ที่เฉลี่ยต่ำกว่าภาพรวม 5 คะแนนขึ้นไป: " + lo.join(", ") + " — ตรวจว่าผลงานต่ำจริงหรือให้คะแนนเข้มกว่าที่อื่น"]);
  };
  if (new Set(list.map(annDeptOf)).size > 1) diffOf(annDeptOf, "หน่วยงาน");
  diffOf((r) => r.evaluator_name || "—", "ผู้ประเมิน");

  // การมาทำงาน / ใบเตือน
  const sc = list.filter(ok);
  const nAtt = sc.filter((r) => Number(r.attendance_points) < 10).length;
  const nWarn = sc.filter((r) => Number(r.warning_points) > 0).length;
  if (nAtt) { const lost = sc.reduce((s, r) => s + Math.max(0, 10 - Number(r.attendance_points)), 0);
    out.push(["info", "ถูกหักคะแนนการมาทำงาน " + nAtt + " คน (" + pc(nAtt, st.scored) + "%) เฉลี่ยคนละ " + (lost / nAtt).toFixed(1) + " คะแนน" + (nWarn ? " · มีใบเตือน " + nWarn + " คน" : "") + " — ควรสื่อสารเรื่องวินัยการมาทำงาน"]); }
  else if (nWarn) out.push(["info", "มีใบเตือน " + nWarn + " คน"]);
  if (st.adj) out.push(["info", "HR ปรับผล (Calibration) " + st.adj + " ใบ — รายละเอียดในรายงาน \"การปรับเกรด/คะแนน\""]);

  // หัวข้อที่ต้องพัฒนา / จุดแข็ง (รวม Gap ทุกหน่วยงานในขอบเขต ถ่วงตามจำนวนคน)
  if (gap && gap.length) {
    const ds = new Set(list.map(annDeptOf));
    const agg = {};
    gap.filter((g) => ds.has(g.dept_name)).forEach((g) => { const o = agg[g.title] = agg[g.title] || { n: 0, s: 0 }; o.n += Number(g.n_rated || 0); o.s += Number(g.avg_rating || 0) * Number(g.n_rated || 0); });
    const items = Object.entries(agg).filter(([, o]) => o.n >= 3).map(([t, o]) => [t, o.s / o.n]).sort((a, b) => a[1] - b[1]);
    const weak = items.filter((x) => x[1] < 3).slice(0, 3), strong = items.filter((x) => x[1] >= 3.5).slice(-3).reverse();
    if (weak.length) out.push(["bad", "หัวข้อที่ต่ำกว่าระดับคาดหวัง (ควรจัดอบรม/พัฒนาก่อน): " + weak.map((x) => "\"" + x[0] + "\" " + x[1].toFixed(2)).join(" · ")]);
    if (strong.length) out.push(["good", "จุดแข็งขององค์กร: " + strong.map((x) => "\"" + x[0] + "\" " + x[1].toFixed(2)).join(" · ")]);
  }
  if (money && st.bonus) out.push(["info", "โบนัสรวมตามเกณฑ์ " + st.bonus.toFixed(2) + " เดือนเงินเดือน (ยังไม่คูณเงินเดือนจริง) · เฉลี่ยคนละ " + (st.bonus / st.scored).toFixed(2) + " เดือน"]);
  return out;
}

// ดาวน์โหลด Excel หลายชีต · sheets = [[ชื่อชีต, ตาราง (array of array), แถวหัวตาราง]]
async function annXlsx(filename, sheets) {
  try { await window.needXLSX(); } catch (e) { toast(e.message, "x"); return; }
  const X = window.XLSX;
  if (!X) { toast("โหลดตัวสร้าง Excel ไม่สำเร็จ — ลองรีเฟรชหน้า", "x"); return; }
  const wb = X.utils.book_new();
  sheets.forEach(([name, aoa, head]) => {
    const ws = X.utils.aoa_to_sheet(aoa);
    const h = head == null ? 0 : head;
    const w = [];   // ความกว้างคอลัมน์ตามข้อความ (ไม่นับแถวหัวเรื่องด้านบน)
    aoa.slice(h).forEach((row) => row.forEach((c, i) => { const l = String(c == null ? "" : c).length; w[i] = Math.max(w[i] || 6, Math.min(60, l + 2)); }));
    ws["!cols"] = w.map((x) => ({ wch: x || 8 }));
    if (head != null && aoa.length > h + 1 && (aoa[h] || []).length) ws["!autofilter"] = { ref: X.utils.encode_range({ s: { r: h, c: 0 }, e: { r: aoa.length - 1, c: aoa[h].length - 1 } }) };
    X.utils.book_append_sheet(wb, ws, String(name).replace(/[:\\/?*\[\]]/g, " ").slice(0, 31));
  });
  X.writeFile(wb, String(filename).replace(/[\\/:*?"<>|]/g, "-"));
}

// ใบแจ้งผลรายคน 1 หน้า (ใช้ทั้งรายงาน "แจ้งผล" และรายงานผู้บริหาร)
function annInformPage(r, cycle, showMoney) {
  const cfg = cycle.config || {}, bands = cfg.bands || [];
  const SEC = { A: "A รายละเอียดงาน (JD)", B: "B การบริหารจัดการงานและบุคลากร", C: "C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น" };
  const ps = annParts(r, (cfg.weights || {})[r.level] || {});
  const band = bands.find((b) => b[1] === r.grade);
  return `<div class="page">${annPrintHead("ใบแจ้งผลการประเมินผลการปฏิบัติงานประจำปี", cycle.name + " · เลขที่ " + r.doc_no)}
    <table><tr><td>ชื่อ-สกุล <b>${annEsc(r.name)}</b></td><td>รหัสพนักงาน <b>${annEsc(r.employee_id)}</b></td></tr><tr><td>ตำแหน่ง ${annEsc(r.position)}</td><td>หน่วยงาน ${annEsc(r.dept_name)}</td></tr>
    <tr><td colspan="2">ช่วงผลงาน ${annEsc(annDate(cycle.period_start))} – ${annEsc(annDate(cycle.period_end))}</td></tr></table>
    <h2>สรุปผลการประเมิน</h2><table><tr><th>ส่วน</th><th class="n">คะแนนที่ได้</th><th class="n">คะแนนเต็ม</th></tr>
    ${ps.map(([k, v, mx]) => `<tr><td>${SEC[k]}</td><td class="n">${v.toFixed(1)}</td><td class="n">${mx.toFixed(1)}</td></tr>`).join("")}
    <tr><td>การมาทำงาน (ลา / มาสาย / ขาดงาน)</td><td class="n">${annFmt(r.attendance_points)}</td><td class="n">10</td></tr>
    <tr><td>หักจากหนังสือเตือน</td><td class="n">${Number(r.warning_points) ? "−" + annFmt(r.warning_points) : "0"}</td><td class="n"></td></tr>
    <tr><td><b>คะแนนรวม</b></td><td class="n"><b>${annFmt(r.total)}</b></td><td class="n">100</td></tr></table>
    <div style="margin-top:12px">${ps.map(([k, v, mx]) => annBar(SEC[k], v, mx)).join("")}${annBar("การมาทำงาน", Math.max(0, Number(r.attendance_points)), 10)}${annBar("คะแนนรวม", Math.max(0, Number(r.total)), 100, true)}</div>
    <div style="margin-top:12px;font-size:16px">ผลการประเมิน: เกรด <b>${annEsc(r.grade)}</b> — ${annEsc(band ? band[3] : "")}</div>
    ${showMoney ? `<div class="sub" style="margin-top:4px">โบนัส ${annFmt(r.bonus_months, 2)} เดือน${Number(r.bonus_factor) < 1 ? " × สัดส่วนอายุงาน " + r.bonus_factor : ""} · ปรับเงินเดือน ${r.raise_pct == null ? "—" : r.raise_pct + "%"} (มีผล ${annEsc(annDate(cycle.raise_effective))})</div>` : ""}
    <h2>ความเห็นของผู้ประเมิน / สิ่งที่ควรพัฒนา</h2><div style="border:1px solid #cbd5e1;min-height:60px;padding:6px">${annEsc(r.evaluator_comment || "")}</div>
    <div class="sign"><div>ผู้บังคับบัญชา</div><div>ฝ่ายบุคคล</div><div>พนักงานรับทราบ<br>วันที่ ......../......../........</div></div></div>`;
}

const ANN_INS_STYLE = { good: ["#15803d", "#e7f6ec", "✓"], warn: ["#b45309", "#fdf1dc", "!"], bad: ["#be123c", "#fde4ea", "▼"], info: ["#1d4ed8", "#e8effb", "i"] };

function AnnExecReport({ rows, cycle }) {
  const [mode, setMode] = useAnnS("all");          // all | dept | sec | person
  const [pick, setPick] = useAnnS({});             // ค่าที่เลือก (หน่วยงาน / ส่วน / รหัสพนักงาน) → true
  const [q, setQ] = useAnnS("");
  const [onlyAppr, setOnlyAppr] = useAnnS(false);
  const [money, setMoney] = useAnnS(false);
  const [pages, setPages] = useAnnS(false);
  const [gap, setGap] = useAnnS(null);
  const [deds, setDeds] = useAnnS(null);
  const cfg = cycle.config || {};
  const bands = cfg.bands || [];

  useAnnE(() => {
    let off = false;
    (async () => {
      try { const g = await annRpc("perf_gap", { p_cycle: cycle.id }); if (!off) setGap(g || []); } catch (e) { if (!off) setGap([]); }
      try { const { data, error } = await window.sb.from("perf_deductions").select("*").eq("cycle_id", cycle.id); if (error) throw error; if (!off) setDeds(data || []); } catch (e) { if (!off) setDeds([]); }
    })();
    return () => { off = true; };
  }, [cycle.id]);

  const base = rows.filter((r) => r.eligible);
  const secKey = (r) => annDeptOf(r) + " › " + annSecOf(r);
  const depts = [...new Set(base.map(annDeptOf))];
  const secs = [...new Set(base.map(secKey))];
  const keyOf = mode === "dept" ? annDeptOf : mode === "sec" ? secKey : (r) => r.employee_id;
  const list = mode === "all" ? base : base.filter((r) => pick[keyOf(r)]);
  const nPick = Object.values(pick).filter(Boolean).length;
  const ok = (r) => r.grade && r.total != null && (!onlyAppr || r.status === "approved");
  const st = annStats(list, ok);
  const ins = annInsights(list, ok, bands, gap, money);
  const changeMode = (m) => { setMode(m); setPick({}); setQ(""); };
  const toggle = (k) => setPick((p) => ({ ...p, [k]: !p[k] }));

  const scopeTxt = mode === "all" ? "ทั้งบริษัท" : nPick === 0 ? "ยังไม่ได้เลือก"
    : mode === "person" ? "รายบุคคล " + nPick + " คน"
    : (mode === "dept" ? "หน่วยงาน: " : "ส่วน: ") + Object.keys(pick).filter((k) => pick[k]).join(", ");
  const scopeShort = mode === "all" ? "ทั้งบริษัท" : mode === "dept" ? (nPick === 1 ? Object.keys(pick).find((k) => pick[k]) : "หลายหน่วยงาน") : mode === "sec" ? (nPick === 1 ? Object.keys(pick).find((k) => pick[k]).split(" › ")[1] : "หลายส่วน") : "รายบุคคล";
  const fname = (ext) => "รายงานผลการประเมิน-" + cycle.id + "-" + scopeShort + "." + ext;

  // ตารางสรุปตามกลุ่ม (ใช้ทั้งหน้าจอ / Excel / PDF)
  const groupRows = (keyFn) => Object.entries(annGroupBy(list, keyFn)).map(([k, rs]) => { const s = annStats(rs, ok); return { k, s }; });
  const gH = ["ต้องประเมิน", "ให้คะแนนครบ", "อนุมัติแล้ว", "คะแนนเฉลี่ย", "ต่ำสุด", "สูงสุด", ...bands.map((b) => b[1])];
  const gVals = (s) => [s.n, s.scored, s.appr, annNum(s.avg), annNum(s.min), annNum(s.max), ...bands.map((b) => s.gr[b[1]] || 0)];
  const byDept = groupRows(annDeptOf);
  const bySec = groupRows(secKey);

  const pct = (v) => annNum(v == null ? null : annPct(v));
  const statusTxt = (r) => (ANN_STATUS[r.status] || [r.status])[0];
  const bandTxt = (g) => { const b = bands.find((x) => x[1] === g); return b ? b[3] : ""; };

  const exportExcel = () => {
    if (!list.length) { toast("ยังไม่ได้เลือกขอบเขต", "x"); return; }
    const now = annDateTime(new Date().toISOString());
    const head = [["รายงานผลการประเมินผลการปฏิบัติงานประจำปี — " + cycle.name], ["บริษัท เบสท์เวิลด์ อินเตอร์พลาส จำกัด"], ["ขอบเขต: " + scopeTxt], ["ข้อมูล ณ " + now + (onlyAppr ? " · นับเฉพาะใบที่อนุมัติแล้ว" : " · นับทุกใบที่ให้คะแนนครบ (รวมที่ยังไม่อนุมัติ)")], []];
    // ชีต 1 สรุปผู้บริหาร
    const s1 = [...head,
      ["ตัวชี้วัด", "ค่า"],
      ["จำนวนพนักงานที่ต้องประเมิน", st.n], ["ให้คะแนนครบแล้ว", st.scored], ["อนุมัติแล้ว", st.appr],
      ["คะแนนเฉลี่ย", annNum(st.avg)], ["มัธยฐาน", annNum(st.med)], ["ต่ำสุด", annNum(st.min)], ["สูงสุด", annNum(st.max)], ["ส่วนเบี่ยงเบนมาตรฐาน", annNum(st.sd)],
      ...(money ? [["โบนัสรวมตามเกณฑ์ (เดือนเงินเดือน)", annNum(st.bonus, 2)]] : []),
      [], ["เกรด", "ช่วงคะแนน", "ความหมาย", "จำนวน (คน)", "ร้อยละ"],
      ...bands.map((b, i) => [b[1], b[0] + "–" + (i ? bands[i - 1][0] - 1 : 100), b[3], st.gr[b[1]] || 0, st.scored ? annNum((st.gr[b[1]] || 0) / st.scored * 100) : 0]),
      [], ["ข้อสังเกตและข้อเสนอแนะ"], ...ins.map((x, i) => [(i + 1) + ". " + x[1]]),
    ];
    // ชีต 2–3 รายหน่วยงาน / รายส่วน
    const s2 = [...head, ["หน่วยงาน", ...gH, ...(money ? ["โบนัสรวม (เดือน)"] : [])], ...byDept.map(({ k, s }) => [k, ...gVals(s), ...(money ? [annNum(s.bonus, 2)] : [])])];
    const s3 = [...head, ["หน่วยงาน", "ส่วน / สายการประเมิน", ...gH], ...bySec.map(({ k, s }) => [...k.split(" › "), ...gVals(s)])];
    // ชีต 4 รายบุคคล
    const pH = ["เลขที่ใบ", "รหัส", "ชื่อ-สกุล", "ตำแหน่ง", "หน่วยงาน", "ส่วน / สาย", "ระดับ", "JD", "ผู้ประเมินคนที่ 1", "ผู้ประเมินคนที่ 2", "สถานะ",
      "A รายละเอียดงาน (JD) (%)", "B การบริหารจัดการงานและบุคลากร (%)", "C ระเบียบพื้นฐาน/ทำงานร่วมกัน (%)", "ผลงาน (เต็ม 90)", "มาทำงาน (เต็ม 10)", "หักใบเตือน", "คะแนนรวม", "เกรด", "ความหมายเกรด",
      "HR ปรับผล", "คะแนนที่ระบบคิด", "เกรดที่ระบบคิด", "เหตุผลการปรับ", ...(money ? ["โบนัส (เดือน)", "สัดส่วนอายุงาน", "โบนัสสุทธิ (เดือน)", "ขึ้นเงินเดือน (%)"] : []), "ความเห็นผู้ประเมิน"];
    const s4 = [...head, pH, ...list.map((r) => [r.doc_no, r.employee_id, r.name, r.position, annDeptOf(r), annSecOf(r), ANN_LEVEL[r.level] || r.level || "", r.jd_id || "", r.evaluator_name || "", r.reviewer_name || "", statusTxt(r),
      pct(r.avg_a), pct(r.avg_b), pct(r.avg_c), r.perf_pct == null ? null : annNum(0.9 * r.perf_pct), annNum(r.attendance_points), Number(r.warning_points) ? -annNum(r.warning_points) : 0,
      ok(r) ? annNum(r.total) : null, ok(r) ? r.grade : "", ok(r) ? bandTxt(r.grade) : "",
      r.adjusted ? "ปรับ" : "", r.adjusted ? annNum(r.calc_total) : null, r.adjusted ? r.calc_grade || "" : "", r.adjusted ? r.adj_reason || "" : "",
      ...(money ? [annNum(r.bonus_months, 2), r.bonus_factor == null ? null : Number(r.bonus_factor), ok(r) ? annNum(Number(r.bonus_months || 0) * Number(r.bonus_factor == null ? 1 : r.bonus_factor), 2) : null, r.raise_pct == null ? null : Number(r.raise_pct)] : []),
      r.evaluator_comment || ""])];
    // ชีต 5 คะแนนหัก
    const ids = new Set(list.map((r) => r.employee_id));
    const ds = (deds || []).filter((d) => !d.waived && ids.has(d.employee_id));
    const kinds = ANN_DEDUCT.map((x) => x[0]).filter((k) => ds.some((d) => d.kind === k));
    const dBy = {}; ds.forEach((d) => { const o = dBy[d.employee_id] = dBy[d.employee_id] || {}; o[d.kind] = (o[d.kind] || 0) + Number(d.qty || 0); });
    const s5 = [...head, ["รหัส", "ชื่อ-สกุล", "หน่วยงาน", ...kinds.map(annDeductLabel), "คะแนนมาทำงาน (เต็ม 10)", "หักใบเตือน"],
      ...list.filter((r) => dBy[r.employee_id]).map((r) => [r.employee_id, r.name, annDeptOf(r), ...kinds.map((k) => dBy[r.employee_id][k] || null), annNum(r.attendance_points), Number(r.warning_points) ? -annNum(r.warning_points) : 0])];
    // ชีต 6 หัวข้อที่ต้องพัฒนา (Gap)
    const dset = new Set(list.map(annDeptOf));
    const SEC = { A: "A รายละเอียดงาน (JD)", B: "B การบริหารจัดการงานและบุคลากร", C: "C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น" };
    const s6 = [...head, ["ส่วน", "หัวข้อ", "หน่วยงาน", "จำนวนคน", "ระดับเฉลี่ย (1–5)", "Gap (เทียบระดับ 3)", "ต่ำกว่าคาดหวัง (คน)", "เกินคาดหวัง (คน)"],
      ...(gap || []).filter((g) => dset.has(g.dept_name)).sort((a, b) => Number(a.gap) - Number(b.gap))
        .map((g) => [SEC[g.section] || g.section, g.title, g.dept_name, Number(g.n_rated), annNum(g.avg_rating, 2), annNum(g.gap, 2), Number(g.n_below || 0), Number(g.n_above || 0)])];
    // ชีต 7 ผู้ประเมิน (ใช้ตรวจความเข้ม/หย่อนของการให้คะแนน)
    const s7 = [...head, ["ผู้ประเมินคนที่ 1", ...gH, "ต่างจากค่าเฉลี่ยรวม"],
      ...groupRows((r) => r.evaluator_name || "(ยังไม่มีผู้ประเมิน)").map(({ k, s }) => [k, ...gVals(s), s.avg != null && st.avg != null ? annNum(s.avg - st.avg) : null])];
    annXlsx(fname("xlsx"), [["สรุปผู้บริหาร", s1, 5], ["รายหน่วยงาน", s2, 5], ["รายส่วน", s3, 5], ["รายบุคคล", s4, 5], ["คะแนนหัก", s5, 5], ["หัวข้อที่ต้องพัฒนา", s6, 5], ["ผู้ประเมิน", s7, 5]]);
  };

  const exportPdf = () => {
    if (!list.length) { toast("ยังไม่ได้เลือกขอบเขต", "x"); return; }
    const e = annEsc, n1 = (v) => (v == null ? "—" : Number(v).toFixed(1));
    const gTable = (title, grs, firstH) => `<h2>${e(title)}</h2><table class="sm"><tr><th>${e(firstH)}</th>${gH.map((h) => `<th class="n">${e(h)}</th>`).join("")}</tr>
      ${grs.map(({ k, s }) => `<tr><td>${e(k)}</td>${gVals(s).map((v) => `<td class="n">${v == null ? "—" : v}</td>`).join("")}</tr>`).join("")}</table>`;
    const box = (l, v) => `<span class="box">${e(l)} <b style="font-size:16px">${e(v)}</b></span>`;
    let html = `<style>.sm th,.sm td{font-size:11px;padding:3px 4px}ol.ins li{margin:4px 0}.ins .t{display:inline-block;min-width:16px;text-align:center;border-radius:4px;font-weight:700;margin-right:4px;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>
      <div class="${pages ? "page" : ""}">${annPrintHead("รายงานผลการประเมินผลการปฏิบัติงานประจำปี", cycle.name)}
      <div class="sub">ขอบเขต: <b>${e(scopeTxt)}</b> · ${onlyAppr ? "นับเฉพาะใบที่อนุมัติแล้ว" : "นับทุกใบที่ให้คะแนนครบ (รวมที่ยังไม่อนุมัติ)"}</div>
      <div style="margin-top:8px">${box("ต้องประเมิน", st.n + " คน")}${box("ให้คะแนนครบ", st.scored + " คน")}${box("อนุมัติแล้ว", st.appr + " คน")}${box("คะแนนเฉลี่ย", n1(st.avg))}${money ? box("โบนัสรวม", st.bonus.toFixed(2) + " เดือน") : ""}</div>
      <h2>การกระจายเกรด</h2>${bands.map((b) => annBar(b[1] + " · " + b[3], st.gr[b[1]] || 0, st.scored || 1, false, ANN_GRADE_COLOR[b[1]])).join("")}
      <h2>ข้อสังเกตและข้อเสนอแนะ</h2><ol class="ins">${ins.map(([lv, t]) => { const c = ANN_INS_STYLE[lv]; return `<li><span class="t" style="color:${c[0]};background:${c[1]}">${c[2]}</span>${e(t)}</li>`; }).join("")}</ol>
      ${byDept.length > 1 || mode !== "person" ? gTable("สรุปรายหน่วยงาน", byDept, "หน่วยงาน") : ""}
      ${bySec.length > 1 ? gTable("สรุปรายส่วน / สายการประเมิน", bySec, "ส่วน") : ""}
      <h2>ผลรายบุคคล</h2><table class="sm"><tr><th>รหัส</th><th>ชื่อ-สกุล</th><th>ตำแหน่ง</th><th>ส่วน</th><th class="n">A%</th><th class="n">B%</th><th class="n">C%</th><th class="n">มาทำงาน</th><th class="n">หักเตือน</th><th class="n">คะแนนรวม</th><th>เกรด</th>${money ? '<th class="n">โบนัส</th><th class="n">ขึ้น%</th>' : ""}</tr>
      ${list.map((r) => `<tr><td>${e(r.employee_id)}</td><td>${e(r.name)}</td><td>${e(r.position)}</td><td>${e(annSecOf(r))}</td><td class="n">${pct(r.avg_a) ?? ""}</td><td class="n">${pct(r.avg_b) ?? ""}</td><td class="n">${pct(r.avg_c) ?? ""}</td>
        <td class="n">${annFmt(r.attendance_points)}</td><td class="n">${Number(r.warning_points) ? "−" + annFmt(r.warning_points) : ""}</td>
        <td class="n">${ok(r) ? (r.adjusted ? '<span class="adj">(ปรับ)</span>' : "") + annFmt(r.total) : `<span class="sub">${e(statusTxt(r))}</span>`}</td><td><b>${ok(r) ? e(r.grade) : ""}</b></td>
        ${money ? `<td class="n">${ok(r) ? (Number(r.bonus_months || 0) * Number(r.bonus_factor == null ? 1 : r.bonus_factor)).toFixed(2) : ""}</td><td class="n">${ok(r) && r.raise_pct != null ? r.raise_pct : ""}</td>` : ""}</tr>`).join("")}</table>
      <div class="sub" style="margin-top:6px">A/B/C = เปอร์เซ็นต์ของแต่ละส่วน (ระดับ 3 = 70%, ระดับ 5 = 100%) · คะแนนรวม = ผลงาน 90 + มาทำงาน 10 − ใบเตือน · (ปรับ) = HR ปรับผลใน Calibration</div>
      <div class="sign"><div>ผู้จัดทำ (ฝ่ายบุคคล)<br>วันที่ ......../......../........</div><div>ผู้ตรวจสอบ<br>วันที่ ......../......../........</div><div>ผู้อนุมัติ<br>วันที่ ......../......../........</div></div></div>`;
    if (pages) html += list.filter(ok).map((r) => annInformPage(r, cycle, money)).join("");
    annPrint("รายงานผลการประเมิน " + cycle.name + " " + scopeShort, html);
  };

  const qq = q.trim().toLowerCase();
  const shownPeople = mode === "person" ? base.filter((r) => !qq || [r.employee_id, r.name, r.position, annDeptOf(r), annSecOf(r)].join(" ").toLowerCase().includes(qq)) : [];
  const chip = (k, label, sub) => (
    <label key={k} className="row" style={{ gap: 6, fontSize: 13, padding: "5px 10px", borderRadius: 999, cursor: "pointer",
      border: "1px solid " + (pick[k] ? "var(--pri, #2563eb)" : "var(--border)"), background: pick[k] ? "var(--pri-soft, #eef3ff)" : "transparent" }}>
      <input type="checkbox" checked={!!pick[k]} onChange={() => toggle(k)} />{label}{sub != null && <span className="muted" style={{ fontSize: 11.5 }}>{sub}</span>}
    </label>);
  const cnt = (keyFn, k) => base.filter((r) => keyFn(r) === k).length;

  return (
    <>
      <Card>
        <CardHead title="รายงานผลการประเมิน (เสนอผู้บริหาร)" sub={cycle.name + " · " + scopeTxt}
          right={<div className="row" style={{ gap: 8 }}>
            <button className="btn btn-pri btn-sm" disabled={!list.length} onClick={exportExcel}><Icon name="download" size={14} />Excel</button>
            <button className="btn btn-soft btn-sm" disabled={!list.length} onClick={exportPdf}><Icon name="file" size={14} />PDF / พิมพ์</button>
          </div>} />
        <div style={{ padding: "0 20px 14px" }}>
          <div className="row wrap" style={{ gap: 12, alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>ขอบเขต</span>
            <Seg options={[{ value: "all", label: "ทั้งบริษัท" }, { value: "dept", label: "หน่วยงาน" }, { value: "sec", label: "ส่วน" }, { value: "person", label: "เลือกรายคน" }]} value={mode} onChange={changeMode} />
            {mode !== "all" && <span className="muted" style={{ fontSize: 12.5 }}>เลือกแล้ว {nPick} · <a href="#" onClick={(ev) => { ev.preventDefault(); setPick({}); }}>ล้าง</a></span>}
          </div>
          {mode === "dept" && <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>{depts.map((d) => chip(d, d, cnt(annDeptOf, d) + " คน"))}</div>}
          {mode === "sec" && <div style={{ marginTop: 10, display: "grid", gap: 8 }}>{depts.map((d) => (
            <div key={d} className="row wrap" style={{ gap: 6, alignItems: "center" }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, minWidth: 120 }}>{d}</span>
              {secs.filter((s) => s.startsWith(d + " › ")).map((s) => chip(s, s.split(" › ")[1], cnt(secKey, s)))}
            </div>))}</div>}
          {mode === "person" && <div style={{ marginTop: 10 }}>
            <div className="row wrap" style={{ gap: 8, alignItems: "center" }}>
              <input className="input" style={{ maxWidth: 320 }} placeholder="ค้นหา รหัส / ชื่อ / ตำแหน่ง / หน่วยงาน" value={q} onChange={(ev) => setQ(ev.target.value)} />
              <button className="btn btn-ghost btn-sm" onClick={() => setPick((p) => { const o = { ...p }; shownPeople.forEach((r) => { o[r.employee_id] = true; }); return o; })}>เลือกทั้งหมดที่แสดง ({shownPeople.length})</button>
            </div>
            <div style={{ maxHeight: 260, overflow: "auto", border: "1px solid var(--border)", borderRadius: 10, marginTop: 8 }}>
              {shownPeople.map((r) => (
                <label key={r.employee_id} className="row wrap" style={{ gap: 8, padding: "5px 10px", fontSize: 13, cursor: "pointer", borderBottom: "1px solid var(--border)", background: pick[r.employee_id] ? "var(--pri-soft, #eef3ff)" : undefined }}>
                  <input type="checkbox" checked={!!pick[r.employee_id]} onChange={() => toggle(r.employee_id)} />
                  <span className="mono" style={{ width: 60 }}>{r.employee_id}</span><b style={{ minWidth: 140 }}>{r.name}</b>
                  <span className="muted" style={{ flex: "1 1 180px", fontSize: 12.5 }}>{r.position} · {annDeptOf(r)} › {annSecOf(r)}</span>
                  {ok(r) ? <AnnGrade g={r.grade} /> : <AnnStatus s={r.status} />}
                </label>))}
              {!shownPeople.length && <div className="muted" style={{ padding: 14 }}>ไม่พบรายชื่อ</div>}
            </div>
          </div>}
          <div className="row wrap" style={{ gap: 16, marginTop: 12, fontSize: 13 }}>
            <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={onlyAppr} onChange={(ev) => setOnlyAppr(ev.target.checked)} />นับคะแนนเฉพาะใบที่อนุมัติแล้ว</label>
            <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={money} onChange={(ev) => setMoney(ev.target.checked)} />แสดงโบนัส / ขึ้นเงินเดือน</label>
            <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={pages} onChange={(ev) => setPages(ev.target.checked)} />PDF: แนบใบแจ้งผลรายคน (คนละ 1 หน้า)</label>
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Excel มี 7 ชีต: สรุปผู้บริหาร · รายหน่วยงาน · รายส่วน · รายบุคคล · คะแนนหัก · หัวข้อที่ต้องพัฒนา · ผู้ประเมิน (กรองข้อมูลในแต่ละชีตได้)</div>
        </div>
      </Card>

      {!list.length ? <Card pad><div className="muted">เลือก{mode === "dept" ? "หน่วยงาน" : mode === "sec" ? "ส่วน" : "พนักงาน"}อย่างน้อย 1 รายการ</div></Card> : <>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14 }}>
          <Stat icon="users" label="ต้องประเมิน" value={st.n} sub={"ส่งแล้ว " + st.sent + " · อนุมัติ " + st.appr} />
          <Stat icon="checkCircle" label="ให้คะแนนครบ" value={st.scored} tone="#0d9488" soft="#e2f4f2" sub={(st.n ? Math.round(st.scored / st.n * 100) : 0) + "% ของทั้งหมด"} />
          <Stat icon="award" label="คะแนนเฉลี่ย" value={st.avg == null ? "—" : st.avg.toFixed(1)} tone="#16a34a" soft="#e7f6ec" sub={st.scored ? "ต่ำสุด " + st.min.toFixed(1) + " · สูงสุด " + st.max.toFixed(1) : "ยังไม่มีคะแนน"} />
          {money && <Stat icon="trend" label="โบนัสรวมตามเกณฑ์" value={st.bonus.toFixed(2)} unit="เดือน" tone="#e08a00" soft="#fdf1dc" sub="ยังไม่คูณเงินเดือน" />}
        </div>
        <Card>
          <CardHead title="การกระจายเกรด" sub={st.scored + " คนที่นับคะแนน"} />
          <div className="row wrap" style={{ gap: 10, padding: "0 20px 18px" }}>
            {bands.map((b) => (
              <div key={b[1]} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "10px 14px", minWidth: 96 }}>
                <AnnGrade g={b[1]} /><div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{st.gr[b[1]] || 0}</div>
                <div className="muted" style={{ fontSize: 11.5 }}>{st.scored ? Math.round((st.gr[b[1]] || 0) / st.scored * 100) : 0}% · {b[3]}</div>
              </div>))}
          </div>
        </Card>
        <Card>
          <CardHead title="ข้อสังเกตและข้อเสนอแนะ (วิเคราะห์อัตโนมัติ)" sub="ระบบคิดจากข้อมูลในขอบเขตที่เลือก — ใส่ในรายงาน PDF และชีตสรุปผู้บริหารของ Excel ให้ด้วย" />
          <div style={{ padding: "0 20px 16px", display: "grid", gap: 8 }}>
            {ins.map(([lv, t], i) => { const c = ANN_INS_STYLE[lv]; return (
              <div key={i} className="row" style={{ gap: 10, alignItems: "flex-start", fontSize: 13.5 }}>
                <span style={{ flex: "0 0 22px", height: 22, borderRadius: 6, display: "grid", placeItems: "center", fontWeight: 700, color: c[0], background: c[1] }}>{c[2]}</span><span>{t}</span>
              </div>); })}
          </div>
        </Card>
        <Card>
          <CardHead title="สรุปรายหน่วยงาน / รายส่วน" />
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>หน่วยงาน › ส่วน</th>{gH.map((h) => <th key={h} className="num">{h}</th>)}</tr></thead>
            <tbody>{byDept.map(({ k, s }) => (
              <React.Fragment key={k}>
                <tr style={{ background: "var(--bg-2, #f6f8fb)" }}><td><b>{k}</b></td>{gVals(s).map((v, i) => <td key={i} className="num"><b>{v == null ? "—" : v}</b></td>)}</tr>
                {bySec.filter((x) => x.k.startsWith(k + " › ")).length > 1 && bySec.filter((x) => x.k.startsWith(k + " › ")).map((x) => (
                  <tr key={x.k}><td style={{ paddingLeft: 28 }}>{x.k.split(" › ")[1]}</td>{gVals(x.s).map((v, i) => <td key={i} className="num">{v == null ? "—" : v}</td>)}</tr>))}
              </React.Fragment>))}</tbody>
          </table></div>
        </Card>
      </>}
    </>
  );
}

/* กรอบเนื้อหาแบบ Prosoft: แถบหัวสีเทาอ่อน + เนื้อหา */
function AnnPanel({ title, sub, right, children, pad }) {
  return (
    <div className="hcm-panel">
      <div className="hcm-panel-h"><div><b>{title}</b>{sub && <span>{sub}</span>}</div>{right}</div>
      <div className={pad === false ? "" : "hcm-panel-b"}>{children}</div>
    </div>
  );
}

/* ---------- หน้าแรก (Home): สรุปผล + เอกสารรอดำเนินการ ---------- */
function AnnualHome({ rows, cycle, onOpen, go, cyc }) {
  const hr = annIsHR();
  const el = rows.filter((r) => r.eligible);
  const graded = el.filter((r) => r.grade);
  const avg = (f) => graded.length ? graded.reduce((s, r) => s + f(r), 0) / graded.length : null;
  const avgTotal = avg((r) => Number(r.total));
  const avgPerf = avg((r) => 0.9 * Number(r.perf_pct || 0));
  const avgAtt = avg((r) => Number(r.attendance_points || 0));
  const avgWarn = avg((r) => Number(r.warning_points || 0));
  const g = avgTotal == null ? null : window.bandOf(avgTotal);
  const todo = el.filter((r) => annTodoStatus(r.status) && (hr ? annHrMustFill(r) : annCanEval(r)));
  const wait = el.filter((r) => hr ? annWaitStatus(r.status) : annWaitMe(r));
  const docs = (hr || wait.length ? [...wait, ...todo] : [...todo.filter((r) => r.status === "returned"), ...todo.filter((r) => r.status !== "returned")]).slice(0, 8);
  const scope = hr ? "ทั้งองค์กร" : ([...new Set(el.map((r) => r.dept_name))].join(", ") || "หน่วยงานของคุณ");
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const dates = [["เปิดรับประเมิน", cycle.open_from], ["ปิดรับประเมิน", cycle.open_to], ["ผลงานถึงวันที่", cycle.period_end], ["จ่ายโบนัส", cycle.bonus_pay], ["เงินเดือนใหม่มีผล", cycle.raise_effective]]
    .filter((d) => d[1]).sort((a, b) => a[1].localeCompare(b[1]));
  const cnt = (f) => el.filter(f).length;
  return (
    <>
      <div className="hcm-quote">
        <span>“ ประเมินอย่างเป็นธรรม โปร่งใส ตรวจสอบได้ — เพื่อการเติบโตไปด้วยกัน ”</span>
        <div className="row wrap" style={{ gap: 8 }}><AnnCyclePick cycle={cycle} cyc={cyc} /><AnnualCycleBadge cycle={cycle} /></div>
      </div>
      <AnnTrialNote cycle={cycle} />
      {!hr && (cycle.config || {}).dept_item_edit_until && today <= cycle.config.dept_item_edit_until && el.length > 0 && (
        <div className="card card-pad" style={{ borderLeft: "4px solid #e08a00", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 300px", fontSize: 14 }}><b>กรุณาตรวจข้อมูลการประเมินของหน่วยงาน</b> — รายชื่อ JD ผู้ประเมิน และหัวข้อประเมิน แก้หัวข้อได้ถึง {annDate(cycle.config.dept_item_edit_until)} แล้วกดยืนยันหรือแจ้ง HR</div>
          <button className="btn btn-pri btn-sm" onClick={() => go("deptcheck")}>ไปตรวจข้อมูล</button>
        </div>)}
      <div className="hcm-home-grid">
        <AnnPanel title="สรุปผลการประเมิน" sub={cycle.name + " · " + scope}>
          <div className="hcm-sum">
            <div className="hcm-sum-grade">
              <div className="muted" style={{ fontSize: 12.5 }}>ณ รอบ {cycle.year_th || cycle.id}</div>
              <div className="g" style={{ color: g ? g.color : "var(--text-3)" }}>{g ? "เกรด " + g.key : "ยังไม่มีผล"}</div>
              <Icon name="trophy" size={46} color={g ? "#e8a317" : "#cbd5e1"} />
              <div className="t">{avgTotal == null ? "—" : avgTotal.toFixed(2) + " %"}</div>
              <div className="muted" style={{ fontSize: 12 }}>คะแนนรวมเฉลี่ย (100%)</div>
            </div>
            <div className="hcm-sum-side">
              {[["dashboard", "#2563eb", avgPerf, "ผลงานเฉลี่ย (เต็ม 90)"], ["clock", "#0d9488", avgAtt, "การมาทำงานเฉลี่ย (เต็ม 10)"], ["alert", "#e11d48", avgWarn, "หักใบเตือนเฉลี่ย"]].map(([ic, c, v, l]) => (
                <div key={l} className="hcm-sum-item">
                  <span className="ic" style={{ background: c + "18", color: c }}><Icon name={ic} size={22} /></span>
                  <div><div className="v" style={{ color: c }}>{v == null ? "—" : v.toFixed(2)}</div><div className="muted" style={{ fontSize: 12 }}>{l}</div></div>
                </div>
              ))}
              <div className="muted" style={{ fontSize: 12.5 }}>ให้คะแนนครบแล้ว <b>{graded.length}</b> จาก {el.length} คน</div>
            </div>
          </div>
        </AnnPanel>
        <AnnPanel title={hr ? "เอกสารรออนุมัติ / รอ HR กรอก" : "เอกสารรอประเมิน"} sub={(hr ? wait.length + " ใบรออนุมัติ · " : "") + todo.length + " ใบรอให้คะแนน"}
          right={<button className="btn btn-ghost btn-sm" onClick={() => go(hr ? "approve" : "todo")}>ดูทั้งหมด</button>} pad={false}>
          <div className="hcm-docs">
            {docs.map((r) => (
              <button key={r.assignment_id} className="hcm-doc" onClick={() => onOpen(r.assignment_id)}>
                <span className="av">{(r.name || "?").replace(/^(นาย|นางสาว|นาง)\s*/, "").trim()[0]}</span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <b>ชื่อพนักงาน : {r.name}</b>
                  <span className="muted">{r.doc_no} · {r.position} · {r.dept_name}</span>
                </span>
                <AnnStatus s={r.status} />
              </button>
            ))}
            {!docs.length && <div className="muted" style={{ padding: 22, textAlign: "center", fontSize: 13 }}>ไม่มีเอกสารค้าง</div>}
          </div>
        </AnnPanel>
      </div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14 }}>
        <Stat icon="users" label="พนักงานที่ต้องประเมิน" value={el.length} />
        <Stat icon="clock" label="ยังไม่ส่ง" value={cnt((r) => annTodoStatus(r.status))} tone="#e08a00" soft="#fdf1dc" />
        <Stat icon="checkCircle" label="รออนุมัติ" value={wait.length} tone="#0d9488" soft="#e2f4f2" />
        <Stat icon="award" label="อนุมัติแล้ว" value={cnt((r) => r.status === "approved")} tone="#16a34a" soft="#e7f6ec" />
      </div>
      <AnnPanel title="กำหนดการรอบประเมิน" sub="วันที่สำคัญของรอบนี้">
        <div className="hcm-timeline">
          {dates.map(([l, d]) => (
            <div key={l} className={"hcm-tl" + (d <= today ? " past" : "")}><span className="dot" /><b>{annDate(d)}</b><span>{l}</span></div>
          ))}
        </div>
      </AnnPanel>
    </>
  );
}
function AnnualCycleBadge({ cycle }) {
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const open = cycle.status === "open" && today >= cycle.open_from && today <= cycle.open_to;
  const tr = annTrial(cycle);
  if (!open && tr.mine) return <Badge cls="b-amber" dot>ทดลองประเมิน ถึง {annDate(tr.until)}</Badge>;
  return <Badge cls={open ? "b-green" : "b-gray"} dot>{open ? "เปิดรับประเมินถึง " + annDate(cycle.open_to) : cycle.status === "draft" ? "ยังไม่เปิดรับ (เปิด " + annDate(cycle.open_from) + ")" : today < cycle.open_from ? "เปิดรับ " + annDate(cycle.open_from) : "ปิดรับประเมินแล้ว"}</Badge>;
}

/* ---------- ขั้นตอนการประเมิน (แผนภาพแบบหน้า Performance Management) ---------- */
function AnnualFlow({ rows, go }) {
  const hr = annIsHR();
  const el = rows.filter((r) => r.eligible);
  const n = (f) => el.filter(f).length;
  const Node = ({ ic, c, t, s, p, k }) => (
    <button className="flow-node" disabled={!p} onClick={() => p && go(p)}>
      <span className="ic" style={{ background: c + "1a", color: c }}><Icon name={ic} size={26} /></span>
      <b>{t}</b><span className="muted">{s}</span>
      {k > 0 && <span className="flow-k" style={{ background: c }}>{k}</span>}
    </button>
  );
  const main = [
    { ic: "settings", c: "#64748b", t: "ตั้งค่ารอบ & รายชื่อ", s: "ระดับ · JD · ผู้ประเมิน", p: hr ? "hub" : null },
    { ic: "eval", c: "#2563eb", t: "หน่วยงานประเมินตาม JD", s: "ให้ระดับ 1–5 ทุกข้อ", p: hr ? "forms" : "todo", k: n((r) => annTodoStatus(r.status)) },
    { ic: "checkCircle", c: "#0d9488", t: "ส่งใบ / ผู้จัดการทบทวน", s: "ตีกลับให้แก้ได้", p: "approve", k: n((r) => r.status === "submitted") },
    { ic: "award", c: "#16a34a", t: "HR อนุมัติ", s: "รายใบหรือเป็นชุด", p: "approve", k: n((r) => r.status === "reviewed") },
    { ic: "sliders", c: "#c2410c", t: "ปรับผล (Calibration)", s: "ปรับเกรดพร้อมเหตุผล", p: hr ? "calib" : null, k: n((r) => r.adjusted) },
    { ic: "trophy", c: "#7c3aed", t: "สรุปผลการประเมิน", s: "เกรด · โบนัส · ขึ้นเงินเดือน", p: "overview", k: n((r) => r.status === "approved") },
    { ic: "file", c: "#0f766e", t: "แจ้งผล & ส่ง Bplus", s: "ใบแจ้งผลรายคน · CSV", p: hr ? "reports-inform" : null },
  ];
  return (
    <>
      <AnnPanel title="ขั้นตอนการประเมินผลประจำปี" sub="กดที่กล่องเพื่อไปยังหน้านั้น · ตัวเลข = จำนวนใบที่อยู่ในขั้นนั้นตอนนี้">
        <div className="flow">
          {main.map((x, i) => <React.Fragment key={x.t}>{i > 0 && <span className="flow-arrow">→</span>}<Node {...x} /></React.Fragment>)}
        </div>
        <div className="flow flow-sub">
          <span className="flow-lab">ข้อมูลประกอบ</span>
          <Node ic="clock" c="#e08a00" t="ตอกบัตร + ใบเตือน" s="นำเข้าใน HR Core" p={hr ? "deduct" : null} />
          <span className="flow-arrow">→</span>
          <Node ic="alert" c="#e11d48" t="คะแนนหัก" s="มาทำงาน 10 − ใบเตือน" p={hr ? "deduct" : null} k={n((r) => Number(r.attendance_points) < 10 || Number(r.warning_points) > 0)} />
          <span className="flow-arrow">↗</span>
          <span className="muted" style={{ fontSize: 12.5 }}>รวมเข้าคะแนนรวมอัตโนมัติ</span>
        </div>
      </AnnPanel>
      <AnnPanel title="วิธีคิดคะแนน">
        <div style={{ fontSize: 13.5, lineHeight: 1.8 }}>
          <b>คะแนนรวม = ผลงาน (เต็ม 90) + การมาทำงาน (เต็ม 10) − หักใบเตือน</b><br />
          ผลงาน = ส่วน A รายละเอียดงาน (JD) + B การบริหารจัดการงานและบุคลากร + C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น ถ่วงน้ำหนักตามระดับตำแหน่ง · ระดับ 3 ทุกข้อ = 70% (ตามมาตรฐาน) · ระดับ 5 = 100%<br />
          เกรด: {(window.PERF_BANDS || window.BANDS_DEFAULT).map((b) => b[1] + " ≥ " + b[0]).join(" · ")}
        </div>
      </AnnPanel>
    </>
  );
}

/* ---------- ตั้งค่าระบบ (Setup) — ไอคอนแยกหมวด ---------- */
function AnnualSetupHub({ rowsAll, go, goRoute }) {
  const nEx = rowsAll.filter((r) => r.excluded).length;
  const nNoJd = rowsAll.filter((r) => !r.excluded && r.eligible && !r.jd_id).length;
  const groups = [
    ["รอบประเมิน", [["calendar", "#2563eb", "รอบประเมิน & เกณฑ์", () => go("cycle")], ["users", "#0d9488", "รายชื่อ & ผู้ประเมิน", () => go("setup"), nNoJd ? nNoJd + " ไม่มี JD" : null], ["layers", "#2f6db5", "สายการประเมิน", () => go("lines")],
      ["x", "#e11d48", "ไม่ต้องประเมิน", () => go("exclude"), nEx ? nEx + " คน" : null], ["list", "#7c3aed", "หัวข้อประเมิน (JD)", () => go("items")], ["alert", "#e08a00", "คะแนนหัก", () => go("deduct")]]],
    ["องค์กร & ข้อมูลพนักงาน", [["jd", "#2563eb", "จัดการ JD", () => goRoute("jd")], ["employee", "#0d9488", "รายชื่อพนักงาน", () => goRoute("employee")],
      ["layers", "#64748b", "จัดการข้อมูล", () => goRoute("manage")], ["settings", "#334155", "ตั้งค่าระบบ", () => goRoute("settings")]]],
    ["รายงาน", [["file", "#0f766e", "รายงานทั้งหมด", () => go("reports")], ["award", "#16a34a", "สรุปผลการประเมิน", () => go("overview")], ["sliders", "#c2410c", "ปรับผล (Calibration)", () => go("calib")]]],
  ];
  return groups.map(([t, items]) => (
    <AnnPanel key={t} title={t}>
      <div className="hub">
        {items.map(([ic, c, l, fn, note]) => (
          <button key={l} className="hub-tile" onClick={fn}>
            <span className="ic" style={{ background: c + "18", color: c }}><Icon name={ic} size={30} /></span>
            <span>{l}</span>{note && <span className="hub-note">{note}</span>}
          </button>
        ))}
      </div>
    </AnnPanel>
  ));
}

/* ---------- ปรับผล (Calibration): เทียบเกรดที่ระบบคิดกับเกรดที่ใช้จริง ---------- */
function AnnualCalib({ rows, cycle, onOpen }) {
  const [dept, setDept] = useAnnS("all");
  const [onlyAdj, setOnlyAdj] = useAnnS(false);
  const bands = (cycle.config && cycle.config.bands) || [];
  const done = rows.filter((r) => r.eligible && r.complete);
  const el = done.filter((r) => dept === "all" || (r.dept_name || r.dept) === dept);
  const list = el.filter((r) => !onlyAdj || r.adjusted).sort((a, b) => Number(b.total) - Number(a.total));
  const depts = [...new Set(done.map((r) => r.dept_name || r.dept))];
  return (
    <>
      <AnnPanel title="การกระจายเกรด: ระบบคิด เทียบกับ หลังปรับผล" sub={el.length + " คนที่ให้คะแนนครบ" + (dept !== "all" ? " · " + dept : "")}>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th></th>{bands.map((b) => <th key={b[1]} className="num"><AnnGrade g={b[1]} /></th>)}</tr></thead>
          <tbody>
            <tr><td>ระบบคิด</td>{bands.map((b) => <td key={b[1]} className="num">{el.filter((r) => r.calc_grade === b[1]).length || ""}</td>)}</tr>
            <tr><td><b>หลังปรับผล (ใช้จริง)</b></td>{bands.map((b) => <td key={b[1]} className="num"><b>{el.filter((r) => r.grade === b[1]).length || ""}</b></td>)}</tr>
            <tr><td className="muted">สัดส่วน</td>{bands.map((b) => <td key={b[1]} className="num muted">{el.length ? Math.round(el.filter((r) => r.grade === b[1]).length / el.length * 100) + "%" : ""}</td>)}</tr>
          </tbody>
        </table></div>
      </AnnPanel>
      <AnnPanel title={"รายชื่อ " + list.length + " คน"} sub="เรียงคะแนนมาก → น้อย · กดเปิดใบเพื่อปรับผล (ต้องใส่เหตุผลทุกครั้ง)"
        right={<div className="row wrap" style={{ gap: 10 }}>
          <select className="select" style={{ width: 200 }} value={dept} onChange={(e) => setDept(e.target.value)}><option value="all">ทุกหน่วยงาน</option>{depts.map((d) => <option key={d} value={d}>{d}</option>)}</select>
          <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={onlyAdj} onChange={(e) => setOnlyAdj(e.target.checked)} />เฉพาะที่ปรับแล้ว</label>
        </div>} pad={false}>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>เลขที่</th><th>พนักงาน</th><th>หน่วยงาน</th><th>สถานะ</th><th className="num">ระบบคิด</th><th>เกรดระบบ</th><th className="num">ใช้จริง</th><th>เกรด</th><th>เหตุผลการปรับ</th><th></th></tr></thead>
          <tbody>{list.map((r) => (
            <tr key={r.assignment_id}>
              <td className="mono" style={{ fontSize: 12 }}>{r.doc_no}</td>
              <td><b>{r.name}</b><div className="muted" style={{ fontSize: 12 }}>{r.position}</div></td>
              <td style={{ fontSize: 13 }}>{r.dept_name}</td><td><AnnStatus s={r.status} /></td>
              <td className="num">{annFmt(r.calc_total)}</td><td><AnnGrade g={r.calc_grade} /></td>
              <td className="num"><AnnTotal r={r} /></td><td><AnnGrade g={r.grade} /></td>
              <td style={{ fontSize: 12.5 }}>{r.adjusted ? r.adj_reason : ""}</td>
              <td><button className="btn btn-soft btn-sm" onClick={() => onOpen(r.assignment_id)}>เปิด / ปรับ</button></td>
            </tr>))}
            {!list.length && <tr><td colSpan={10} className="muted" style={{ textAlign: "center", padding: 26 }}>{onlyAdj ? "ยังไม่มีการปรับผล" : "ยังไม่มีใบที่ให้คะแนนครบ"}</td></tr>}
          </tbody>
        </table></div>
      </AnnPanel>
    </>
  );
}

/* ---------- HR: โหมดทดลองประเมินรายหน่วยงาน (ก่อนเปิดรอบจริง) ---------- */
function AnnTrialSettings({ cycle, reload }) {
  const t = (cycle.config && cycle.config.trial) || {};
  const [depts, setDepts] = useAnnS(t.depts || []);
  const [until, setUntil] = useAnnS(t.until || "");
  const [busy, setBusy] = useAnnS(false);
  const all = (window.DEPARTMENTS || []).filter((d) => d.id !== "mgmt");
  const tr = annTrial(cycle);
  const saveCfg = async (trial) => {
    setBusy(true);
    // อ่าน config ล่าสุดก่อน แล้วแก้เฉพาะ trial — ไม่ทับเกณฑ์อื่นในรอบ
    const { data, error } = await window.sb.from("perf_cycles").select("config").eq("id", cycle.id).single();
    if (error) { setBusy(false); toast(error.message, "x"); return; }
    const cfg = { ...(data.config || {}) };
    if (trial) cfg.trial = trial; else delete cfg.trial;
    const { error: e2 } = await window.sb.from("perf_cycles").update({ config: cfg, updated_at: new Date().toISOString() }).eq("id", cycle.id);
    setBusy(false);
    if (e2) { toast(e2.message, "x"); return; }
    toast(trial ? "เปิดทดลองแล้ว" : "ปิดโหมดทดลองแล้ว", "check"); reload();
  };
  const start = () => {
    if (!depts.length || !until) { toast("เลือกหน่วยงานและวันสิ้นสุดก่อน", "x"); return; }
    if (until >= cycle.open_from) { toast("วันสิ้นสุดทดลองต้องก่อนวันเปิดจริง " + annDate(cycle.open_from), "x"); return; }
    saveCfg({ depts, until });
  };
  const reset = async (d) => {
    if (!window.confirm("ล้างข้อมูลทดลองของ " + (window.deptName ? window.deptName(d) : d) + "?\nคะแนน ความเห็น การส่ง/อนุมัติ และประวัติของทุกใบในหน่วยงานนี้จะถูกลบ ใบกลับเป็น \"ยังไม่เริ่ม\" (ย้อนกลับไม่ได้)")) return;
    setBusy(true);
    try { const r = await annRpc("perf_trial_reset", { p_cycle: cycle.id, p_dept: d }); toast("ล้างแล้ว " + r.forms + " ใบ", "check"); reload(); }
    catch (e) { toast(e.message, "x"); } finally { setBusy(false); }
  };
  return (
    <Card>
      <CardHead title="ทดลองประเมิน (ก่อนเปิดรอบจริง)" sub={tr.on ? "เปิดทดลองอยู่: " + tr.names + " ถึง " + annDate(tr.until) : "ปิดอยู่ — เลือกหน่วยงานที่จะให้ลองใช้ระบบจริง"} />
      <div className="card-pad">
        <div className="row wrap" style={{ gap: 14 }}>
          {all.map((d) => (
            <label key={d.id} className="row" style={{ gap: 6, fontSize: 13.5 }}>
              <input type="checkbox" checked={depts.includes(d.id)} onChange={(e) => setDepts(e.target.checked ? [...depts, d.id] : depts.filter((x) => x !== d.id))} />{d.name}
            </label>
          ))}
        </div>
        <div className="row wrap" style={{ gap: 10, marginTop: 14, alignItems: "flex-end" }}>
          <div className="field" style={{ width: 190 }}><label>ทดลองได้ถึงวันที่</label><input className="input" type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></div>
          <button className="btn btn-pri" disabled={busy} onClick={start}><Icon name="check" size={15} />{tr.on ? "บันทึก" : "เปิดทดลอง"}</button>
          {(t.depts || []).length > 0 && <button className="btn btn-ghost" disabled={busy} onClick={() => saveCfg(null)}>ปิดโหมดทดลอง</button>}
        </div>
        {(t.depts || []).length > 0 && (
          <div className="row wrap" style={{ gap: 8, marginTop: 14 }}>
            <span className="muted" style={{ fontSize: 13 }}>ล้างข้อมูลทดลอง:</span>
            {(t.depts || []).map((d) => <button key={d} className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} disabled={busy} onClick={() => reset(d)}>{window.deptName ? window.deptName(d) : d}</button>)}
          </div>
        )}
        <div className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>บัญชีของหน่วยงานที่เลือกให้คะแนน/ส่งใบได้ทันทีจนถึงวันที่กำหนด หน่วยงานอื่นยังปิดอยู่ ·
          ใบที่ส่งแล้วจะล็อกหัวข้อ JD นั้น (เพิ่ม/ลบหัวข้อไม่ได้) จนกว่าจะล้างข้อมูลทดลอง · <b>ก่อนเปิดรอบจริงต้องกด "ล้างข้อมูลทดลอง" ทุกหน่วยงาน</b></div>
      </div>
    </Card>
  );
}

/* ---------- HR: เกณฑ์ของรอบ (น้ำหนักตามระดับตำแหน่ง · ช่วงเกรด/โบนัส · ขึ้นเงินเดือน) แก้ได้ ---------- */
function AnnCriteria({ cycle, rows, reload }) {
  const cfg = cycle.config || {};
  const [w, setW] = useAnnS(JSON.parse(JSON.stringify(cfg.weights || {})));
  const [bands, setBands] = useAnnS(JSON.parse(JSON.stringify(cfg.bands || [])));
  const [raise, setRaise] = useAnnS(cfg.raise_pct ?? 0);
  const [busy, setBusy] = useAnnS(false);
  const isAdmin = (window.CURRENT_USER || {}).role === "admin"; // สัดส่วน A/B/C แก้ได้เฉพาะ admin (trigger perf_cycles_weights_guard)
  const sent = (rows || []).filter((r) => !annTodoStatus(r.status)).length;
  const setWv = (lv, k, v) => setW({ ...w, [lv]: { ...w[lv], [k]: Number(v) } });
  const setB = (i, j, v) => setBands(bands.map((b, x) => x === i ? b.map((y, z) => z === j ? (j === 1 || j === 3 ? v : Number(v)) : y) : b));
  const save = async () => {
    const badW = Object.entries(w).filter(([, v]) => ["A", "B", "C"].some((k) => !(v[k] >= 0)) || (v.A || 0) + (v.B || 0) + (v.C || 0) !== 100).map(([k]) => ANN_LEVEL[k] || k);
    if (badW.length) { toast("น้ำหนักต้องรวมได้ 100 และไม่ติดลบ: " + badW.join(", "), "x"); return; }
    const badB = bands.some((b, i) => !(b[2] >= 0) || (i > 0 && !(b[0] < bands[i - 1][0]))) || (bands.length && bands[bands.length - 1][0] !== 0);
    if (badB) { toast("ช่วงเกรด: คะแนนขั้นต่ำต้องเรียงจากมากไปน้อย เกรดสุดท้ายต้องเป็น 0 และโบนัสไม่ติดลบ", "x"); return; }
    if (!window.confirm((sent ? "มีใบที่ส่งแล้ว " + sent + " ใบ — คะแนน/เกรด/โบนัสของทุกใบจะคิดใหม่ตามเกณฑ์นี้ทันที\n" : "") + "บันทึกเกณฑ์ของ " + cycle.name + "?")) return;
    setBusy(true);
    // อ่าน config ล่าสุดก่อน แก้เฉพาะ 3 ค่านี้ ไม่ทับค่าอื่น (เช่น โหมดทดลอง คะแนนหัก)
    const { data, error } = await window.sb.from("perf_cycles").select("config").eq("id", cycle.id).single();
    if (error) { setBusy(false); toast(error.message, "x"); return; }
    const { error: e2 } = await window.sb.from("perf_cycles").update({ config: { ...data.config, weights: isAdmin ? w : data.config.weights, bands, raise_pct: Number(raise) }, updated_at: new Date().toISOString() }).eq("id", cycle.id);
    setBusy(false);
    if (e2) { toast(e2.message, "x"); return; }
    toast("บันทึกเกณฑ์แล้ว — หน้าอื่นจะใช้เกณฑ์ใหม่หลังรีเฟรชหน้าเว็บ", "check"); reload();
  };
  const N = (v, on, wd, ro) => <input className="input" type="number" disabled={!!ro} style={{ width: wd || 80, padding: "5px 8px" }} value={v} onChange={(e) => on(e.target.value)} />;
  return (
    <Card>
      <CardHead title="เกณฑ์ของรอบนี้" sub={(isAdmin ? "สัดส่วนแก้ได้เฉพาะผู้ดูแลระบบ (admin)" : "สัดส่วน A/B/C ล็อกไว้ — แก้ได้เฉพาะผู้ดูแลระบบ (admin)") + " · ปี 2569 ทุกระดับใช้ 50/30/20 · ต้องรวม 100 · ใส่ 0 = ไม่ประเมินส่วนนั้น"} />
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>ระดับตำแหน่ง</th><th>A รายละเอียดงาน (JD) (%)</th><th>B การบริหารจัดการงานและบุคลากร (%)</th><th>C ระเบียบพื้นฐานและการทำงานร่วมกับผู้อื่น (%)</th><th>รวม</th></tr></thead>
        <tbody>{Object.entries(w).map(([k, v]) => { const t = (v.A || 0) + (v.B || 0) + (v.C || 0); return (
          <tr key={k}><td>{ANN_LEVEL[k] || k}</td>{["A", "B", "C"].map((s) => <td key={s}>{N(v[s], (x) => setWv(k, s, x), null, !isAdmin)}</td>)}
            <td className="num" style={{ color: t === 100 ? "var(--green)" : "var(--red)", fontWeight: 700 }}>{t}</td></tr>); })}</tbody>
      </table></div>
      <div className="tbl-wrap" style={{ marginTop: 8 }}><table className="tbl">
        <thead><tr><th>คะแนนรวมขั้นต่ำ</th><th>เกรด</th><th>ความหมาย</th><th>โบนัส (เดือน)</th></tr></thead>
        <tbody>{bands.map((b, i) => (
          <tr key={i}><td>{N(b[0], (x) => setB(i, 0, x))}</td><td><AnnGrade g={b[1]} /></td>
            <td><input className="input" style={{ padding: "5px 8px" }} value={b[3]} onChange={(e) => setB(i, 3, e.target.value)} /></td><td>{N(b[2], (x) => setB(i, 2, x))}</td></tr>))}</tbody>
      </table></div>
      <div className="row wrap" style={{ gap: 12, padding: "12px 20px 16px", alignItems: "center" }}>
        <span style={{ fontSize: 13.5 }}>ขึ้นเงินเดือน (%) ทุกเกรด ยกเว้น F และอายุงานไม่ถึง 1 ปี</span>{N(raise, setRaise)}
        <div style={{ flex: 1 }} />
        <button className="btn btn-pri" disabled={busy} onClick={save}><Icon name="check" size={15} />บันทึกเกณฑ์</button>
      </div>
      <div className="muted" style={{ fontSize: 12.5, padding: "0 20px 16px" }}>คะแนนรวม = ผลงาน 90 + การมาทำงาน 10 − ใบเตือน · ผลงานคิดจากระดับ 1–5 (ระดับ 3 = 70%) ถ่วงตามน้ำหนักข้างบน · คะแนนหักการมาทำงาน/ใบเตือนแก้ได้ที่ ตั้งค่าระบบ › คะแนนหัก</div>
    </Card>
  );
}

/* ---------- HR: สร้างรอบประเมินใหม่ (กี่รอบต่อปีก็ได้ · ปีปฏิทินหรือปีงบประมาณ) ---------- */
function AnnNewCycle({ cycle, cyc }) {
  const [open, setOpen] = useAnnS(false);
  const [busy, setBusy] = useAnnS(false);
  const y = (cycle.year_th || 2569) + 1, ce = y - 543;
  const [f, setF] = useAnnS({ id: String(y), name: "ประเมินผลประจำปี " + y, year_th: y, period_start: ce + "-01-01", period_end: ce + "-11-30",
    open_from: ce + "-11-24", open_to: ce + "-12-15", eligible_cutoff: ce + "-11-30", bonus_pay: ce + "-12-28", raise_effective: (ce + 1) + "-01-01", new_salary_pay: (ce + 1) + "-01-28" });
  const set = (k, v) => setF({ ...f, [k]: v });
  const create = async () => {
    if (!/^[\w-]+$/.test(f.id)) { toast("รหัสรอบใช้ตัวเลข/อักษรอังกฤษ/ขีด เช่น 2570 หรือ 2570-H1", "x"); return; }
    if ((cyc.cycles || []).some((c) => c.id === f.id)) { toast("มีรอบรหัส " + f.id + " แล้ว", "x"); return; }
    if (f.period_start > f.period_end || f.open_from > f.open_to) { toast("วันที่เริ่มต้องไม่หลังวันที่สิ้นสุด", "x"); return; }
    if (!window.confirm("สร้างรอบ \"" + f.name + "\" แล้วสร้างใบประเมินให้พนักงานทุกคน?\nเกณฑ์คัดลอกจาก " + cycle.name + " (แก้ทีหลังได้) · สถานะเริ่มเป็น \"ร่าง\"")) return;
    setBusy(true);
    try {
      const cfg = { ...(cycle.config || {}) }; delete cfg.trial;
      const { error } = await window.sb.from("perf_cycles").insert({ ...f, year_th: Number(f.year_th), status: "draft", config: cfg });
      if (error) throw new Error(error.message);
      const d = await annRpc("perf_generate", { p_cycle: f.id, p_refresh: false });
      toast("สร้างรอบแล้ว · ใบประเมิน " + d.created + " ใบ", "check"); setOpen(false); cyc.pick(f.id);
    } catch (e) { toast(e.message, "x"); } finally { setBusy(false); }
  };
  const D = (k, l) => <div className="field"><label>{l}</label><input className="input" type="date" value={f[k]} onChange={(e) => set(k, e.target.value)} /></div>;
  return (
    <Card>
      <CardHead title="รอบประเมินทั้งหมด" sub={(cyc.cycles || []).length + " รอบ · เลือกรอบที่จะดูได้จากกล่องเลือกรอบด้านบน"}
        right={<button className="btn btn-soft btn-sm" onClick={() => setOpen(!open)}><Icon name="plus" size={14} />สร้างรอบใหม่</button>} />
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>รหัส</th><th>ชื่อรอบ</th><th>ช่วงผลงาน</th><th>เปิดรับประเมิน</th><th>สถานะ</th></tr></thead>
        <tbody>{(cyc.cycles || []).map((c) => (
          <tr key={c.id} style={{ cursor: "pointer", background: c.id === cycle.id ? "var(--accent-soft)" : undefined }} onClick={() => cyc.pick(c.id)}>
            <td className="mono">{c.id}</td><td><b>{c.name}</b></td><td style={{ fontSize: 13 }}>{annDate(c.period_start)} – {annDate(c.period_end)}</td>
            <td style={{ fontSize: 13 }}>{annDate(c.open_from)} – {annDate(c.open_to)}</td>
            <td>{{ draft: "ร่าง", open: "เปิดรับ", closed: "ปิดรับ", final: "สรุปผลแล้ว" }[c.status] || c.status}</td></tr>))}</tbody>
      </table></div>
      {open && (
        <div className="card-pad" style={{ borderTop: "1px solid var(--border)" }}>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
            <div className="field"><label>รหัสรอบ (เช่น 2570, 2570-H1)</label><input className="input" value={f.id} onChange={(e) => set("id", e.target.value.trim())} /></div>
            <div className="field" style={{ gridColumn: "span 2" }}><label>ชื่อรอบ</label><input className="input" value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
            <div className="field"><label>ปี (พ.ศ.)</label><input className="input" type="number" value={f.year_th} onChange={(e) => set("year_th", e.target.value)} /></div>
            {D("period_start", "ผลงานตั้งแต่")}{D("period_end", "ผลงานถึง")}{D("open_from", "เปิดรับประเมิน")}{D("open_to", "ปิดรับประเมิน")}
            {D("eligible_cutoff", "ต้องพ้นทดลองงาน ณ")}{D("bonus_pay", "จ่ายโบนัส")}{D("raise_effective", "เงินเดือนใหม่มีผล")}{D("new_salary_pay", "จ่ายเงินเดือนใหม่ครั้งแรก")}
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}><button className="btn btn-pri" disabled={busy} onClick={create}><Icon name="plus" size={15} />สร้างรอบและใบประเมิน</button></div>
          <div className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>ช่วงผลงานกำหนดเองได้ — ปีปฏิทิน (ม.ค.–ธ.ค.) ปีงบประมาณ หรือครึ่งปีก็ได้ · ใบประเมินใช้ JD/ผู้ประเมินปัจจุบันของพนักงาน · คนที่ติ๊ก "ไม่ต้องประเมิน" จะไม่อยู่ในรอบ</div>
        </div>
      )}
    </Card>
  );
}

/* ---------- HR: สายการประเมิน (แบบ Bplus) — ผู้ประเมินคนที่ 1 · คนที่ 2 · ลากชื่อย้ายสาย ---------- */
function AnnualLines({ cycle, rowsAll, reload }) {
  const [lines, setLines] = useAnnS(null);
  const [mem, setMem] = useAnnS({});          // employee_id → line_id
  const [accts, setAccts] = useAnnS({});      // employee_id → อีเมลบัญชี (ลงทะเบียนแล้ว)
  const [sel, setSel] = useAnnS(null);        // line_id ที่เลือก ("none" = ยังไม่อยู่ในสาย)
  const [pick, setPick] = useAnnS({});        // คนที่ติ๊กเลือกไว้
  const [q, setQ] = useAnnS("");
  const [over, setOver] = useAnnS(null);
  const [edit, setEdit] = useAnnS(null);
  const [busy, setBusy] = useAnnS(false);
  const emps = (window.EMPLOYEES_ALL || []).filter((e) => ["ACTIVE", "PROBATION", "ON_LEAVE", "SUSPENDED"].includes(String(e.employment_status || "ACTIVE").toUpperCase()))
    .slice().sort((a, b) => window.empOrderCmp({ ...a, annual: null }, { ...b, annual: null }));
  const empBy = {}; emps.forEach((e) => { empBy[e.id] = e; });
  const deps = window.DEPARTMENTS_ALL || window.DEPARTMENTS || [];
  const load = async () => {
    const [l, m, u] = await Promise.all([
      window.sb.from("perf_lines").select("*").order("sort"),
      window.sb.from("perf_line_members").select("employee_id, line_id"),
      window.sb.from("app_users").select("employee_id, email, active").not("employee_id", "is", null),
    ]);
    if (l.error || m.error) { toast((l.error || m.error).message, "x"); return; }
    setLines(l.data || []);
    const mm = {}; (m.data || []).forEach((x) => { mm[x.employee_id] = x.line_id; }); setMem(mm);
    const aa = {}; (u.data || []).forEach((x) => { if (x.active) aa[x.employee_id] = x.email; }); setAccts(aa);
    setSel((cur) => cur || ((l.data || [])[0] || {}).id || null);
  };
  useAnnE(() => { load(); }, []);
  // ทุกครั้งที่เปลี่ยนสาย → นำไปใช้กับใบประเมินของรอบนี้ทันที (ยกเว้นใบที่อนุมัติแล้ว)
  const apply = async () => {
    try { const d = await annRpc("perf_apply_lines", { p_cycle: cycle.id }); if (d.updated) toast("อัปเดตผู้ประเมินในใบประเมิน " + d.updated + " ใบ", "check"); reload(); }
    catch (e) { toast(e.message, "x"); }
  };
  const move = async (ids, lineId) => {
    if (!ids.length) return;
    setBusy(true);
    const by = (window.CURRENT_USER || {}).email || "hr";
    const r = lineId === "none"
      ? await window.sb.from("perf_line_members").delete().in("employee_id", ids)
      : await window.sb.from("perf_line_members").upsert(ids.map((id) => ({ employee_id: id, line_id: lineId, updated_by: by, updated_at: new Date().toISOString() })));
    setBusy(false);
    if (r.error) { toast("ย้ายไม่สำเร็จ: " + r.error.message, "x"); return; }
    const ln = lineId === "none" ? "ไม่อยู่ในสาย" : ((lines || []).find((l) => l.id === lineId) || {}).name;
    toast("ย้าย " + ids.length + " คนไป " + ln, "check"); setPick({}); await load(); apply();
  };
  const saveLine = async () => {
    const x = edit; if (!x || !x.name.trim()) { toast("ตั้งชื่อสายก่อน", "x"); return; }
    if (x.evaluator1_id && x.evaluator1_id === x.evaluator2_id) { toast("ผู้ประเมินคนที่ 1 และ 2 ต้องเป็นคนละคน", "x"); return; }
    setBusy(true);
    const row = { name: x.name.trim(), dept: x.dept || null, evaluator1_id: x.evaluator1_id || null, evaluator2_id: x.evaluator2_id || null, active: x.active !== false, note: x.note || null, sort: Number(x.sort) || 0, updated_at: new Date().toISOString() };
    const r = x.id ? await window.sb.from("perf_lines").update(row).eq("id", x.id).select().single() : await window.sb.from("perf_lines").insert(row).select().single();
    setBusy(false);
    if (r.error) { toast(r.error.message, "x"); return; }
    toast("บันทึกสายแล้ว", "check"); setEdit(null); setSel(r.data.id); await load(); apply();
  };
  const delLine = async (l) => {
    const n = Object.values(mem).filter((v) => v === l.id).length;
    if (!window.confirm("ลบสาย \"" + l.name + "\"?" + (n ? "\n" + n + " คนในสายนี้จะกลับไปอยู่ \"ไม่อยู่ในสาย\" (ใช้ผู้ประเมินตามหน่วยงานแทน)" : ""))) return;
    const r = await window.sb.from("perf_lines").delete().eq("id", l.id);
    if (r.error) { toast(r.error.message, "x"); return; }
    setSel(null); setEdit(null); await load(); apply();
  };
  if (!lines) return <Card pad><div className="muted">กำลังโหลด…</div></Card>;
  const members = (lid) => emps.filter((e) => (lid === "none" ? !mem[e.id] : mem[e.id] === lid));
  const curLine = lines.find((l) => l.id === sel);
  const list = members(sel || "none").filter((e) => !q || (e.name + e.id + (e.position || "")).toLowerCase().includes(q.toLowerCase()));
  const picked = Object.keys(pick).filter((k) => pick[k]);
  const nm = (id) => id ? (empBy[id] ? empBy[id].name : id) : null;
  const Acct = ({ id }) => !id ? null : accts[id] ? <span className="badge b-green" style={{ fontSize: 11 }}>ลงทะเบียนแล้ว</span> : <span className="badge b-amber" style={{ fontSize: 11 }}>ยังไม่ลงทะเบียน</span>;
  const onDragStart = (e, id) => { const ids = pick[id] ? picked : [id]; e.dataTransfer.setData("text/plain", JSON.stringify(ids)); e.dataTransfer.effectAllowed = "move"; };
  const dropOn = (lid) => ({
    onDragOver: (e) => { e.preventDefault(); setOver(lid); }, onDragLeave: () => setOver(null),
    onDrop: (e) => { e.preventDefault(); setOver(null); try { move(JSON.parse(e.dataTransfer.getData("text/plain")), lid); } catch (x) { /* ไม่ใช่การลากชื่อ */ } },
  });
  const LineBtn = ({ l }) => {
    const n = l === "none" ? members("none").length : Object.values(mem).filter((v) => v === l.id).length;
    const id = l === "none" ? "none" : l.id;
    return (
      <button {...dropOn(id)} onClick={() => { setSel(id); setPick({}); setEdit(null); }} className={"lines-item" + (sel === id ? " on" : "") + (over === id ? " over" : "")}>
        <span style={{ flex: 1, minWidth: 0 }}><b>{l === "none" ? "— ยังไม่อยู่ในสาย —" : l.name}</b>
          {l !== "none" && <span className="muted">{l.evaluator1_id ? "1: " + nm(l.evaluator1_id) : "1: —"}{l.evaluator2_id ? " · 2: " + nm(l.evaluator2_id) : ""}{!l.evaluator1_id && !l.evaluator2_id ? " (HR ประเมิน)" : ""}{l.active ? "" : " · ปิดใช้"}</span>}</span>
        <span className="badge b-gray">{n}</span>
      </button>
    );
  };
  return (
    <>
      <Card pad>
        <div style={{ fontSize: 13.5, lineHeight: 1.7 }}>
          <b>สายการประเมิน</b> = กลุ่มพนักงานที่มีผู้ประเมินชุดเดียวกัน · <b>ผู้ประเมินคนที่ 1</b> ให้คะแนน → <b>คนที่ 2</b> ตรวจ แก้คะแนนได้ (ต้องใส่เหตุผล) แล้วอนุมัติ → HR
          · ไม่ใส่คนที่ 1 = คนที่ 2 ประเมินตรง · ไม่ใส่ทั้งคู่ = HR ประเมิน · ผู้ประเมินที่อยู่ในสายตัวเอง ระบบให้คนถัดไปประเมินแทน
          <br /><b>ย้ายคน:</b> ลากชื่อไปวางบนสายทางซ้าย (ติ๊กหลายคนแล้วลากทีเดียวได้) หรือใช้ช่อง "ย้ายไปสาย" · ผู้ประเมินต้อง <b>ลงทะเบียนเอง</b> ที่หน้าเข้าสู่ระบบ (ปุ่ม "ผู้ประเมิน: ลงทะเบียน")
        </div>
      </Card>
      <div className="lines-grid">
        <Card>
          <CardHead title={"สาย " + lines.length + " สาย"} right={<button className="btn btn-soft btn-sm" onClick={() => setEdit({ name: "", dept: "", evaluator1_id: "", evaluator2_id: "", active: true, sort: (lines.length + 1) * 10 })}><Icon name="plus" size={14} />สร้างสาย</button>} />
          <div className="lines-list">
            {lines.map((l) => <LineBtn key={l.id} l={l} />)}
            <LineBtn l="none" />
          </div>
        </Card>
        <div className="grid" style={{ alignContent: "start" }}>
          {(edit || curLine) && (() => { const x = edit || curLine; const editing = !!edit; return (
            <Card>
              <CardHead title={editing ? (x.id ? "แก้ไขสาย" : "สร้างสายใหม่") : x.name} sub={editing ? null : (deps.find((d) => d.id === x.dept) || {}).name}
                right={!editing && <div className="row" style={{ gap: 8 }}><button className="btn btn-ghost btn-sm" onClick={() => setEdit({ ...curLine })}><Icon name="edit" size={14} />แก้ไขสาย</button><button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => delLine(curLine)}>ลบสาย</button></div>} />
              <div className="card-pad">
                {editing ? (
                  <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                    <div className="field" style={{ gridColumn: "1 / -1" }}><label>ชื่อสาย / ส่วนงาน</label><input className="input" value={x.name} onChange={(e) => setEdit({ ...x, name: e.target.value })} placeholder="เช่น 09-1 ผลิต ส่วนงานเป่า กะ A" /></div>
                    <div className="field"><label>หน่วยงานหลัก</label><select className="select" value={x.dept || ""} onChange={(e) => setEdit({ ...x, dept: e.target.value })}><option value="">— ไม่ระบุ —</option>{deps.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
                    <div className="field"><label>ลำดับแสดง</label><input className="input" type="number" value={x.sort || 0} onChange={(e) => setEdit({ ...x, sort: e.target.value })} /></div>
                    <div className="field"><label>ผู้ประเมินคนที่ 1 (ให้คะแนน)</label><AnnPersonPick emps={emps} id={x.evaluator1_id} name={nm(x.evaluator1_id)} empty="— ไม่มี (คนที่ 2 ประเมินตรง) —" onPick={(v) => setEdit({ ...x, evaluator1_id: v })} /></div>
                    <div className="field"><label>ผู้ประเมินคนที่ 2 (ตรวจ/แก้/อนุมัติ)</label><AnnPersonPick emps={emps} id={x.evaluator2_id} name={nm(x.evaluator2_id)} empty="— ไม่มี (ส่งตรงถึง HR) —" onPick={(v) => setEdit({ ...x, evaluator2_id: v })} /></div>
                    <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={x.active !== false} onChange={(e) => setEdit({ ...x, active: e.target.checked })} />ใช้งานสายนี้</label>
                    <div className="row" style={{ gap: 8, justifyContent: "flex-end", gridColumn: "1 / -1" }}><button className="btn btn-ghost" onClick={() => setEdit(null)}>ยกเลิก</button><button className="btn btn-pri" disabled={busy} onClick={saveLine}><Icon name="check" size={15} />บันทึกสาย</button></div>
                  </div>
                ) : (
                  <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, fontSize: 13.5 }}>
                    <div><div className="muted" style={{ fontSize: 12 }}>ผู้ประเมินคนที่ 1 (ให้คะแนน)</div><b>{nm(x.evaluator1_id) || "— (คนที่ 2 ประเมินตรง)"}</b> <Acct id={x.evaluator1_id} /></div>
                    <div><div className="muted" style={{ fontSize: 12 }}>ผู้ประเมินคนที่ 2 (ตรวจ/แก้/อนุมัติ)</div><b>{nm(x.evaluator2_id) || "— (ส่งตรงถึง HR)"}</b> <Acct id={x.evaluator2_id} /></div>
                  </div>
                )}
              </div>
            </Card>); })()}
          <Card>
            <CardHead title={(sel === "none" ? "ยังไม่อยู่ในสาย" : "คนในสาย") + " " + list.length + " คน"} sub="ลากชื่อไปวางบนสายทางซ้ายเพื่อย้าย"
              right={<div className="row wrap" style={{ gap: 8 }}>
                <input className="input" style={{ width: 180 }} placeholder="ค้นหา" value={q} onChange={(e) => setQ(e.target.value)} />
                <select className="select" style={{ width: 220 }} value="" disabled={!picked.length || busy} onChange={(e) => e.target.value && move(picked, e.target.value)}>
                  <option value="">{picked.length ? "ย้าย " + picked.length + " คนไปสาย…" : "ติ๊กชื่อก่อน แล้วเลือกสาย"}</option>
                  {lines.filter((l) => l.id !== sel).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  {sel !== "none" && <option value="none">— เอาออกจากสาย —</option>}
                </select>
              </div>} />
            <div className="lines-members">
              {list.map((e) => (
                <div key={e.id} draggable onDragStart={(ev) => onDragStart(ev, e.id)} className={"lines-mem" + (pick[e.id] ? " on" : "")}>
                  <input type="checkbox" checked={!!pick[e.id]} onChange={(ev) => setPick({ ...pick, [e.id]: ev.target.checked })} />
                  <span style={{ minWidth: 0, flex: 1 }}><b>{e.name}</b><span className="muted">{e.id} · {e.position}{curLine && (e.id === curLine.evaluator1_id || e.id === curLine.evaluator2_id) ? " · ผู้ประเมินของสายนี้ (คนถัดไป/HR ประเมินเขา)" : ""}</span></span>
                  <Icon name="menu" size={15} color="var(--text-3)" />
                </div>
              ))}
              {!list.length && <div className="muted" style={{ padding: 20, textAlign: "center", fontSize: 13 }}>ไม่มีรายชื่อ</div>}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

/* ---------- HR: ตั้งค่ารอบ ---------- */
function AnnualCycleSettings({ cycle, reload, cyc, rows }) {
  const [c, setC] = useAnnS({ ...cycle });
  const [busy, setBusy] = useAnnS(false);
  const cfg = cycle.config || {};
  const set = (k, v) => setC({ ...c, [k]: v });
  const save = async () => {
    // กันวันที่กลับด้าน — ถ้าเปิด/ปิดสลับกัน หน่วยงานจะเข้าประเมินไม่ได้เลยโดยไม่มีใครรู้
    const bad = [["open_from", "open_to", "ช่วงเปิดรับประเมิน"], ["period_start", "period_end", "ช่วงผลงาน"]]
      .filter(([a, b]) => !c[a] || !c[b] || c[a] > c[b]).map((x) => x[2]);
    if (bad.length) { toast("วันที่ไม่ถูกต้อง: " + bad.join(", "), "x"); return; }
    if (c.status === "open" && !window.confirm("เปิดรับประเมิน " + annDate(c.open_from) + " – " + annDate(c.open_to) + "?\nบัญชีหน่วยงานจะเริ่มให้คะแนนได้ตามช่วงวันที่นี้")) return;
    setBusy(true);
    const patch = { status: c.status, open_from: c.open_from, open_to: c.open_to, period_start: c.period_start, period_end: c.period_end,
      eligible_cutoff: c.eligible_cutoff, bonus_pay: c.bonus_pay, raise_effective: c.raise_effective, new_salary_pay: c.new_salary_pay, updated_at: new Date().toISOString() };
    const { error } = await window.sb.from("perf_cycles").update(patch).eq("id", cycle.id);
    setBusy(false);
    if (error) { toast(error.message, "x"); return; } toast("บันทึกแล้ว", "check"); reload();
  };
  const D = (k, label) => <div className="field"><label>{label}</label><input className="input" type="date" value={c[k] || ""} onChange={(e) => set(k, e.target.value)} /></div>;
  return (
    <>
      <Card pad>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
          <div className="field"><label>สถานะรอบ</label><select className="select" value={c.status} onChange={(e) => set("status", e.target.value)}>
            <option value="draft">ร่าง — ยังไม่เปิด</option><option value="open">เปิดรับประเมิน (ตามช่วงวันที่)</option><option value="closed">ปิดรับประเมิน</option><option value="final">สรุปผลแล้ว</option></select></div>
          {D("open_from", "เปิดรับประเมินตั้งแต่")}{D("open_to", "ถึงวันที่")}
          {D("period_start", "ผลงานตั้งแต่")}{D("period_end", "ผลงานถึง")}{D("eligible_cutoff", "ต้องพ้นทดลองงาน ณ")}
          {D("bonus_pay", "จ่ายโบนัส")}{D("raise_effective", "เงินเดือนใหม่มีผล")}{D("new_salary_pay", "จ่ายเงินเดือนใหม่ครั้งแรก")}
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 14 }}><button className="btn btn-pri" disabled={busy} onClick={save}><Icon name="check" size={15} />บันทึก</button></div>
        <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>หน่วยงานให้คะแนนได้เมื่อสถานะ "เปิดรับประเมิน" และวันนี้อยู่ในช่วงวันที่ · HR แก้คะแนนได้ตลอด</div>
      </Card>
      <AnnTrialSettings cycle={cycle} reload={reload} />
      <AnnCriteria cycle={cycle} rows={rows} reload={reload} />
      <AnnNewCycle cycle={cycle} cyc={cyc} />
    </>
  );
}

Object.assign(window, { AnnualEval });
