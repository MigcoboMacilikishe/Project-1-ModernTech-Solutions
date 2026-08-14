document.addEventListener("DOMContentLoaded", function () {
  Promise.all([
    fetch("data.json").then((r) => r.json()),
    fetch("payroll.json").then((r) => r.json()),
  ])
    .then(([appData, payrollJson]) => {
      window.ModernTech = window.ModernTech || {};
      const liveEmployees = JSON.parse(localStorage.getItem("moderntech_employees_v1") || "[]");
      window.ModernTech.employeeInfo = liveEmployees.length > 0 ? liveEmployees : appData.employeeInfo;
      window.ModernTech.payrollData = payrollJson.payrollData;
      window.ModernTech._ready = true;
      initPayroll();
    })
    .catch((error) => {
      console.error("Failed to load data:", error);
    });
});

function initPayroll() {
  const { employeeInfo, payrollData } = window.ModernTech;
  const { getInitials, getDepartmentColor, showToast } = window.ModernTechUtils;
  const currentUser = getCurrentUser();
  const isHR = currentUser && (currentUser.role === "HR Manager" || currentUser.role === "HR Admin");
  const userEmployeeId = currentUser ? currentUser.employeeId : null;
  const visibleEmployees = isHR ? employeeInfo : employeeInfo.filter((e) => e.employeeId === userEmployeeId);

  const payroll = visibleEmployees.map((emp) => {
    const existingPayroll = payrollData.find((p) => p.employeeId === emp.employeeId);
    if (existingPayroll) {
      const chargeableHours = Math.max(1, existingPayroll.hoursWorked - existingPayroll.leaveDeductions);
      const hourlyRate = Math.round(existingPayroll.finalSalary / chargeableHours);
      const gross = hourlyRate * existingPayroll.hoursWorked;
      const paye = Math.round(gross * 0.18); const uif = Math.round(gross * 0.01);
      const medical = Math.round(gross * 0.22); const pension = Math.round(gross * 0.075);
      const deductions = paye + uif + medical + pension; const net = gross - deductions;
      return { ...emp, id: "MT-" + String(emp.employeeId).padStart(3, "0"), hoursWorked: existingPayroll.hoursWorked, leaveDeductions: existingPayroll.leaveDeductions, finalSalary: existingPayroll.finalSalary, hourlyRate, gross, deductions, net, paye, uif, medical, pension, color: getDepartmentColor(emp.department) };
    } else {
      const salary = emp.salary || 50000; const hoursWorked = 0; const leaveDeductions = 0;
      const chargeableHours = Math.max(1, hoursWorked - leaveDeductions);
      const hourlyRate = hoursWorked > 0 ? Math.round(salary / chargeableHours) : 0;
      const gross = hourlyRate * hoursWorked; const paye = Math.round(gross * 0.18);
      const uif = Math.round(gross * 0.01); const medical = Math.round(gross * 0.22); const pension = Math.round(gross * 0.075);
      const deductions = paye + uif + medical + pension; const net = gross - deductions;
      return { ...emp, id: "MT-" + String(emp.employeeId).padStart(3, "0"), hoursWorked, leaveDeductions, finalSalary: salary, hourlyRate, gross, deductions, net, paye, uif, medical, pension, color: getDepartmentColor(emp.department) };
    }
  });

  let query = "";
  function fmt(n) { return "R " + n.toLocaleString("en-ZA"); }

  function renderTable() {
    const tbody = document.getElementById("payBody");
    if (!tbody) return;
    const q = query.trim().toLowerCase();
    const filtered = payroll.filter((p) => !q || p.name.toLowerCase().includes(q) || p.department.toLowerCase().includes(q) || p.id.toLowerCase().includes(q));
    tbody.innerHTML = filtered.length ? filtered.map((p) => `
        <tr onclick="openPayslip(${p.employeeId})" style="cursor:pointer;">
          <td><div class="pay-slip-emp" style="margin:0;padding:0;border:none;"><div class="pay-slip-avatar" style="background:${p.color}">${getInitials(p.name)}</div><div><div class="pay-emp-name">${p.name}</div><div class="pay-emp-id">${p.id} · ${p.position}</div><span class="pay-dept-tag">${p.department}</span></div></div></td>
          <td>${p.hoursWorked}h</td><td>${fmt(p.hourlyRate)}</td><td>${fmt(p.gross)}</td><td>- ${fmt(p.deductions)}</td><td class="pay-net-cell">${fmt(p.net)}</td>
        </tr>`).join("") : `<tr><td colspan="6" style="text-align:center;padding:20px;">No payslips found.</td></tr>`;
    document.getElementById("tableFooter").textContent = `Showing ${filtered.length} of ${payroll.length} payslips`;
    document.getElementById("totalGross").textContent = fmt(payroll.reduce((s, p) => s + p.gross, 0));
    document.getElementById("totalCount").textContent = payroll.length;
  }

  window.openPayslip = function (employeeId) {
    const p = payroll.find((x) => x.employeeId === employeeId);
    if (!p) return;
    const modal = document.getElementById("payslipModal");
    const body = document.getElementById("payslipBody");
    if (!modal || !body) return;

    body.innerHTML = `
      <div id="payslip-print-area" style="font-family: 'Inter', Arial, sans-serif; color:#1a1a1a; background:white; padding:20px;">
        <!-- HEADER -->
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid #272757; padding-bottom:15px; margin-bottom:20px;">
          <div>
            <h2 style="margin:0; color:#272757; font-weight:900; letter-spacing:-0.5px;">ModernTech <span style="color:#6c5ce7;">Solutions</span></h2>
            <div style="font-size:11px; color:#666; margin-top:3px;">123 Tech Street, Johannesburg, 2000 | www.moderntech.co.za | HR: hr@moderntech.co.za</div>
          </div>
          <div style="text-align:right;">
            <div style="background:#272757; color:white; padding:6px 12px; border-radius:6px; font-size:11px; font-weight:700; letter-spacing:1px;">OFFICIAL PAYSLIP</div>
            <div style="font-size:12px; font-weight:600; margin-top:6px;">June 2026</div>
          </div>
        </div>

        <!-- EMPLOYEE INFO -->
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:15px; background:#f8f9ff; border:1px solid #e9e8ff; border-radius:10px; padding:15px; margin-bottom:20px;">
          <div>
            <div style="font-size:10px; color:#888; text-transform:uppercase; letter-spacing:1px; font-weight:700;">Employee Details</div>
            <div style="font-size:14px; font-weight:700; margin-top:5px;">${p.name}</div>
            <div style="font-size:12px; color:#555;">${p.id} | ${p.position}</div>
            <div style="font-size:12px; color:#555;">${p.department} Dept</div>
            <div style="font-size:11px; color:#777; margin-top:3px;">${p.contact || ''}</div>
          </div>
          <div>
            <div style="font-size:10px; color:#888; text-transform:uppercase; letter-spacing:1px; font-weight:700;">Pay Period</div>
            <div style="font-size:12px; margin-top:5px;"><strong>Period:</strong> 1 June - 30 June 2026</div>
            <div style="font-size:12px;"><strong>Pay Date:</strong> 25 July 2026</div>
            <div style="font-size:12px;"><strong>Hours:</strong> ${p.hoursWorked}h worked, ${p.leaveDeductions}h leave</div>
            <div style="font-size:12px;"><strong>Rate:</strong> ${fmt(p.hourlyRate)} / hour</div>
          </div>
        </div>

        <!-- TABLE -->
        <table style="width:100%; border-collapse:collapse; font-size:13px; margin-bottom:20px;">
          <thead>
            <tr style="background:#272757; color:white;">
              <th style="text-align:left; padding:10px 12px; border-radius:6px 0 0 0;">Description</th>
              <th style="text-align:right; padding:10px 12px; border-radius:0 6px 0 0;">Amount (ZAR)</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px solid #eee;"><td style="padding:10px 12px;">Basic Salary (Gross)</td><td style="text-align:right; padding:10px 12px; font-weight:600;">${fmt(p.gross)}</td></tr>
            <tr style="border-bottom:1px solid #eee; background:#fafafa;"><td style="padding:10px 12px;">PAYE Tax (18%)</td><td style="text-align:right; padding:10px 12px; color:#d63031;">- ${fmt(p.paye)}</td></tr>
            <tr style="border-bottom:1px solid #eee;"><td style="padding:10px 12px;">UIF Contribution (1%)</td><td style="text-align:right; padding:10px 12px; color:#d63031;">- ${fmt(p.uif)}</td></tr>
            <tr style="border-bottom:1px solid #eee; background:#fafafa;"><td style="padding:10px 12px;">Medical Aid (22%)</td><td style="text-align:right; padding:10px 12px; color:#d63031;">- ${fmt(p.medical)}</td></tr>
            <tr style="border-bottom:2px solid #272757;"><td style="padding:10px 12px;">Pension Fund (7.5%)</td><td style="text-align:right; padding:10px 12px; color:#d63031;">- ${fmt(p.pension)}</td></tr>
            <tr style="background:#272757; color:white;"><td style="padding:14px 12px; font-weight:800; font-size:14px; border-radius:0 0 0 6px;">NET PAY - EFT</td><td style="text-align:right; padding:14px 12px; font-weight:900; font-size:16px; border-radius:0 0 6px 0;">${fmt(p.net)}</td></tr>
          </tbody>
        </table>

        <!-- FOOTER -->
        <div style="display:flex; justify-content:space-between; margin-top:25px; padding-top:15px; border-top:1px dashed #ccc;">
          <div>
            <div style="font-size:10px; color:#999; text-transform:uppercase;">Authorized Signature</div>
            <div style="margin-top:25px; border-top:1px solid #333; width:150px; padding-top:5px; font-size:12px; font-weight:600;">HR Manager</div>
          </div>
          <div style="text-align:right; font-size:10px; color:#888; line-height:1.5;">
            This is a computer generated payslip.<br>No signature required.<br>Ref: ${p.id}/JUN26/${Date.now().toString().slice(-6)}<br>ModernTech Solutions (Pty) Ltd
          </div>
        </div>
      </div>
      <div style="display:flex; gap:10px; margin-top:15px;">
        <button class="btn btn-primary w-75" onclick="exportPayslipPDF(${p.employeeId})" style="background:#272757; border:none;"><i class="bi bi-file-earmark-pdf-fill me-2"></i> Download Pro PDF</button>
        <button class="btn btn-outline-secondary w-25" onclick="closePayslip()">Close</button>
      </div>`;
    modal.classList.add("open");
    modal.onclick = (e) => { if (e.target === modal) closePayslip(); };
  };

  window.exportPayslipPDF = function(employeeId) {
    const p = payroll.find(x => x.employeeId === employeeId);
    const element = document.getElementById('payslip-print-area');
    const opt = {
      margin: 0,
      filename: `ModernTech_Payslip_${p.id}_${p.name.replace(/\s+/g,'_')}_June2026.pdf`,
      image: { type: 'jpeg', quality: 0.99 },
      html2canvas: { scale: 3, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    html2pdf().set(opt).from(element).save();
    showToast("Pro payslip downloaded", "success");
  };

  window.closePayslip = function () { document.getElementById("payslipModal")?.classList.remove("open"); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePayslip(); });

  window.exportCSV = function () {
    if (!isHR) { showToast("Only HR staff can export.", "danger"); return; }
    const rows = payroll.map((p) => ({ Employee: p.name, ID: p.id, Department: p.department, "Net Pay": p.net }));
    const wb = XLSX.utils.book_new(); const ws1 = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws1, "Payroll");
    XLSX.writeFile(wb, `payroll_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  document.getElementById("searchInput")?.addEventListener("input", (e) => { query = e.target.value; renderTable(); });
  const payPageDate = document.getElementById("payPageDate");
  if (payPageDate) payPageDate.textContent = new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  renderTable();
}
