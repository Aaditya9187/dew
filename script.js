let showAllActivity = false;

const loginPage = document.getElementById("login-page");
const dashboard = document.getElementById("dashboard");
const loginForm = document.getElementById("login-form");
const pageTitle = document.getElementById("page-title");

const addWorkerModal = document.getElementById("add-worker-modal");
const attendanceModal = document.getElementById("attendance-modal");
const modalCloseButtons = document.querySelectorAll(".modal-close");
const addWorkerBtn = document.getElementById("add-worker-btn");
const markAttendanceBtn = document.getElementById("mark-attendance-btn");
const workerForm = document.getElementById("worker-form");
const attendanceForm = document.getElementById("attendance-form");

let workers = JSON.parse(localStorage.getItem("workers")) || [];
let attendanceRecords =
  JSON.parse(localStorage.getItem("attendanceRecords")) || {};
let activityLog = JSON.parse(localStorage.getItem("activityLog")) || [];
let defaultWorkerSubmitHandler;
let defaultAttendanceSubmitHandler;

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function showSection(sectionId, title) {
  const sections = [
    "dashboard",
    "workers",
    "attendance",
    "salary",
    "reports",
    "settings",
  ];
  sections.forEach((section) => {
    const el = document.getElementById(`${section}-content`);
    if (el) el.style.display = "none";
  });

  const target = document.getElementById(`${sectionId}-content`);
  if (target) {
    target.style.display = "block";
    pageTitle.textContent = title;
    document
      .querySelectorAll(".sidebar-menu a")
      .forEach((link) => link.classList.remove("active"));
    const navLink = document.getElementById(`${sectionId}-link`);
    if (navLink) navLink.classList.add("active");
  }
}

function renderWorkers() {
  const tbody = document.querySelector("#workers-content tbody");
  tbody.innerHTML = "";

  workers.forEach((worker) => {
    const row = document.createElement("tr");
    row.innerHTML = `
                <td>${worker.id}</td>
                <td>${worker.name}</td>
                <td>${worker.role}</td>
                <td>${worker.joiningDate}</td>
                <td><span class="status-badge status-active">${worker.status}</span></td>
                <td>
                    <span class="action-buttons">
                        <button class="action-btn edit-btn" onclick="openEditWorkerModal('${worker.id}')"><i class="fas fa-edit"></i></button>
                        <button class="action-btn delete-btn" onclick="confirmDeleteWorker('${worker.id}')"><i class="fas fa-trash"></i></button>
                    </span>
                </td>
            `;
    tbody.appendChild(row);
  });

  document.getElementById("total-workers").textContent = workers.length;
  updateAttendanceWorkerDropdown();
  renderAttendanceTable();
  updateTodayAttendanceSummary();
  updateMonthlyOvertimeSummary();
}

function renderAttendanceTable() {
  const tbody = document.querySelector("#attendance-content tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  workers.forEach((worker) => {
    const record = attendanceRecords[worker.id];
    const status = record ? record.status : "Absent";
    const overtime = record ? record.overtime : "0";

    let statusClass = "status-inactive";
    if (status === "present") statusClass = "status-active";

    const row = document.createElement("tr");
    row.innerHTML = `
                <td>${new Date().toLocaleDateString("en-GB")}</td>
                <td>${worker.name}</td>
                <td><span class="status-badge ${statusClass}">${capitalize(
      status
    )}</span></td>
                <td>${overtime} hours</td>
                <td>Admin</td>
                <td>
                    <span class="action-buttons">
                        <button class="action-btn edit-btn" onclick="openEditAttendanceModal('${
                          worker.id
                        }')"><i class="fas fa-edit"></i></button>
                    </span>
                </td>
            `;
    tbody.appendChild(row);
  });
}

function updateAttendanceWorkerDropdown() {
  const select = document.querySelector("#attendance-form select");
  if (!select) return;
  select.innerHTML = '<option value="">Select Worker</option>';
  workers.forEach((worker) => {
    const option = document.createElement("option");
    option.value = worker.id;
    option.textContent = `${worker.name} (${worker.id})`;
    select.appendChild(option);
  });
}

function confirmDeleteWorker(workerId) {
  if (confirm("Are you sure you want to delete this worker?")) {
    workers = workers.filter((w) => w.id !== workerId);
    delete attendanceRecords[workerId];
    localStorage.setItem("workers", JSON.stringify(workers));
    localStorage.setItem(
      "attendanceRecords",
      JSON.stringify(attendanceRecords)
    );
    logActivity(`Deleted worker - ${workerId}`, workerId);
    renderWorkers();
    alert("Worker deleted!");
  }
}

