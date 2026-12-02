/* =========================================================
   MEMORA — PERSONAL WORKSPACE CONTROLLER (personal.js)
   Unified logic for Dashboard, Calendar, Tasks, Progress,
   Document Vault (IndexedDB), and Profile.
   ========================================================= */

(function (window) {
    "use strict";

    /* =====================================================
       1. INDEXEDDB DOCUMENT VAULT STORAGE ENGINE
       ===================================================== */
    const DB_NAME = "MemoraVaultDB";
    const DB_VERSION = 1;
    const STORE_NAME = "documents";

    const VaultDB = {
        db: null,

        open() {
            return new Promise((resolve, reject) => {
                if (this.db) return resolve(this.db);
                const req = indexedDB.open(DB_NAME, DB_VERSION);

                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains(STORE_NAME)) {
                        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
                        store.createIndex("workspace", "workspace", { unique: false });
                        store.createIndex("category", "category", { unique: false });
                        store.createIndex("createdAt", "createdAt", { unique: false });
                    }
                };

                req.onsuccess = (e) => {
                    this.db = e.target.result;
                    resolve(this.db);
                };

                req.onerror = (e) => {
                    console.error("IndexedDB error:", e.target.error);
                    reject(e.target.error);
                };
            });
        },

        async saveDocument(file, category = "Lecture Notes") {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => {
                    const docRecord = {
                        id: "doc_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
                        name: file.name,
                        size: file.size,
                        type: file.type || "application/octet-stream",
                        category: category,
                        workspace: "personal",
                        createdAt: new Date().toISOString(),
                        data: reader.result // ArrayBuffer
                    };

                    const tx = db.transaction(STORE_NAME, "readwrite");
                    const store = tx.objectStore(STORE_NAME);
                    const addReq = store.add(docRecord);

                    addReq.onsuccess = () => resolve(docRecord);
                    addReq.onerror = () => reject(addReq.error);
                };
                reader.onerror = () => reject(reader.error);
                reader.readAsArrayBuffer(file);
            });
        },

        async getDocuments(category = "All", searchQuery = "") {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, "readonly");
                const store = tx.objectStore(STORE_NAME);
                const req = store.getAll();

                req.onsuccess = () => {
                    let docs = req.result || [];
                    if (category && category !== "All") {
                        docs = docs.filter(d => d.category === category);
                    }
                    if (searchQuery) {
                        const q = searchQuery.toLowerCase();
                        docs = docs.filter(d => d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q));
                    }
                    docs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
                    resolve(docs);
                };
                req.onerror = () => reject(req.error);
            });
        },

        async deleteDocument(id) {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, "readwrite");
                const store = tx.objectStore(STORE_NAME);
                const req = store.delete(id);
                req.onsuccess = () => resolve(true);
                req.onerror = () => reject(req.error);
            });
        },

        async downloadDocument(id) {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, "readonly");
                const store = tx.objectStore(STORE_NAME);
                const req = store.get(id);

                req.onsuccess = () => {
                    const doc = req.result;
                    if (!doc) return reject(new Error("Document not found"));

                    const blob = new Blob([doc.data], { type: doc.type });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = doc.name;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                    resolve(true);
                };
                req.onerror = () => reject(req.error);
            });
        }
    };

    /* =====================================================
       2. PERSONAL DASHBOARD MODULE
       ===================================================== */
    const PersonalDashboard = {
        calYear: new Date().getFullYear(),
        calMonth: new Date().getMonth(),

        init() {
            const prevBtn = document.getElementById("dashCalPrevBtn");
            const nextBtn = document.getElementById("dashCalNextBtn");
            const todayBtn = document.getElementById("dashCalTodayBtn");

            if (prevBtn && !prevBtn.dataset.bound) {
                prevBtn.dataset.bound = "true";
                prevBtn.addEventListener("click", () => {
                    this.calMonth--;
                    if (this.calMonth < 0) {
                        this.calMonth = 11;
                        this.calYear--;
                    }
                    this.renderMonthlyCalendar();
                });
            }

            if (nextBtn && !nextBtn.dataset.bound) {
                nextBtn.dataset.bound = "true";
                nextBtn.addEventListener("click", () => {
                    this.calMonth++;
                    if (this.calMonth > 11) {
                        this.calMonth = 0;
                        this.calYear++;
                    }
                    this.renderMonthlyCalendar();
                });
            }

            if (todayBtn && !todayBtn.dataset.bound) {
                todayBtn.dataset.bound = "true";
                todayBtn.addEventListener("click", () => {
                    const now = new Date();
                    this.calYear = now.getFullYear();
                    this.calMonth = now.getMonth();
                    this.renderMonthlyCalendar();
                });
            }
        },

        renderMonthlyCalendar() {
            const grid = document.getElementById("dashCalDaysGrid");
            if (!grid) return;

            const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
            const titleEl = document.getElementById("dashCalHeaderTitle");
            if (titleEl) {
                titleEl.textContent = `${monthNames[this.calMonth]} ${this.calYear}`;
            }

            const tasks = Memora.Tasks.getTasks().filter(t => t.workspace.toLowerCase() === "personal");
            const today = Memora.Utils.getToday();

            const firstDayIdx = new Date(this.calYear, this.calMonth, 1).getDay();
            const startCol = (firstDayIdx + 6) % 7; // Monday = 0
            const daysInMonth = new Date(this.calYear, this.calMonth + 1, 0).getDate();
            const daysInPrevMonth = new Date(this.calYear, this.calMonth, 0).getDate();

            let cellsHtml = "";

            // Trailing days of previous month
            for (let i = startCol - 1; i >= 0; i--) {
                const dayNum = daysInPrevMonth - i;
                cellsHtml += `<div class="dash-cal-cell other-month">${dayNum}</div>`;
            }

            // Days of current month
            for (let d = 1; d <= daysInMonth; d++) {
                const mStr = String(this.calMonth + 1).padStart(2, "0");
                const dStr = String(d).padStart(2, "0");
                const dateKey = `${this.calYear}-${mStr}-${dStr}`;

                const dayTasks = tasks.filter(t => t.date === dateKey);
                const isToday = dateKey === today;

                let cls = "dash-cal-cell";
                if (isToday) cls += " is-today";

                let dotsHtml = "";
                if (dayTasks.length > 0) {
                    const hasDone = dayTasks.some(t => t.completed);
                    const hasExam = dayTasks.some(t => t.type === "Exam" && !t.completed);
                    const hasStudy = dayTasks.some(t => t.type !== "Exam" && !t.completed);

                    dotsHtml = `<div class="dash-cal-dots">`;
                    if (hasDone) dotsHtml += `<span class="dash-cal-dot completed" title="Completed Task"></span>`;
                    if (hasStudy) dotsHtml += `<span class="dash-cal-dot scheduled" title="Study Task"></span>`;
                    if (hasExam) dotsHtml += `<span class="dash-cal-dot exam" title="Upcoming Exam"></span>`;
                    dotsHtml += `</div>`;
                }

                cellsHtml += `
                    <div class="${cls}" data-dash-date="${dateKey}" title="${dayTasks.length} task(s)">
                        <span>${d}</span>
                        ${dotsHtml}
                    </div>
                `;
            }

            // Trailing days of next month to complete the row
            const totalCells = startCol + daysInMonth;
            const remainingCols = (7 - (totalCells % 7)) % 7;
            for (let j = 1; j <= remainingCols; j++) {
                cellsHtml += `<div class="dash-cal-cell other-month">${j}</div>`;
            }

            grid.innerHTML = cellsHtml;

            // Click handler to view day in calendar.html
            grid.querySelectorAll("[data-dash-date]").forEach(cell => {
                cell.addEventListener("click", () => {
                    window.location.href = `calendar.html?date=${cell.dataset.dashDate}`;
                });
            });
        },

        render() {
            const container = document.getElementById("personalDashboardView");
            if (!container) return;

            const profile = Memora.Profile.getProfile();
            const stats = Memora.Tasks.computeStatistics("Personal");
            const tasks = Memora.Tasks.getTasks().filter(t => t.workspace.toLowerCase() === "personal");
            const today = Memora.Utils.getToday();

            // 1. Personalized Greeting
            const greetingEl = document.getElementById("dashGreetingText");
            if (greetingEl) {
                const hour = new Date().getHours();
                const period = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
                greetingEl.textContent = `${period}, ${profile.name.split(" ")[0]}! 👋`;
            }

            // 2. Upcoming Examination Banner
            const examCard = document.getElementById("dashExamBanner");
            if (examCard) {
                if (stats.nearestExam) {
                    const ex = stats.nearestExam;
                    const dObj = new Date(ex.date + "T00:00:00");
                    const dayNum = dObj.getDate();
                    const monthShort = dObj.toLocaleDateString("en-US", { month: "short" }).toUpperCase();

                    examCard.className = "exam-banner-card";
                    examCard.innerHTML = `
                        <div class="exam-banner-content">
                            <div class="exam-label">🎯 UPCOMING EXAMINATION</div>
                            <h2>${Memora.Utils.escapeHTML(ex.title)}</h2>
                            <p>${Memora.Utils.escapeHTML(ex.subject)}${ex.description ? ` · ${Memora.Utils.escapeHTML(ex.description)}` : ""}</p>
                        </div>
                        <div class="exam-banner-date">
                            <strong>${dayNum}</strong>
                            <span>${monthShort}</span>
                        </div>
                    `;
                } else {
                    examCard.className = "exam-banner-card empty-exam";
                    examCard.innerHTML = `
                        <div class="exam-banner-content">
                            <div class="exam-label" style="color:var(--text-muted);">🎯 UPCOMING EXAMINATION</div>
                            <h2 style="color:var(--text-secondary);">No Examinations Scheduled</h2>
                            <p>You currently have no scheduled examinations. Click + Schedule Exam to set target dates.</p>
                        </div>
                        <button type="button" class="btn-primary" id="dashScheduleExamBtn" style="padding:9px 16px; font-size:0.85rem; white-space:nowrap;">
                            + Schedule Exam
                        </button>
                    `;
                    const schedBtn = examCard.querySelector("#dashScheduleExamBtn");
                    if (schedBtn) {
                        schedBtn.addEventListener("click", () => {
                            Memora.TaskModal.open();
                            const typeSelect = document.getElementById("taskInputType");
                            if (typeSelect) typeSelect.value = "Exam";
                        });
                    }
                }
            }

            // 3. True Computed Stats
            this.setMetric("metricTopics", stats.total);
            this.setMetric("metricCompleted", stats.completed);
            this.setMetric("metricStreak", `${stats.streak}d`);
            this.setMetric("metricStudyTime", `${stats.studyHours}h`);

            // 4. Today's Plan Tasks
            const taskList = document.getElementById("dashTodayTaskList");
            if (taskList) {
                const todayTasks = tasks.filter(t => t.date === today);
                if (todayTasks.length === 0) {
                    taskList.innerHTML = `
                        <div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 0.9rem;">
                            🌱 All caught up for today! Click <strong>+ Create Task</strong> to schedule study sessions.
                        </div>
                    `;
                } else {
                    taskList.innerHTML = todayTasks.map(t => `
                        <div class="task-card-item ${t.completed ? "is-completed" : ""}" data-task-id="${t.id}">
                            <button type="button" class="task-checkbox-btn ${t.completed ? "checked" : ""}" data-toggle-task="${t.id}">
                                ${t.completed ? "✓" : ""}
                            </button>
                            <div class="task-main-details">
                                <div class="task-title">${Memora.Utils.escapeHTML(t.title)}</div>
                                <div class="task-meta-sub">
                                    <span>${Memora.Utils.escapeHTML(t.subject)}</span>
                                    ${t.time ? `<span>· ⏰ ${Memora.Utils.formatTime(t.time)}</span>` : ""}
                                </div>
                            </div>
                            <span class="task-priority-pill priority-${t.priority.toLowerCase()}">${t.priority}</span>
                        </div>
                    `).join("");

                    taskList.querySelectorAll("[data-toggle-task]").forEach(btn => {
                        btn.addEventListener("click", () => {
                            Memora.Tasks.toggleTask(btn.dataset.toggleTask);
                        });
                    });
                }
            }

            // 5. Compact Monthly Calendar Grid
            this.renderMonthlyCalendar();

            // 6. Overall Progress Circle
            const progressCircle = document.getElementById("dashProgressDonut");
            const progressText = document.getElementById("dashProgressText");
            const legendDetails = document.getElementById("dashLegendDetails");

            if (progressCircle) {
                progressCircle.style.background = `conic-gradient(var(--sage) ${stats.percentage}%, var(--border-medium) ${stats.percentage}%)`;
            }
            if (progressText) {
                progressText.innerHTML = `${stats.percentage}%<small>Completed</small>`;
            }
            if (legendDetails) {
                legendDetails.innerHTML = `
                    <div class="legend-row">
                        <span class="legend-bullet completed"></span>
                        <span>Completed: <strong>${stats.completed}</strong></span>
                    </div>
                    <div class="legend-row">
                        <span class="legend-bullet remaining"></span>
                        <span>Pending: <strong>${stats.pending}</strong></span>
                    </div>
                `;
            }
        },

        setMetric(id, value) {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        }
    };

    /* =====================================================
       3. REVISION CALENDAR MODULE
       ===================================================== */
    const PersonalCalendar = {
        currentYear: new Date().getFullYear(),
        currentMonth: new Date().getMonth(), // 0-indexed
        selectedDate: Memora.Utils.getToday(),

        init() {
            const urlParams = new URLSearchParams(window.location.search);
            const dateParam = urlParams.get("date");
            if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
                this.selectedDate = dateParam;
                const d = new Date(dateParam + "T00:00:00");
                this.currentYear = d.getFullYear();
                this.currentMonth = d.getMonth();
            }

            const prevBtn = document.getElementById("calPrevMonthBtn");
            const nextBtn = document.getElementById("calNextMonthBtn");
            const todayBtn = document.getElementById("calTodayMonthBtn");

            if (prevBtn) prevBtn.addEventListener("click", () => this.changeMonth(-1));
            if (nextBtn) nextBtn.addEventListener("click", () => this.changeMonth(1));
            if (todayBtn) todayBtn.addEventListener("click", () => {
                const now = new Date();
                this.currentYear = now.getFullYear();
                this.currentMonth = now.getMonth();
                this.selectedDate = Memora.Utils.getToday();
                this.render();
            });
        },

        changeMonth(delta) {
            this.currentMonth += delta;
            if (this.currentMonth < 0) {
                this.currentMonth = 11;
                this.currentYear--;
            } else if (this.currentMonth > 11) {
                this.currentMonth = 0;
                this.currentYear++;
            }
            this.loadedMonthKey = null;
            this.render();
        },

        render() {
            const grid = document.getElementById("calendarDaysGrid");
            if (!grid) return;

            const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
            const titleEl = document.getElementById("calMonthTitle");
            if (titleEl) {
                titleEl.textContent = `${monthNames[this.currentMonth]} ${this.currentYear}`;
            }

            const tasks = Memora.Tasks.getTasks();
            const monthKey = `${this.currentYear}-${this.currentMonth}`;

            if (window.MemoraApi && Memora.Auth.isLoggedIn() && this.fetchingMonthKey !== monthKey && this.loadedMonthKey !== monthKey) {
                this.fetchingMonthKey = monthKey;
                const targetYear = this.currentYear;
                const targetMonth = this.currentMonth + 1;
                window.MemoraApi.Calendar.getUnified(targetMonth, targetYear).then(res => {
                    if (this.fetchingMonthKey === monthKey) {
                        this.fetchingMonthKey = null;
                    }
                    // Ignore stale response if user navigated to another month while in flight
                    if (`${this.currentYear}-${this.currentMonth}` !== monthKey) return;
                    if (res && res.success && Array.isArray(res.items)) {
                        this.loadedMonthKey = monthKey;
                        this.unifiedItems = res.items;
                        this.renderGridWithItems(res.items);
                    }
                }).catch(() => {
                    if (this.fetchingMonthKey === monthKey) this.fetchingMonthKey = null;
                });
            }

            if (this.loadedMonthKey === monthKey && Array.isArray(this.unifiedItems)) {
                this.renderGridWithItems(this.unifiedItems);
                return;
            }

            this.renderGridWithItems(tasks.map(t => ({
                id: t.id,
                itemType: "task",
                title: t.title,
                date: t.date,
                priority: t.priority,
                category: t.type,
                completed: t.completed,
                subject: t.subject,
                time: t.time
            })));
        },

        renderGridWithItems(items) {
            const grid = document.getElementById("calendarDaysGrid");
            if (!grid) return;
            const today = Memora.Utils.getToday();

            const firstDayIdx = new Date(this.currentYear, this.currentMonth, 1).getDay();
            const startCol = (firstDayIdx + 6) % 7;
            const daysInMonth = new Date(this.currentYear, this.currentMonth + 1, 0).getDate();
            const daysInPrevMonth = new Date(this.currentYear, this.currentMonth, 0).getDate();

            let cellsHtml = "";

            for (let i = startCol - 1; i >= 0; i--) {
                const dayNum = daysInPrevMonth - i;
                cellsHtml += `<div class="calendar-cell other-month"><span class="cal-cell-num">${dayNum}</span></div>`;
            }

            for (let d = 1; d <= daysInMonth; d++) {
                const mStr = String(this.currentMonth + 1).padStart(2, "0");
                const dStr = String(d).padStart(2, "0");
                const dateKey = `${this.currentYear}-${mStr}-${dStr}`;

                const dayItems = items.filter(t => t.date === dateKey);
                const isToday = dateKey === today;
                const isSelected = dateKey === this.selectedDate;

                let classes = "calendar-cell";
                if (isToday) classes += " is-today";
                if (isSelected) classes += " is-selected";

                let badges = "";
                dayItems.slice(0, 2).forEach(t => {
                    let pillClass = "cal-task-pill";
                    if (t.category === "Exam" || t.itemType === "event") pillClass += " exam";
                    else if (t.completed) pillClass += " done";
                    badges += `<span class="${pillClass}">${Memora.Utils.escapeHTML(t.title)}</span>`;
                });
                if (dayItems.length > 2) {
                    badges += `<span class="cal-task-pill">+${dayItems.length - 2} more</span>`;
                }

                cellsHtml += `
                    <div class="${classes}" data-cal-date="${dateKey}">
                        <div class="cal-cell-header">
                            <span class="cal-cell-num">${d}</span>
                            ${isToday ? `<span style="font-size:0.65rem; color:var(--sage); font-weight:700;">TODAY</span>` : ""}
                        </div>
                        <div class="cal-cell-badges">${badges}</div>
                    </div>
                `;
            }

            grid.innerHTML = cellsHtml;

            grid.querySelectorAll("[data-cal-date]").forEach(cell => {
                cell.addEventListener("click", () => {
                    this.selectedDate = cell.dataset.calDate;
                    this.render();
                    this.renderSelectedDayPanel();
                });
            });

            this.renderSelectedDayPanel();
        },

        renderSelectedDayPanel() {
            const panel = document.getElementById("calSelectedDayDetails");
            if (!panel) return;

            const items = (this.unifiedItems || Memora.Tasks.getTasks()).filter(t => t.date === this.selectedDate);
            const dateFormatted = Memora.Utils.formatDate(this.selectedDate);

            let tasksListHtml = "";
            if (items.length === 0) {
                tasksListHtml = `<p style="color:var(--text-muted); font-size:0.88rem;">No events or study sessions scheduled for ${dateFormatted}.</p>`;
            } else {
                tasksListHtml = items.map(t => `
                    <div class="task-card-item ${t.completed ? "is-completed" : ""}" style="margin-top: 8px;">
                        ${t.itemType === "event"
                            ? `<span style="width:22px; text-align:center; font-size:1rem;">🗓️</span>`
                            : `<button type="button" class="task-checkbox-btn ${t.completed ? "checked" : ""}" data-toggle-task="${t.id}">${t.completed ? "✓" : ""}</button>`
                        }
                        <div class="task-main-details">
                            <div class="task-title">${Memora.Utils.escapeHTML(t.title)}</div>
                            <div class="task-meta-sub">
                                <span>${Memora.Utils.escapeHTML(t.subject || t.category || "General")}</span>
                                ${t.time ? `<span>· ${Memora.Utils.formatTime(t.time)}</span>` : ""}
                                <span class="task-priority-pill priority-${(t.priority || "medium").toLowerCase()}">${t.priority || "Medium"}</span>
                            </div>
                        </div>
                    </div>
                `).join("");
            }

            panel.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px;">
                    <div>
                        <h3 style="font-size:1.1rem; font-weight:700;">Schedule for ${dateFormatted}</h3>
                        <p style="font-size:0.8rem; color:var(--text-muted);">${items.length} total items</p>
                    </div>
                    <button type="button" class="btn-sage" id="calAddDayTaskBtn" style="padding:6px 12px; font-size:0.82rem;">+ Add Task</button>
                </div>
                <div class="tasks-list-container">${tasksListHtml}</div>
            `;

            panel.querySelectorAll("[data-toggle-task]").forEach(btn => {
                btn.addEventListener("click", () => {
                    Memora.Tasks.toggleTask(btn.dataset.toggleTask);
                    if (this.unifiedItems) {
                        const itm = this.unifiedItems.find(x => String(x.id) === String(btn.dataset.toggleTask));
                        if (itm) itm.completed = !itm.completed;
                    }
                    this.renderSelectedDayPanel();
                });
            });

            const addBtn = panel.querySelector("#calAddDayTaskBtn");
            if (addBtn) {
                addBtn.addEventListener("click", () => {
                    Memora.TaskModal.open();
                    const dateInput = document.getElementById("taskInputDate");
                    if (dateInput) dateInput.value = this.selectedDate;
                });
            }
        }
    };

    /* =====================================================
       4. TASKS MANAGEMENT MODULE (tasks.html)
       ===================================================== */
    const PersonalTasks = {
        filter: "all",
        search: "",
        sort: "due_asc",

        init() {
            const searchInput = document.getElementById("taskSearchInput");
            const sortSelect = document.getElementById("taskSortSelect");

            if (searchInput) {
                searchInput.addEventListener("input", (e) => {
                    this.search = e.target.value.trim().toLowerCase();
                    this.renderList();
                });
            }

            if (sortSelect) {
                sortSelect.addEventListener("change", (e) => {
                    this.sort = e.target.value;
                    this.renderList();
                });
            }

            document.querySelectorAll("[data-task-filter]").forEach(btn => {
                btn.addEventListener("click", () => {
                    document.querySelectorAll("[data-task-filter]").forEach(b => b.classList.remove("active"));
                    btn.classList.add("active");
                    this.filter = btn.dataset.taskFilter;
                    this.renderList();
                });
            });
        },

        render() {
            this.renderStats();
            this.renderList();
        },

        renderStats() {
            const stats = Memora.Tasks.computeStatistics("Personal");
            this.setText("taskStatTotal", stats.total);
            this.setText("taskStatPending", stats.pending);
            this.setText("taskStatCompleted", stats.completed);
            this.setText("taskStatOverdue", stats.overdue);
        },

        setText(id, val) {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        },

        renderList() {
            const container = document.getElementById("tasksDynamicList");
            if (!container) return;

            let tasks = Memora.Tasks.getTasks().filter(t => t.workspace.toLowerCase() === "personal");
            const today = Memora.Utils.getToday();

            // Filter
            if (this.filter === "pending") tasks = tasks.filter(t => !t.completed);
            else if (this.filter === "completed") tasks = tasks.filter(t => t.completed);
            else if (this.filter === "overdue") tasks = tasks.filter(t => !t.completed && t.date < today);
            else if (this.filter === "high") tasks = tasks.filter(t => t.priority === "High");

            // Search
            if (this.search) {
                tasks = tasks.filter(t =>
                    t.title.toLowerCase().includes(this.search) ||
                    t.subject.toLowerCase().includes(this.search) ||
                    (t.description && t.description.toLowerCase().includes(this.search))
                );
            }

            // Sort
            tasks.sort((a, b) => {
                if (this.sort === "due_asc") return a.date.localeCompare(b.date);
                if (this.sort === "due_desc") return b.date.localeCompare(a.date);
                if (this.sort === "priority") {
                    const weight = { High: 3, Medium: 2, Low: 1 };
                    return (weight[b.priority] || 0) - (weight[a.priority] || 0);
                }
                if (this.sort === "title") return a.title.localeCompare(b.title);
                if (this.sort === "created") return new Date(b.createdAt) - new Date(a.createdAt);
                return 0;
            });

            if (tasks.length === 0) {
                container.innerHTML = `
                    <div style="padding: 48px; text-align: center; color: var(--text-muted); background: var(--bg-surface); border-radius: var(--radius-xl); border: 1px solid var(--border-subtle);">
                        <p style="font-size: 1.1rem; margin-bottom: 6px;">No tasks match your current criteria.</p>
                        <button type="button" class="btn-sage" data-create-task style="margin-top: 10px;">+ Create a New Task</button>
                    </div>
                `;
                Memora.TaskModal.bindTriggers();
                return;
            }

            container.innerHTML = tasks.map(t => `
                <div class="task-card-item ${t.completed ? "is-completed" : ""}">
                    <button type="button" class="task-checkbox-btn ${t.completed ? "checked" : ""}" data-toggle-task="${t.id}">
                        ${t.completed ? "✓" : ""}
                    </button>

                    <div class="task-main-details">
                        <div class="task-title">${Memora.Utils.escapeHTML(t.title)}</div>
                        <div class="task-meta-sub">
                            <span>📚 ${Memora.Utils.escapeHTML(t.subject)}</span>
                            <span>📅 ${Memora.Utils.formatDate(t.date)}</span>
                            ${t.time ? `<span>⏰ ${Memora.Utils.formatTime(t.time)}</span>` : ""}
                            <span class="task-priority-pill priority-${t.priority.toLowerCase()}">${t.priority}</span>
                        </div>
                        ${t.description ? `<p style="font-size:0.8rem; color:var(--text-secondary); margin-top:4px;">${Memora.Utils.escapeHTML(t.description)}</p>` : ""}
                    </div>

                    <div class="task-card-actions">
                        <button type="button" class="action-btn-sm" data-edit-task="${t.id}" title="Edit task">✏️</button>
                        <button type="button" class="action-btn-sm" data-delete-task="${t.id}" title="Delete task">🗑️</button>
                    </div>
                </div>
            `).join("");

            container.querySelectorAll("[data-toggle-task]").forEach(btn => {
                btn.addEventListener("click", async () => {
                    try {
                        await Memora.Tasks.toggleTask(btn.dataset.toggleTask);
                    } catch (err) {
                        Memora.Toast.show("Error: " + err.message);
                    }
                });
            });

            container.querySelectorAll("[data-edit-task]").forEach(btn => {
                btn.addEventListener("click", () => Memora.TaskModal.open(btn.dataset.editTask));
            });

            container.querySelectorAll("[data-delete-task]").forEach(btn => {
                btn.addEventListener("click", async () => {
                    if (window.confirm("Are you sure you want to delete this study task?")) {
                        try {
                            await Memora.Tasks.deleteTask(btn.dataset.deleteTask);
                        } catch (err) {
                            Memora.Toast.show("Error: " + err.message);
                        }
                    }
                });
            });
        }
    };

    /* =====================================================
       5. PROGRESS & ANALYTICS MODULE (progress.html)
       ===================================================== */
    const PersonalProgress = {
        render() {
            const container = document.getElementById("personalProgressView");
            if (!container) return;

            const stats = Memora.Tasks.computeStatistics("Personal");

            // Overall completion
            const pctEl = document.getElementById("progressOverallPct");
            const fillEl = document.getElementById("progressOverallFill");
            const subTitleEl = document.getElementById("progressOverallSubtitle");

            if (pctEl) pctEl.textContent = `${stats.percentage}%`;
            if (fillEl) fillEl.style.width = `${stats.percentage}%`;
            if (subTitleEl) {
                subTitleEl.textContent = `${stats.completed} of ${stats.total} total academic tasks completed.`;
            }

            // Weekly Trend Chart
            const chartRow = document.getElementById("progressTrendsRow");
            if (chartRow) {
                const maxCount = Math.max(1, ...stats.weeklyTrends.map(w => w.completedCount));
                chartRow.innerHTML = stats.weeklyTrends.map(day => {
                    const barHeightPct = Math.round((day.completedCount / maxCount) * 100);
                    return `
                        <div class="chart-bar-col ${day.isToday ? "is-today" : ""}">
                            <span style="font-size:0.75rem; font-weight:700; color:var(--text-secondary);">${day.completedCount}</span>
                            <div class="chart-bar-stem" style="height: ${Math.max(8, barHeightPct)}%;"></div>
                            <span class="chart-bar-label">${day.dayName}</span>
                        </div>
                    `;
                }).join("");
            }

            // Subject Breakdown List
            const subjectContainer = document.getElementById("progressSubjectsContainer");
            if (subjectContainer) {
                if (stats.subjects.length === 0) {
                    subjectContainer.innerHTML = `<p style="color:var(--text-muted); font-size:0.85rem;">No subject statistics yet.</p>`;
                } else {
                    subjectContainer.innerHTML = stats.subjects.map(s => `
                        <div class="subject-bar-item">
                            <div class="subject-bar-header">
                                <span>${Memora.Utils.escapeHTML(s.name)}</span>
                                <span>${s.completed}/${s.total} (${s.percentage}%)</span>
                            </div>
                            <div class="subject-track">
                                <div class="subject-fill" style="width: ${s.percentage}%;"></div>
                            </div>
                        </div>
                    `).join("");
                }
            }

            // Topics At Risk List
            const riskContainer = document.getElementById("progressRiskContainer");
            if (riskContainer) {
                if (stats.overdueList.length === 0) {
                    riskContainer.innerHTML = `<p style="color:var(--sage); font-size:0.85rem;">🎉 Excellent! No overdue topics or tasks at risk.</p>`;
                } else {
                    riskContainer.innerHTML = stats.overdueList.map(t => `
                        <div style="padding:10px 14px; background:var(--bg-inset); border-radius:var(--radius-md); margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <strong style="font-size:0.9rem; color:#DC2626;">⚠️ ${Memora.Utils.escapeHTML(t.title)}</strong>
                                <div style="font-size:0.75rem; color:var(--text-muted);">${Memora.Utils.escapeHTML(t.subject)} · Due ${Memora.Utils.formatDate(t.date)}</div>
                            </div>
                            <button type="button" class="btn-outline" data-toggle-task="${t.id}" style="padding:4px 10px; font-size:0.78rem;">Mark Done</button>
                        </div>
                    `).join("");

                    riskContainer.querySelectorAll("[data-toggle-task]").forEach(btn => {
                        btn.addEventListener("click", () => Memora.Tasks.toggleTask(btn.dataset.toggleTask));
                    });
                }
            }
        }
    };

    /* =====================================================
       6. DOCUMENT VAULT MODULE (vault.html)
       ===================================================== */
    const PersonalVault = {
        activeCategory: "All",
        searchQuery: "",

        init() {
            const dropzone = document.getElementById("vaultDropzone");
            const fileInput = document.getElementById("vaultFileInput");
            const searchInput = document.getElementById("vaultSearchInput");

            if (dropzone && fileInput) {
                dropzone.addEventListener("click", () => fileInput.click());

                dropzone.addEventListener("dragover", (e) => {
                    e.preventDefault();
                    dropzone.classList.add("drag-over");
                });

                dropzone.addEventListener("dragleave", () => {
                    dropzone.classList.remove("drag-over");
                });

                dropzone.addEventListener("drop", async (e) => {
                    e.preventDefault();
                    dropzone.classList.remove("drag-over");
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        await this.handleUpload(e.dataTransfer.files[0]);
                    }
                });

                fileInput.addEventListener("change", async () => {
                    if (fileInput.files && fileInput.files.length > 0) {
                        await this.handleUpload(fileInput.files[0]);
                        fileInput.value = "";
                    }
                });
            }

            if (searchInput) {
                searchInput.addEventListener("input", (e) => {
                    this.searchQuery = e.target.value.trim();
                    this.renderDocuments();
                });
            }

            document.querySelectorAll("[data-vault-category]").forEach(btn => {
                btn.addEventListener("click", () => {
                    document.querySelectorAll("[data-vault-category]").forEach(b => b.classList.remove("active"));
                    btn.classList.add("active");
                    this.activeCategory = btn.dataset.vaultCategory;
                    this.renderDocuments();
                });
            });
        },

        async handleUpload(file) {
            try {
                const categorySelect = document.getElementById("vaultCategorySelect");
                const cat = categorySelect ? categorySelect.value : "Lecture Notes";
                await VaultDB.saveDocument(file, cat);
                Memora.Toast.show(`Uploaded "${file.name}" to Document Vault`);
                this.renderDocuments();
            } catch (err) {
                console.error("Upload error:", err);
                Memora.Toast.show("Could not upload file: " + err.message);
            }
        },

        async renderDocuments() {
            const container = document.getElementById("vaultDocumentsGrid");
            if (!container) return;

            const docs = await VaultDB.getDocuments(this.activeCategory, this.searchQuery);

            if (docs.length === 0) {
                container.innerHTML = `
                    <div style="grid-column: 1/-1; padding: 48px; text-align: center; color: var(--text-muted); background: var(--bg-surface); border-radius: var(--radius-xl); border: 1px solid var(--border-subtle);">
                        <p style="font-size: 1.1rem; margin-bottom: 6px;">No documents found in this view.</p>
                        <p style="font-size: 0.85rem;">Drag and drop PDFs, slides, or syllabus notes into the dropzone above.</p>
                    </div>
                `;
                return;
            }

            container.innerHTML = docs.map(d => {
                const sizeStr = d.size > 1048576 ? `${(d.size / 1048576).toFixed(1)} MB` : `${Math.round(d.size / 1024)} KB`;
                let icon = "📄";
                if (d.type.includes("pdf")) icon = "📑";
                else if (d.type.includes("image")) icon = "🖼️";
                else if (d.type.includes("presentation") || d.type.includes("powerpoint")) icon = "📊";

                return `
                    <div class="vault-doc-card">
                        <div class="vault-doc-top">
                            <div class="vault-doc-icon">${icon}</div>
                            <div class="vault-doc-meta">
                                <h4>${Memora.Utils.escapeHTML(d.name)}</h4>
                                <span>${d.category} · ${sizeStr}</span>
                            </div>
                        </div>
                        <div class="vault-doc-bottom">
                            <span style="color:var(--text-muted);">${Memora.Utils.formatDate(d.createdAt.substring(0, 10))}</span>
                            <div style="display:flex; gap:6px;">
                                <button type="button" class="btn-outline" data-download-doc="${d.id}" style="padding:4px 8px; font-size:0.75rem;">Download</button>
                                <button type="button" class="btn-icon" data-delete-doc="${d.id}" style="width:28px; height:28px; font-size:0.75rem;" title="Delete">🗑️</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join("");

            container.querySelectorAll("[data-download-doc]").forEach(btn => {
                btn.addEventListener("click", () => VaultDB.downloadDocument(btn.dataset.downloadDoc));
            });

            container.querySelectorAll("[data-delete-doc]").forEach(btn => {
                btn.addEventListener("click", async () => {
                    if (window.confirm("Are you sure you want to delete this document from your vault?")) {
                        await VaultDB.deleteDocument(btn.dataset.deleteDoc);
                        Memora.Toast.show("Document deleted");
                        this.renderDocuments();
                    }
                });
            });
        }
    };

    /* =====================================================
       7. PERSONAL PROFILE MODULE (profile.html)
       ===================================================== */
    const PersonalProfile = {
        render() {
            const container = document.getElementById("personalProfileView");
            if (!container) return;

            const profile = Memora.Profile.getProfile();

            this.setText("profDisplayName", profile.name);
            this.setText("profDisplayEmail", profile.email);
            this.setText("profDisplayCourse", profile.course);
            this.setText("profDisplayYear", profile.year);
            this.setText("profDisplayCollege", profile.college);

            const avatar = document.getElementById("profDisplayAvatar");
            if (avatar) avatar.textContent = Memora.Profile.getInitials(profile.name);

            // Workspace Switcher Button
            const switchBtn = document.getElementById("profileSwitchWorkspaceBtn");
            if (switchBtn && !switchBtn.dataset.bound) {
                switchBtn.dataset.bound = "true";
                switchBtn.addEventListener("click", () => {
                    Memora.Workspace.switchTo("collaborative");
                });
            }

            // Edit Profile Trigger
            const editBtn = document.getElementById("profileEditBtn");
            if (editBtn && !editBtn.dataset.bound) {
                editBtn.dataset.bound = "true";
                editBtn.addEventListener("click", () => this.openEditModal());
            }

            // Logout
            const logoutBtn = document.getElementById("profileLogoutBtn");
            if (logoutBtn && !logoutBtn.dataset.bound) {
                logoutBtn.dataset.bound = "true";
                logoutBtn.addEventListener("click", () => {
                    if (window.confirm("Are you sure you want to log out of Memora?")) {
                        Memora.Auth.logout();
                    }
                });
            }
        },

        setText(id, val) {
            const el = document.getElementById(id);
            if (el) el.textContent = val || "—";
        },

        openEditModal() {
            let modal = document.getElementById("editProfileModalOverlay");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "editProfileModalOverlay";
                modal.className = "global-modal-overlay";
                modal.innerHTML = `
                    <div class="global-modal-box">
                        <div class="modal-header">
                            <div class="modal-header-text">
                                <p>STUDENT PROFILE</p>
                                <h2>Edit Profile Information</h2>
                            </div>
                            <button type="button" class="modal-close-btn" id="editProfileCloseBtn">×</button>
                        </div>
                        <form id="editProfileForm">
                            <div class="form-group">
                                <label for="editProfName">Full Name</label>
                                <input type="text" id="editProfName" required>
                            </div>
                            <div class="form-group">
                                <label for="editProfEmail">Email Address</label>
                                <input type="email" id="editProfEmail" disabled style="opacity:0.7; cursor:not-allowed;">
                            </div>
                            <div class="form-row">
                                <div class="form-group">
                                    <label for="editProfCourse">Course / Major</label>
                                    <input type="text" id="editProfCourse" required>
                                </div>
                                <div class="form-group">
                                    <label for="editProfYear">Year</label>
                                    <input type="text" id="editProfYear" required>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="editProfCollege">University / College</label>
                                <input type="text" id="editProfCollege" required>
                            </div>
                            <div class="modal-actions">
                                <button type="button" class="btn-outline" id="editProfileCancelBtn">Cancel</button>
                                <button type="submit" class="btn-primary" id="editProfileSubmitBtn">Save Changes</button>
                            </div>
                        </form>
                    </div>
                `;
                document.body.appendChild(modal);

                const close = () => modal.classList.remove("show");
                modal.querySelector("#editProfileCloseBtn").addEventListener("click", close);
                modal.querySelector("#editProfileCancelBtn").addEventListener("click", close);

                modal.querySelector("#editProfileForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const saveBtn = modal.querySelector("#editProfileSubmitBtn");
                    const payload = {
                        name: modal.querySelector("#editProfName").value.trim(),
                        course: modal.querySelector("#editProfCourse").value.trim(),
                        year: modal.querySelector("#editProfYear").value.trim(),
                        college: modal.querySelector("#editProfCollege").value.trim()
                    };
                    try {
                        saveBtn.disabled = true;
                        saveBtn.textContent = "Saving...";
                        if (window.MemoraApi && Memora.Auth.isLoggedIn()) {
                            const res = await window.MemoraApi.Auth.updateProfile(payload);
                            if (res && res.success && res.user) {
                                Memora.Profile.saveProfile(res.user);
                            }
                        } else {
                            Memora.Profile.saveProfile(payload);
                        }
                        close();
                        Memora.Toast.show("Profile updated successfully");
                        this.render();
                    } catch (err) {
                        Memora.Toast.show("Failed to update profile: " + err.message);
                    } finally {
                        saveBtn.disabled = false;
                        saveBtn.textContent = "Save Changes";
                    }
                });
            }

            const p = Memora.Profile.getProfile();
            modal.querySelector("#editProfName").value = p.name;
            modal.querySelector("#editProfEmail").value = p.email;
            modal.querySelector("#editProfCourse").value = p.course;
            modal.querySelector("#editProfYear").value = p.year;
            modal.querySelector("#editProfCollege").value = p.college;
            modal.classList.add("show");
        }
    };

    /* =====================================================
       8. GLOBAL DISPATCH & REACTIVE INITIALIZATION
       ===================================================== */
    function renderPersonalModules() {
        PersonalDashboard.render();
        PersonalCalendar.render();
        PersonalTasks.render();
        PersonalProgress.render();
        PersonalVault.renderDocuments();
        PersonalProfile.render();
    }

    document.addEventListener("DOMContentLoaded", () => {
        if (!Memora.Auth.requireAuth()) return;

        PersonalDashboard.init();
        PersonalCalendar.init();
        PersonalTasks.init();
        PersonalVault.init();
        renderPersonalModules();

        // Sync user session & tasks with MongoDB
        Memora.Auth.refreshSession().then(() => renderPersonalModules());
        if (Memora.Tasks && Memora.Tasks.syncWithBackend) {
            Memora.Tasks.syncWithBackend().then(() => {
                renderPersonalModules();
            });
        }

        window.addEventListener("memoraTasksUpdated", () => {
            PersonalCalendar.loadedMonthKey = null;
            renderPersonalModules();
        });
        window.addEventListener("memoraProfileUpdated", () => renderPersonalModules());
    });

    window.MemoraPersonal = {
        Dashboard: PersonalDashboard,
        Calendar: PersonalCalendar,
        Tasks: PersonalTasks,
        Progress: PersonalProgress,
        Vault: PersonalVault,
        Profile: PersonalProfile,
        VaultDB: VaultDB
    };

})(window);
