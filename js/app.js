/* =========================================================
   MEMORA — SHARED CORE APPLICATION ENGINE (app.js)
   Centralized State, Theme, Auth, Tasks, and UI Utilities
   ========================================================= */

(function (window) {
    "use strict";

    /* =====================================================
       1. CONSTANTS & KEYS
       ===================================================== */
    const STORAGE_KEYS = {
        THEME: "memora_theme",
        LEGACY_THEME: "theme",
        AUTH: "memora_logged_in",
        USER_PROFILE: "memora_user_profile",
        ACTIVE_WORKSPACE: "memora_active_workspace", // 'personal' or 'collaborative'
        TARGET_WORKSPACE: "memora_target_workspace", // for post-login destination
        TASKS: "memoraTasks"
    };

    /* =====================================================
       2. THEME CONTROLLER
       ===================================================== */
    const ThemeManager = {
        init() {
            const saved = localStorage.getItem(STORAGE_KEYS.THEME) || localStorage.getItem(STORAGE_KEYS.LEGACY_THEME);
            const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
            const isDark = saved === "dark" || (!saved && prefersDark);
            this.setDark(isDark);

            document.addEventListener("DOMContentLoaded", () => {
                this.bindToggles();
                this.updateUI(isDark);
            });
        },

        isDark() {
            return document.documentElement.classList.contains("dark-mode");
        },

        setDark(isDark) {
            if (isDark) {
                document.documentElement.classList.add("dark-mode");
                localStorage.setItem(STORAGE_KEYS.THEME, "dark");
                localStorage.setItem(STORAGE_KEYS.LEGACY_THEME, "dark");
            } else {
                document.documentElement.classList.remove("dark-mode");
                localStorage.setItem(STORAGE_KEYS.THEME, "light");
                localStorage.setItem(STORAGE_KEYS.LEGACY_THEME, "light");
            }
            this.updateUI(isDark);
        },

        toggle() {
            this.setDark(!this.isDark());
        },

        bindToggles() {
            document.querySelectorAll("#themeToggle, .theme-toggle, [data-theme-toggle]").forEach(btn => {
                if (btn.dataset.themeBound) return;
                btn.dataset.themeBound = "true";
                btn.addEventListener("click", () => this.toggle());
            });
        },

        updateUI(isDark) {
            const icon = document.getElementById("themeIcon");
            const text = document.getElementById("themeText");
            if (icon) icon.textContent = isDark ? "☀️" : "🌙";
            if (text) text.textContent = isDark ? "Light Mode" : "Dark Mode";

            document.querySelectorAll("#themeToggle, .theme-toggle").forEach(btn => {
                btn.setAttribute("aria-pressed", isDark ? "true" : "false");
            });
        }
    };

    // Immediate theme execution to prevent render flash
    ThemeManager.init();

    /* =====================================================
       3. AUTH & SESSION MANAGER
       ===================================================== */
    const AuthManager = {
        isLoggedIn() {
            return localStorage.getItem(STORAGE_KEYS.AUTH) === "true";
        },

        login(userData, targetWorkspace) {
            localStorage.setItem(STORAGE_KEYS.AUTH, "true");
            if (userData) {
                ProfileManager.saveProfile(userData);
            }
            if (targetWorkspace) {
                WorkspaceManager.setActiveWorkspace(targetWorkspace);
            }
        },

        logout() {
            localStorage.removeItem(STORAGE_KEYS.AUTH);
            ToastManager.show("Logged out successfully");
            // Determine relative path to login.html
            const inSubdir = window.location.pathname.includes("/personal/") || window.location.pathname.includes("/collaborative/");
            window.location.href = inSubdir ? "../login.html" : "login.html";
        },

        requireAuth() {
            if (!this.isLoggedIn()) {
                const inSubdir = window.location.pathname.includes("/personal/") || window.location.pathname.includes("/collaborative/");
                window.location.href = inSubdir ? "../login.html" : "login.html";
                return false;
            }
            return true;
        }
    };

    /* =====================================================
       4. WORKSPACE CONTROLLER
       ===================================================== */
    const WorkspaceManager = {
        getActiveWorkspace() {
            const val = localStorage.getItem(STORAGE_KEYS.ACTIVE_WORKSPACE);
            return (val === "collaborative" || val === "Collaborative") ? "collaborative" : "personal";
        },

        setActiveWorkspace(workspace) {
            const normalized = (workspace || "personal").toLowerCase();
            localStorage.setItem(STORAGE_KEYS.ACTIVE_WORKSPACE, normalized);
            window.dispatchEvent(new CustomEvent("memoraWorkspaceChanged", { detail: normalized }));
        },

        getTargetWorkspace() {
            return localStorage.getItem(STORAGE_KEYS.TARGET_WORKSPACE) || "personal";
        },

        setTargetWorkspace(workspace) {
            localStorage.setItem(STORAGE_KEYS.TARGET_WORKSPACE, (workspace || "personal").toLowerCase());
        },

        // Seamless Workspace Switcher without re-logging in
        switchTo(targetWorkspace) {
            const target = (targetWorkspace || "personal").toLowerCase();
            this.setActiveWorkspace(target);

            const isCurrentPersonal = window.location.pathname.includes("/personal/");
            const isCurrentCollab = window.location.pathname.includes("/collaborative/");

            if (target === "collaborative") {
                if (isCurrentPersonal) {
                    window.location.href = "../collaborative/dashboard.html";
                } else if (!isCurrentCollab) {
                    window.location.href = "collaborative/dashboard.html";
                }
            } else {
                if (isCurrentCollab) {
                    window.location.href = "../personal/dashboard.html";
                } else if (!isCurrentPersonal) {
                    window.location.href = "personal/dashboard.html";
                }
            }
        }
    };

    /* =====================================================
       5. PROFILE MANAGER
       ===================================================== */
    const ProfileManager = {
        getDefaultProfile() {
            return {
                name: "Janwi Kumari",
                email: "janwi@student.edu",
                course: "B.Tech Computer Science",
                year: "3rd Year",
                college: "Institute of Technology",
                role: "Lead Student Researcher",
                workspace: "personal"
            };
        },

        getProfile() {
            try {
                const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_PROFILE));
                return Object.assign(this.getDefaultProfile(), saved || {});
            } catch (e) {
                return this.getDefaultProfile();
            }
        },

        saveProfile(data) {
            const current = this.getProfile();
            const updated = Object.assign({}, current, data);
            localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(updated));
            window.dispatchEvent(new CustomEvent("memoraProfileUpdated", { detail: updated }));
            return updated;
        },

        getInitials(name) {
            if (!name) return "JK";
            return name
                .split(" ")
                .filter(Boolean)
                .map(part => part.charAt(0))
                .join("")
                .substring(0, 2)
                .toUpperCase() || "JK";
        }
    };

    /* =====================================================
       6. CORE TASK DATA SYSTEM (Shared across all modules)
       ===================================================== */
    function getToday() {
        const d = new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function addDays(dateStr, days) {
        const d = new Date(dateStr + "T00:00:00");
        d.setDate(d.getDate() + days);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function createId() {
        return "task_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 6);
    }

    function getInitialTasks() {
        const today = getToday();
        const yesterday = addDays(today, -1);
        const twoDaysAgo = addDays(today, -2);
        const tomorrow = addDays(today, 1);
        const inThreeDays = addDays(today, 3);
        const inFiveDays = addDays(today, 5);

        return [
            {
                id: "seed-task-1",
                title: "Binary Search Tree Implementation",
                subject: "Data Structures",
                description: "Implement recursive BST insertion, search, and in-order traversals.",
                date: today,
                time: "10:00",
                priority: "High",
                type: "Study",
                workspace: "Personal",
                completed: true,
                completedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
                createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
            },
            {
                id: "seed-task-2",
                title: "Database Normalization (BCNF & 3NF)",
                subject: "DBMS",
                description: "Solve decomposition problems and functional dependency reductions.",
                date: yesterday,
                time: "14:30",
                priority: "Medium",
                type: "Revision",
                workspace: "Personal",
                completed: true,
                completedAt: new Date(Date.now() - 86400000).toISOString(),
                createdAt: new Date(Date.now() - 86400000 * 3).toISOString()
            },
            {
                id: "seed-task-3",
                title: "Graph Traversal Algorithms (BFS/DFS)",
                subject: "Algorithms",
                description: "Practice shortest-path and cycle detection problems.",
                date: today,
                time: "16:00",
                priority: "High",
                type: "Assignment",
                workspace: "Personal",
                completed: false,
                completedAt: null,
                createdAt: new Date(Date.now() - 86400000).toISOString()
            },
            {
                id: "seed-task-4",
                title: "Operating Systems Memory Management",
                subject: "Operating Systems",
                description: "Review virtual memory, page replacement algorithms, and TLB caches.",
                date: tomorrow,
                time: "11:00",
                priority: "High",
                type: "Study",
                workspace: "Personal",
                completed: false,
                completedAt: null,
                createdAt: new Date().toISOString()
            },
            {
                id: "seed-task-5",
                title: "Distributed Systems Consensus Paper",
                subject: "Cloud Computing",
                description: "Draft summary of Raft consensus protocol for peer group review.",
                date: inThreeDays,
                time: "15:00",
                priority: "Medium",
                type: "Study",
                workspace: "Collaborative",
                completed: false,
                completedAt: null,
                createdAt: new Date().toISOString()
            }
        ];
    }

    const TaskStorage = {
        getTasks() {
            try {
                const raw = localStorage.getItem(STORAGE_KEYS.TASKS);
                if (!raw) {
                    const initial = getInitialTasks();
                    this.saveTasks(initial);
                    return initial;
                }
                const parsed = JSON.parse(raw);
                if (!Array.isArray(parsed) || parsed.length === 0) {
                    const initial = getInitialTasks();
                    this.saveTasks(initial);
                    return initial;
                }
                return parsed.map(t => ({
                    id: String(t.id || createId()),
                    title: t.title || t.name || "Untitled Task",
                    subject: t.subject || "General",
                    description: t.description || "",
                    date: t.date || getToday(),
                    time: t.time || "",
                    priority: (t.priority || "Medium"),
                    type: t.type || "Study",
                    workspace: t.workspace || "Personal",
                    completed: Boolean(t.completed),
                    completedAt: t.completedAt || (t.completed ? new Date().toISOString() : null),
                    createdAt: t.createdAt || new Date().toISOString()
                }));
            } catch (err) {
                console.error("TaskStorage load error:", err);
                return [];
            }
        },

        saveTasks(tasks) {
            try {
                localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
                window.dispatchEvent(new CustomEvent("memoraTasksUpdated", { detail: tasks }));
            } catch (err) {
                console.error("TaskStorage save error:", err);
            }
        },

        createTask(data) {
            const tasks = this.getTasks();
            const newTask = {
                id: createId(),
                title: (data.title || "Untitled Task").trim(),
                subject: (data.subject || "General").trim(),
                description: (data.description || "").trim(),
                date: data.date || getToday(),
                time: data.time || "",
                priority: data.priority || "Medium",
                type: data.type || "Study",
                workspace: data.workspace || (WorkspaceManager.getActiveWorkspace() === "collaborative" ? "Collaborative" : "Personal"),
                completed: false,
                completedAt: null,
                createdAt: new Date().toISOString()
            };
            tasks.push(newTask);
            this.saveTasks(tasks);
            ToastManager.show(`Task created: "${newTask.title}"`);
            return newTask;
        },

        updateTask(id, data) {
            const tasks = this.getTasks();
            const idx = tasks.findIndex(t => String(t.id) === String(id));
            if (idx === -1) return null;

            tasks[idx] = Object.assign({}, tasks[idx], {
                title: (data.title !== undefined ? data.title : tasks[idx].title).trim(),
                subject: (data.subject !== undefined ? data.subject : tasks[idx].subject).trim(),
                description: (data.description !== undefined ? data.description : tasks[idx].description).trim(),
                date: data.date || tasks[idx].date,
                time: data.time !== undefined ? data.time : tasks[idx].time,
                priority: data.priority || tasks[idx].priority,
                type: data.type || tasks[idx].type,
                workspace: data.workspace || tasks[idx].workspace
            });

            this.saveTasks(tasks);
            ToastManager.show(`Task updated: "${tasks[idx].title}"`);
            return tasks[idx];
        },

        deleteTask(id) {
            let tasks = this.getTasks();
            const initialLen = tasks.length;
            tasks = tasks.filter(t => String(t.id) !== String(id));
            if (tasks.length !== initialLen) {
                this.saveTasks(tasks);
                ToastManager.show("Task deleted");
                return true;
            }
            return false;
        },

        toggleTask(id, forceValue) {
            const tasks = this.getTasks();
            const task = tasks.find(t => String(t.id) === String(id));
            if (!task) return null;

            const next = typeof forceValue === "boolean" ? forceValue : !task.completed;
            task.completed = next;
            task.completedAt = next ? new Date().toISOString() : null;

            this.saveTasks(tasks);
            ToastManager.show(next ? `Completed: "${task.title}" 🎉` : `Task marked pending`);
            return task;
        },

        /* Real-Time Calculation Engine */
        computeStatistics(workspaceFilter) {
            let tasks = this.getTasks();
            if (workspaceFilter && workspaceFilter !== "All") {
                tasks = tasks.filter(t => t.workspace.toLowerCase() === workspaceFilter.toLowerCase());
            }

            const today = getToday();
            const total = tasks.length;
            const completedList = tasks.filter(t => t.completed);
            const completed = completedList.length;
            const pendingList = tasks.filter(t => !t.completed);
            const pending = pendingList.length;
            const overdueList = pendingList.filter(t => t.date < today);
            const overdue = overdueList.length;

            const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

            // True consecutive day streak calculation
            const completionDates = new Set();
            completedList.forEach(t => {
                if (t.completedAt) {
                    completionDates.add(t.completedAt.substring(0, 10));
                }
            });

            let streak = 0;
            let checkDate = today;
            // If nothing completed today yet, check starting from yesterday
            if (!completionDates.has(today)) {
                checkDate = addDays(today, -1);
            }
            while (completionDates.has(checkDate)) {
                streak++;
                checkDate = addDays(checkDate, -1);
            }

            // Real study time calculation:
            // High priority task = 90 min (1.5h), Medium = 60 min (1.0h), Low = 30 min (0.5h)
            let totalMinutes = 0;
            completedList.forEach(t => {
                if (t.priority === "High") totalMinutes += 90;
                else if (t.priority === "Low") totalMinutes += 30;
                else totalMinutes += 60;
            });
            const studyHours = Math.round(totalMinutes / 60);

            // Subject breakdown
            const subjectMap = {};
            tasks.forEach(t => {
                const sub = t.subject || "General";
                if (!subjectMap[sub]) subjectMap[sub] = { total: 0, completed: 0 };
                subjectMap[sub].total++;
                if (t.completed) subjectMap[sub].completed++;
            });
            const subjects = Object.keys(subjectMap).map(sub => {
                const item = subjectMap[sub];
                return {
                    name: sub,
                    total: item.total,
                    completed: item.completed,
                    percentage: item.total === 0 ? 0 : Math.round((item.completed / item.total) * 100)
                };
            }).sort((a, b) => b.total - a.total);

            // 7-Day Completion Trends
            const weeklyTrends = [];
            for (let i = 6; i >= 0; i--) {
                const dStr = addDays(today, -i);
                const dObj = new Date(dStr + "T00:00:00");
                const dayName = dObj.toLocaleDateString("en-US", { weekday: "short" });
                const count = completedList.filter(t => t.completedAt && t.completedAt.startsWith(dStr)).length;
                weeklyTrends.push({
                    date: dStr,
                    dayName: dayName,
                    isToday: i === 0,
                    completedCount: count
                });
            }

            // Nearest upcoming examination (only genuine Exam type tasks)
            const upcomingPending = pendingList
                .filter(t => t.date >= today)
                .sort((a, b) => a.date.localeCompare(b.date));

            const nearestExam = upcomingPending.find(t => t.type === "Exam") || null;

            return {
                total,
                completed,
                pending,
                overdue,
                percentage,
                streak,
                studyHours,
                subjects,
                weeklyTrends,
                overdueList,
                nearestExam
            };
        }
    };

    /* =====================================================
       7. TOAST NOTIFICATION SERVICE
       ===================================================== */
    const ToastManager = {
        show(message, duration = 3000) {
            let toast = document.getElementById("memoraToast");
            if (!toast) {
                toast = document.createElement("div");
                toast.id = "memoraToast";
                toast.className = "memora-toast";
                document.body.appendChild(toast);
            }
            toast.textContent = message;
            toast.classList.add("show");

            clearTimeout(toast._timer);
            toast._timer = setTimeout(() => {
                toast.classList.remove("show");
            }, duration);
        }
    };

    /* =====================================================
       8. GLOBAL PROFILE DROPDOWN MENU
       ===================================================== */
    const ProfileMenu = {
        init() {
            document.addEventListener("DOMContentLoaded", () => {
                this.mountDropdown();
                this.bindTriggers();
            });
        },

        mountDropdown() {
            if (document.getElementById("memoraProfileMenu")) return;

            const menu = document.createElement("div");
            menu.id = "memoraProfileMenu";
            menu.className = "memora-profile-menu";

            const profile = ProfileManager.getProfile();
            const activeWorkspace = WorkspaceManager.getActiveWorkspace();

            menu.innerHTML = `
                <div class="profile-menu-header">
                    <div class="profile-menu-avatar" id="menuProfileAvatar">${ProfileManager.getInitials(profile.name)}</div>
                    <div class="profile-menu-details">
                        <strong id="menuProfileName">${escapeHTML(profile.name)}</strong>
                        <span id="menuProfileEmail">${escapeHTML(profile.email)}</span>
                    </div>
                </div>

                <div class="profile-menu-section-title">Current Workspace</div>
                <button type="button" class="profile-menu-item ${activeWorkspace === 'personal' ? 'active' : ''}" data-workspace-select="personal">
                    <span>👤 Personal Workspace</span>
                    ${activeWorkspace === 'personal' ? '<span>✓</span>' : ''}
                </button>
                <button type="button" class="profile-menu-item ${activeWorkspace === 'collaborative' ? 'active' : ''}" data-workspace-select="collaborative">
                    <span>👥 Collaborative Workspace</span>
                    ${activeWorkspace === 'collaborative' ? '<span>✓</span>' : ''}
                </button>

                <div class="profile-menu-divider"></div>

                <div class="profile-menu-section-title">Account</div>
                <a href="${this.getProfilePath()}" class="profile-menu-item">
                    <span>⚙️ My Profile & Settings</span>
                </a>

                <div class="profile-menu-divider"></div>

                <button type="button" class="profile-menu-item logout" id="menuLogoutBtn">
                    <span>↪ Sign Out</span>
                </button>
            `;

            document.body.appendChild(menu);

            // Workspace switcher listeners
            menu.querySelectorAll("[data-workspace-select]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const ws = btn.dataset.workspaceSelect;
                    this.close();
                    WorkspaceManager.switchTo(ws);
                });
            });

            // Logout listener
            const logoutBtn = menu.querySelector("#menuLogoutBtn");
            if (logoutBtn) {
                logoutBtn.addEventListener("click", () => {
                    if (window.confirm("Are you sure you want to log out of Memora?")) {
                        AuthManager.logout();
                    }
                });
            }

            // Close on outside click
            document.addEventListener("click", (e) => {
                if (!e.target.closest("#memoraProfileMenu") && !e.target.closest("[data-profile-button]")) {
                    this.close();
                }
            });
        },

        getProfilePath() {
            const inSubdir = window.location.pathname.includes("/personal/") || window.location.pathname.includes("/collaborative/");
            if (inSubdir) {
                return window.location.pathname.includes("/collaborative/") ? "../collaborative/profile.html" : "../personal/profile.html";
            }
            return "personal/profile.html";
        },

        bindTriggers() {
            document.querySelectorAll("[data-profile-button]").forEach(btn => {
                if (btn.dataset.profileBound) return;
                btn.dataset.profileBound = "true";

                // Update avatar & name
                const profile = ProfileManager.getProfile();
                btn.innerHTML = `
                    <div class="profile-avatar">${ProfileManager.getInitials(profile.name)}</div>
                    <span class="profile-name">${escapeHTML(profile.name)}</span>
                    <span class="profile-arrow">▾</span>
                `;

                btn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    this.toggle(btn);
                });
            });
        },

        toggle(triggerElement) {
            const menu = document.getElementById("memoraProfileMenu");
            if (!menu) return;

            if (menu.classList.contains("show")) {
                this.close();
            } else {
                const rect = triggerElement.getBoundingClientRect();
                menu.style.top = `${rect.bottom + 8}px`;
                menu.style.right = `${Math.max(16, window.innerWidth - rect.right)}px`;
                menu.classList.add("show");
            }
        },

        close() {
            const menu = document.getElementById("memoraProfileMenu");
            if (menu) menu.classList.remove("show");
        }
    };

    ProfileMenu.init();

    /* =====================================================
       9. GLOBAL CREATE / EDIT TASK MODAL
       ===================================================== */
    const TaskModal = {
        editingTaskId: null,

        init() {
            document.addEventListener("DOMContentLoaded", () => {
                this.mount();
                this.bindTriggers();
            });
        },

        mount() {
            if (document.getElementById("globalTaskModalOverlay")) return;

            const modal = document.createElement("div");
            modal.id = "globalTaskModalOverlay";
            modal.className = "global-modal-overlay";
            modal.innerHTML = `
                <div class="global-modal-box">
                    <div class="modal-header">
                        <div class="modal-header-text">
                            <p id="taskModalSuper">ACADEMIC PLANNER</p>
                            <h2 id="taskModalTitle">Create New Task</h2>
                        </div>
                        <button type="button" class="modal-close-btn" id="taskModalCloseBtn" aria-label="Close modal">×</button>
                    </div>

                    <form id="globalTaskForm">
                        <div class="form-group">
                            <label for="taskInputTitle">Task Title *</label>
                            <input type="text" id="taskInputTitle" placeholder="e.g. Graph Algorithms Practice" required>
                        </div>

                        <div class="form-row">
                            <div class="form-group">
                                <label for="taskInputSubject">Course / Subject *</label>
                                <input type="text" id="taskInputSubject" placeholder="e.g. Data Structures" required>
                            </div>
                            <div class="form-group">
                                <label for="taskInputType">Task Category</label>
                                <select id="taskInputType">
                                    <option value="Study">📚 Study / Topic</option>
                                    <option value="Revision">🔁 Spaced Revision</option>
                                    <option value="Assignment">✍️ Assignment</option>
                                    <option value="Exam">🎯 Examination</option>
                                </select>
                            </div>
                        </div>

                        <div class="form-row">
                            <div class="form-group">
                                <label for="taskInputDate">Scheduled Date *</label>
                                <input type="date" id="taskInputDate" required>
                            </div>
                            <div class="form-group">
                                <label for="taskInputTime">Time (Optional)</label>
                                <input type="time" id="taskInputTime">
                            </div>
                        </div>

                        <div class="form-row">
                            <div class="form-group">
                                <label for="taskInputPriority">Priority</label>
                                <select id="taskInputPriority">
                                    <option value="Medium">Medium Priority</option>
                                    <option value="High">🔥 High Priority</option>
                                    <option value="Low">Low Priority</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="taskInputWorkspace">Workspace Assignment</label>
                                <select id="taskInputWorkspace">
                                    <option value="Personal">👤 Personal Workspace</option>
                                    <option value="Collaborative">👥 Collaborative Team</option>
                                </select>
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="taskInputDescription">Notes & Description</label>
                            <textarea id="taskInputDescription" rows="3" placeholder="Add study references, goals, or sub-topics..."></textarea>
                        </div>

                        <div class="modal-actions">
                            <button type="button" class="btn-outline" id="taskModalCancelBtn">Cancel</button>
                            <button type="submit" class="btn-primary" id="taskModalSaveBtn">Schedule Task</button>
                        </div>
                    </form>
                </div>
            `;

            document.body.appendChild(modal);

            // Bind modal closing
            const close = () => this.close();
            modal.querySelector("#taskModalCloseBtn").addEventListener("click", close);
            modal.querySelector("#taskModalCancelBtn").addEventListener("click", close);
            modal.addEventListener("click", (e) => {
                if (e.target === modal) close();
            });

            // Form Submit
            modal.querySelector("#globalTaskForm").addEventListener("submit", (e) => {
                e.preventDefault();
                const formData = {
                    title: modal.querySelector("#taskInputTitle").value,
                    subject: modal.querySelector("#taskInputSubject").value,
                    type: modal.querySelector("#taskInputType").value,
                    date: modal.querySelector("#taskInputDate").value,
                    time: modal.querySelector("#taskInputTime").value,
                    priority: modal.querySelector("#taskInputPriority").value,
                    workspace: modal.querySelector("#taskInputWorkspace").value,
                    description: modal.querySelector("#taskInputDescription").value
                };

                if (this.editingTaskId) {
                    TaskStorage.updateTask(this.editingTaskId, formData);
                } else {
                    TaskStorage.createTask(formData);
                }

                close();
            });
        },

        open(taskId = null) {
            this.mount();
            const modal = document.getElementById("globalTaskModalOverlay");
            if (!modal) return;

            this.editingTaskId = taskId;
            const titleEl = modal.querySelector("#taskModalTitle");
            const saveBtn = modal.querySelector("#taskModalSaveBtn");

            if (taskId) {
                const tasks = TaskStorage.getTasks();
                const task = tasks.find(t => String(t.id) === String(taskId));
                if (task) {
                    titleEl.textContent = "Edit Study Task";
                    saveBtn.textContent = "Save Changes";
                    modal.querySelector("#taskInputTitle").value = task.title;
                    modal.querySelector("#taskInputSubject").value = task.subject;
                    modal.querySelector("#taskInputType").value = task.type || "Study";
                    modal.querySelector("#taskInputDate").value = task.date;
                    modal.querySelector("#taskInputTime").value = task.time || "";
                    modal.querySelector("#taskInputPriority").value = task.priority || "Medium";
                    modal.querySelector("#taskInputWorkspace").value = task.workspace || "Personal";
                    modal.querySelector("#taskInputDescription").value = task.description || "";
                }
            } else {
                titleEl.textContent = "Create New Task";
                saveBtn.textContent = "Schedule Task";
                modal.querySelector("#globalTaskForm").reset();
                modal.querySelector("#taskInputDate").value = getToday();
                modal.querySelector("#taskInputWorkspace").value = WorkspaceManager.getActiveWorkspace() === "collaborative" ? "Collaborative" : "Personal";
            }

            modal.classList.add("show");
        },

        close() {
            const modal = document.getElementById("globalTaskModalOverlay");
            if (modal) modal.classList.remove("show");
            this.editingTaskId = null;
        },

        bindTriggers() {
            document.querySelectorAll("[data-create-task], .global-create-task-button").forEach(btn => {
                if (btn.dataset.createBound) return;
                btn.dataset.createBound = "true";
                btn.addEventListener("click", (e) => {
                    e.preventDefault();
                    this.open();
                });
            });
        }
    };

    TaskModal.init();

    /* =====================================================
       10. DELICATE FALLING LEAF AMBIENT CANVAS
       ===================================================== */
    const FallingLeaves = {
        canvas: null,
        ctx: null,
        leaves: [],
        animId: null,
        running: false,

        init() {
            document.addEventListener("DOMContentLoaded", () => {
                let canvas = document.getElementById("leafCanvas");
                if (!canvas) {
                    canvas = document.createElement("canvas");
                    canvas.id = "leafCanvas";
                    document.body.prepend(canvas);
                }
                this.canvas = canvas;
                this.ctx = canvas.getContext("2d");
                this.resize();
                window.addEventListener("resize", () => this.resize());

                this.spawnLeaves(15);
                this.start();

                document.addEventListener("visibilitychange", () => {
                    if (document.hidden) this.stop();
                    else this.start();
                });
            });
        },

        resize() {
            if (!this.canvas) return;
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
        },

        spawnLeaves(count) {
            this.leaves = [];
            const w = window.innerWidth;
            const h = window.innerHeight;

            for (let i = 0; i < count; i++) {
                this.leaves.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    size: 8 + Math.random() * 8,
                    speedY: 0.4 + Math.random() * 0.7,
                    speedX: (Math.random() - 0.5) * 0.5,
                    swayAmplitude: 20 + Math.random() * 25,
                    swaySpeed: 0.01 + Math.random() * 0.015,
                    swayOffset: Math.random() * Math.PI * 2,
                    rotation: Math.random() * Math.PI * 2,
                    rotationSpeed: (Math.random() - 0.5) * 0.02,
                    opacity: 0.25 + Math.random() * 0.35,
                    colorType: Math.random() > 0.4 ? "sage" : "lavender"
                });
            }
        },

        drawLeaf(ctx, x, y, size, rotation, opacity, colorType) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rotation);
            ctx.beginPath();

            const isDark = ThemeManager.isDark();
            if (colorType === "sage") {
                ctx.fillStyle = isDark ? `rgba(144, 181, 151, ${opacity})` : `rgba(110, 150, 120, ${opacity})`;
            } else {
                ctx.fillStyle = isDark ? `rgba(183, 162, 212, ${opacity})` : `rgba(150, 130, 180, ${opacity})`;
            }

            // Elegant botanical leaf path
            ctx.moveTo(0, -size);
            ctx.bezierCurveTo(size * 0.7, -size * 0.5, size * 0.8, size * 0.5, 0, size);
            ctx.bezierCurveTo(-size * 0.8, size * 0.5, -size * 0.7, -size * 0.5, 0, -size);
            ctx.fill();

            // Delicate center rib
            ctx.beginPath();
            ctx.strokeStyle = isDark ? `rgba(255, 255, 255, ${opacity * 0.3})` : `rgba(0, 0, 0, ${opacity * 0.15})`;
            ctx.lineWidth = 0.75;
            ctx.moveTo(0, -size * 0.8);
            ctx.lineTo(0, size * 0.8);
            ctx.stroke();

            ctx.restore();
        },

        loop() {
            if (!this.running || !this.ctx) return;
            const w = this.canvas.width;
            const h = this.canvas.height;
            this.ctx.clearRect(0, 0, w, h);

            for (let i = 0; i < this.leaves.length; i++) {
                const leaf = this.leaves[i];
                leaf.y += leaf.speedY;
                leaf.swayOffset += leaf.swaySpeed;
                leaf.x += leaf.speedX + Math.sin(leaf.swayOffset) * 0.4;
                leaf.rotation += leaf.rotationSpeed;

                if (leaf.y > h + 30) {
                    leaf.y = -20;
                    leaf.x = Math.random() * w;
                }
                if (leaf.x > w + 20) leaf.x = -20;
                else if (leaf.x < -20) leaf.x = w + 20;

                this.drawLeaf(this.ctx, leaf.x, leaf.y, leaf.size, leaf.rotation, leaf.opacity, leaf.colorType);
            }

            this.animId = requestAnimationFrame(() => this.loop());
        },

        start() {
            if (this.running) return;
            this.running = true;
            this.loop();
        },

        stop() {
            this.running = false;
            if (this.animId) cancelAnimationFrame(this.animId);
        }
    };

    FallingLeaves.init();

    /* =====================================================
       11. HTML UTILITY HELPERS
       ===================================================== */
    function escapeHTML(str) {
        if (!str) return "";
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function formatTime(timeStr) {
        if (!timeStr) return "";
        const parts = timeStr.split(":");
        if (parts.length < 2) return timeStr;
        let hour = parseInt(parts[0], 10);
        const minute = parts[1];
        const ampm = hour >= 12 ? "PM" : "AM";
        hour = hour % 12 || 12;
        return `${hour}:${minute} ${ampm}`;
    }

    function formatDate(dateStr) {
        if (!dateStr) return "";
        try {
            const d = new Date(dateStr + "T00:00:00");
            return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        } catch (e) {
            return dateStr;
        }
    }

    /* =====================================================
       12. GLOBAL MEMORA NAMESPACE EXPOSURE
       ===================================================== */
    window.Memora = {
        Theme: ThemeManager,
        Auth: AuthManager,
        Workspace: WorkspaceManager,
        Profile: ProfileManager,
        Tasks: TaskStorage,
        Toast: ToastManager,
        TaskModal: TaskModal,
        Utils: {
            escapeHTML,
            formatTime,
            formatDate,
            getToday,
            addDays
        }
    };

})(window);