function openEditWorkerModal(workerId) {
  const worker = workers.find((w) => w.id === workerId);
  if (!worker) return;

  addWorkerModal.style.display = "flex";
  const inputs = workerForm.querySelectorAll(".form-control");
  inputs[0].value = worker.name;
  inputs[1].value = worker.id;
  inputs[1].disabled = true;
  inputs[2].value = worker.role;
  inputs[3].value = worker.joiningDate;
  inputs[4].value = worker.dailySalary;
  inputs[5].value = worker.overtimeRate;

  workerForm.onsubmit = function (e) {
    e.preventDefault();
    worker.name = inputs[0].value.trim();
    worker.role = inputs[2].value;
    worker.joiningDate = inputs[3].value;
    worker.dailySalary = inputs[4].value;
    worker.overtimeRate = inputs[5].value;

    localStorage.setItem("workers", JSON.stringify(workers));
    logActivity(`Edited worker - ${worker.name}`, worker.id);
    renderWorkers();
    addWorkerModal.style.display = "none";
    workerForm.reset();
    inputs[1].disabled = false;
    alert("Worker updated!");
    workerForm.onsubmit = defaultWorkerSubmitHandler;
  };
}

function openEditAttendanceModal(workerId) {
  const record = attendanceRecords[workerId];
  const worker = workers.find((w) => w.id === workerId);
  if (!worker) return;

  attendanceModal.style.display = "flex";
  const selects = attendanceForm.querySelectorAll("select");
  const inputDate = attendanceForm.querySelector('input[type="date"]');
  const inputOvertime = attendanceForm.querySelector('input[type="number"]');

  selects[0].value = workerId;
  selects[0].disabled = true;
  selects[1].value = record?.status || "present";
  inputDate.value = new Date().toISOString().split("T")[0];
  inputOvertime.value = record?.overtime || 0;

  attendanceForm.onsubmit = function (e) {
    e.preventDefault();
    attendanceRecords[workerId] = {
      status: selects[1].value,
      overtime: inputOvertime.value,
      date: new Date().toISOString(),
    };

    localStorage.setItem(
      "attendanceRecords",
      JSON.stringify(attendanceRecords)
    );
    logActivity(`Updated attendance for ${workerId}`);
    renderAttendanceTable();
    updateTodayAttendanceSummary();
    updateMonthlyOvertimeSummary();
    attendanceModal.style.display = "none";
    attendanceForm.reset();
    selects[0].disabled = false;
    alert("Attendance updated!");
    attendanceForm.onsubmit = defaultAttendanceSubmitHandler;
  };
}

function updateTodayAttendanceSummary() {
  const total = workers.length;
  let present = 0;

  workers.forEach((worker) => {
    const record = attendanceRecords[worker.id];
    if (record && record.status === "present") present++;
  });

  const absent = total - present;
  const todayCountEl = document.getElementById("today-attendance");
  if (todayCountEl) todayCountEl.textContent = `${present}/${total}`;

  const absentStatusEl = document.getElementById("attendance-absent-status");
  if (absentStatusEl) {
    absentStatusEl.textContent = `${absent} absent`;
    absentStatusEl.style.color = absent > 0 ? "red" : "green";
  }
}

function updateMonthlyOvertimeSummary() {
  let totalMonthly = 0;
  let totalWeekly = 0;

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const lastWeekStart = new Date(now);
  lastWeekStart.setDate(now.getDate() - 7);

  Object.values(attendanceRecords).forEach((record) => {
    const recordDate = new Date(record.date || now);
    const overtime = parseFloat(record.overtime || 0);

    if (
      recordDate.getMonth() === currentMonth &&
      recordDate.getFullYear() === currentYear
    ) {
      totalMonthly += overtime;
    }
    if (recordDate >= lastWeekStart && recordDate <= now) {
      totalWeekly += overtime;
    }
  });

  const monthEl = document.getElementById("total-overtime");
  if (monthEl) monthEl.textContent = `${totalMonthly} hrs`;

  const weekEl = document.getElementById("weekly-overtime");
  if (weekEl) weekEl.textContent = `+${totalWeekly} hrs last week`;
}

function logActivity(message, related = "N/A") {
  const now = new Date();
  const formatted = now.toLocaleString("en-IN", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  activityLog.unshift({
    date: formatted,
    activity: message,
    user: "Admin",
    related: related,
  });

  localStorage.setItem("activityLog", JSON.stringify(activityLog));
  renderRecentActivity(); // Default: show top 3
}

function renderRecentActivity(forceAll = null) {
  const tbody = document.getElementById("recent-activity-body");
  if (!tbody) return;

  tbody.innerHTML = "";

  const allLogs = JSON.parse(localStorage.getItem("activityLog")) || [];

  const shouldShowAll = forceAll !== null ? forceAll : showAllActivity;
  const logsToRender = shouldShowAll ? allLogs : allLogs.slice(0, 3);

  logsToRender.forEach((entry, index) => {
    const row = document.createElement("tr");
    row.innerHTML = `
            <td>${entry.date}</td>
            <td>${entry.activity}</td>
            <td>${entry.user}</td>
            <td>
                <span class="action-buttons">
                    <button class="action-btn edit-btn" onclick="viewActivityDetails(${index})">
                        <i class="fas fa-eye"></i>
                    </button>
                </span>
            </td>`;
    tbody.appendChild(row);
  });
}

function initializeApp() {
  [
    "dashboard",
    "workers",
    "attendance",
    "salary",
    "reports",
    "settings",
  ].forEach((section) => {
    const link = document.getElementById(`${section}-link`);
    if (link) {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        showSection(section, capitalize(section) + " Panel");
        history.pushState(null, "", `#${section}`);
      });
    }
  });

  document.getElementById("logout-link").addEventListener("click", (e) => {
    e.preventDefault();
    sessionStorage.removeItem("loggedIn");
    dashboard.style.display = "none";
    loginPage.style.display = "flex";
    loginForm.reset();
    showSection("dashboard", "Dashboard");
  });

  addWorkerBtn.addEventListener("click", () => {
    addWorkerModal.style.display = "flex";
    workerForm.reset();
    const inputs = workerForm.querySelectorAll(".form-control");
    inputs[1].disabled = false;

    workerForm.onsubmit = function (e) {
      e.preventDefault();
      const fullName = inputs[0].value.trim();
      const workerId = inputs[1].value.trim();
      const role = inputs[2].value;
      const joiningDate = inputs[3].value;
      const dailySalary = inputs[4].value;
      const overtimeRate = inputs[5].value;

      if (!fullName || !workerId || !role || !joiningDate) {
        alert("Please fill in all required fields.");
        return;
      }

      workers.push({
        id: workerId,
        name: fullName,
        role,
        joiningDate,
        status: "Active",
        dailySalary,
        overtimeRate,
      });

      localStorage.setItem("workers", JSON.stringify(workers));
      logActivity(`Added new worker - ${fullName}`, workerId);
      renderWorkers();
      workerForm.reset();
      addWorkerModal.style.display = "none";
      alert("New worker added!");
    };

    defaultWorkerSubmitHandler = workerForm.onsubmit;
  });

  markAttendanceBtn.addEventListener("click", () => {
    attendanceForm.reset();
    attendanceModal.style.display = "flex";
    const selects = attendanceForm.querySelectorAll("select");
    selects[0].disabled = false;

    attendanceForm.onsubmit = function (e) {
      e.preventDefault();
      const workerId = selects[0].value;
      const status = selects[1].value;
      const overtime =
        attendanceForm.querySelector('input[type="number"]').value || "0";

      if (!workerId || !status) {
        alert("Please fill all required fields.");
        return;
      }

      attendanceRecords[workerId] = {
        status,
        overtime,
        date: new Date().toISOString(),
      };

      localStorage.setItem(
        "attendanceRecords",
        JSON.stringify(attendanceRecords)
      );
      logActivity(`Marked attendance for ${workerId}`, workerId);
      renderAttendanceTable();
      updateTodayAttendanceSummary();
      updateMonthlyOvertimeSummary();
      attendanceModal.style.display = "none";
      attendanceForm.reset();
      selects[0].disabled = false;
      alert("Attendance marked successfully!");
    };

    defaultAttendanceSubmitHandler = attendanceForm.onsubmit;
  });

  modalCloseButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.closest(".modal").style.display = "none";
    });
  });

  window.addEventListener("click", (e) => {
    if (e.target.classList.contains("modal")) {
      e.target.style.display = "none";
    }
  });

  renderWorkers();
  updateTodayAttendanceSummary();
  updateMonthlyOvertimeSummary();
  renderRecentActivity();
  const hash = window.location.hash.substr(1);
  showSection(hash || "dashboard", capitalize(hash || "dashboard") + " Panel");
}

loginForm.addEventListener("submit", function (e) {
  e.preventDefault();
  const username = this.querySelector('input[type="text"]').value;
  const password = this.querySelector('input[type="password"]').value;

  if (username === "admin" && password === "dew2024") {
    sessionStorage.setItem("loggedIn", "true");
    loginPage.style.display = "none";
    dashboard.style.display = "flex";
    initializeApp();
  } else {
    alert("Invalid credentials. Please try again.");
  }
});

window.addEventListener("DOMContentLoaded", function () {
  if (sessionStorage.getItem("loggedIn") === "true") {
    loginPage.style.display = "none";
    dashboard.style.display = "flex";
    initializeApp();
  }
});

window.addEventListener("popstate", function () {
  const hash = window.location.hash.substr(1);
  showSection(hash || "dashboard", capitalize(hash || "dashboard") + " Panel");
});

function viewActivityDetails(index) {
  const log = JSON.parse(localStorage.getItem("activityLog")) || [];
  const entry = log[index];
  if (!entry) return;

  document.getElementById("detail-date").textContent = entry.date;
  document.getElementById("detail-user").textContent = entry.user;
  document.getElementById("detail-activity").textContent = entry.activity;
  document.getElementById("detail-related").textContent =
    entry.related || "N/A";

  document.getElementById("activity-details-modal").style.display = "flex";
}

function closeActivityModal() {
  document.getElementById("activity-details-modal").style.display = "none";
}

function toggleActivityView() {
  showAllActivity = !showAllActivity;
  renderRecentActivity(showAllActivity);

  // Update button text
  const btn = document.querySelector(".table-actions button");
  if (btn) btn.textContent = showAllActivity ? "Show Less" : "View All";
}