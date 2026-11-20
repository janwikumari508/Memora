/* =========================================================
   MEMORA - UNIFIED CORE TASK & WORKSPACE SYSTEM
   ---------------------------------------------------------
   Single source of truth shared across:
   - Dashboard (dashboard.html)
   - Tasks (task.html)
   - Calendar (calendar.html)
   - Progress (progress.html)
   - Profile (profile.html)
   ========================================================= */

(function () {
    "use strict";

    const STORAGE_KEY = "memoraTasks";
    const PROFILE_KEY = "memoraProfile";
    const ACTIVE_WORKSPACE_KEY = "memoraActiveWorkspace";

    /* =====================================================
       INITIAL SEED DATA
       ===================================================== */

    function getToday() {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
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
                title: "Binary Search Implementation",
                name: "Binary Search Implementation",
                subject: "Data Structures",
                description: "Implement recursive and iterative binary search algorithms with edge-case tests.",
                date: today,
                time: "09:30",
                priority: "High",
                type: "Study",
                workspace: "Personal",
                completed: true,
                completedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
                createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
            },
            {
                id: "seed-task-2",
                title: "Database Normalization & ER Diagrams",
                name: "Database Normalization & ER Diagrams",
                subject: "DBMS",
                description: "Review 1NF, 2NF, 3NF and BCNF normalization rules and practice ER modeling.",
                date: yesterday,
                time: "15:00",
                priority: "Medium",
                type: "Revision",
                workspace: "Personal",
                completed: true,
                completedAt: new Date(Date.now() - 86400000).toISOString(),
                createdAt: new Date(Date.now() - 86400000 * 3).toISOString()
            },
            {
                id: "seed-task-3",
                title: "Graph Traversal (BFS & DFS)",
                name: "Graph Traversal (BFS & DFS)",
                subject: "Algorithms",
                description: "Solve 3 graph traversal problems on LeetCode and analyze time complexity.",
                date: today,
                time: "14:00",
                priority: "High",
                type: "Assignment",
                workspace: "Collaborative",
                completed: false,
                completedAt: null,
                createdAt: new Date(Date.now() - 86400000).toISOString()
            },
            {
                id: "seed-task-4",
                title: "React Hooks & State Architecture",
                name: "React Hooks & State Architecture",
                subject: "Web Development",
                description: "Build custom useFetch and useLocalStorage hooks with proper cleanup.",
                date: today,
                time: "17:30",
                priority: "Medium",
                type: "Project",
                workspace: "Personal",
                completed: false,
                completedAt: null,
                createdAt: new Date(Date.now() - 43200000).toISOString()
            },
            {
                id: "seed-task-5",
                title: "Virtual Memory & Paging Mechanisms",
                name: "Virtual Memory & Paging Mechanisms",
                subject: "Operating Systems",
                description: "Study page replacement algorithms: FIFO, LRU, and Optimal Page Replacement.",
                date: tomorrow,
                time: "11:00",
                priority: "High",
                type: "Study",
                workspace: "Personal",
                completed: false,
                completedAt: null,
                createdAt: new Date(Date.now() - 21600000).toISOString()
            },
            {
                id: "seed-task-6",
                title: "Full Stack Cloud Architecture Examination",
                name: "Full Stack Cloud Architecture Examination",
                subject: "Cloud Computing",
                description: "Mid-semester comprehensive exam on serverless architectures, Docker, and CI/CD.",
                date: inFiveDays,
                time: "10:00",
                priority: "High",
                type: "Exam",
                workspace: "Collaborative",
                completed: false,
                completedAt: null,
                createdAt: new Date(Date.now() - 86400000 * 4).toISOString()
            },
            {
                id: "seed-task-7",
                title: "CSS Grid & Flexbox Deep Dive",
                name: "CSS Grid & Flexbox Deep Dive",
                subject: "UI/UX Design",
                description: "Master modern responsive layout grids and subgrid techniques.",
                date: twoDaysAgo,
                time: "16:00",
                priority: "Low",
                type: "Revision",
                workspace: "Personal",
                completed: false,
                completedAt: null,
                createdAt: new Date(Date.now() - 86400000 * 5).toISOString()
            },
            {
                id: "seed-task-8",
                title: "API Design & RESTful Standards",
                name: "API Design & RESTful Standards",
                subject: "Web Development",
                description: "Document endpoints using OpenAPI 3.0 specification for collaborative project.",
                date: inThreeDays,
                time: "13:00",
                priority: "Medium",
                type: "Project",
                workspace: "Collaborative",
                completed: false,
                completedAt: null,
                createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
            }
        ];
    }

    /* =====================================================
       STORAGE & NORMALIZATION
       ===================================================== */

    function getTasks() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                const initial = getInitialTasks();
                saveTasks(initial);
                return initial;
            }
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed) || parsed.length === 0) {
                const initial = getInitialTasks();
                saveTasks(initial);
                return initial;
            }
            // Normalize task fields
            return parsed.map(function (task) {
                return {
                    id: String(task.id || createId()),
                    title: task.title || task.name || "Untitled Task",
                    name: task.title || task.name || "Untitled Task",
                    subject: task.subject || "General",
                    description: task.description || "",
                    date: task.date || getToday(),
                    time: task.time || "",
                    priority: normalizePriority(task.priority),
                    type: task.type || "Study",
                    workspace: task.workspace || "Personal",
                    completed: Boolean(task.completed),
                    completedAt: task.completedAt || (task.completed ? new Date().toISOString() : null),
                    createdAt: task.createdAt || new Date().toISOString()
                };
            });
        } catch (error) {
            console.error("Could not load tasks from storage:", error);
            return [];
        }
    }

    function normalizePriority(p) {
        if (!p) return "Medium";
        const val = String(p).trim().toLowerCase();
        if (val === "high") return "High";
        if (val === "low") return "Low";
        return "Medium";
    }

    function saveTasks(tasks) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
            window.dispatchEvent(new CustomEvent("memoraTasksUpdated"));
        } catch (error) {
            console.error("Could not save tasks:", error);
        }
    }

    function createId() {
        return "task_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 7);
    }

    /* =====================================================
       PROFILE & WORKSPACE
       ===================================================== */

    function getProfile() {
        try {
            const saved = JSON.parse(localStorage.getItem(PROFILE_KEY));
            return Object.assign({
                name: "Janwi",
                email: "janwi@student.edu",
                course: "B.Tech CSE",
                year: "3rd Year",
                college: "Institute of Technology",
                workspace: "Personal"
            }, saved || {});
        } catch (e) {
            return {
                name: "Janwi",
                email: "janwi@student.edu",
                course: "B.Tech CSE",
                year: "3rd Year",
                college: "Institute of Technology",
                workspace: "Personal"
            };
        }
    }

    function saveProfile(profile) {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
        window.dispatchEvent(new CustomEvent("memoraProfileUpdated"));
    }

    function getActiveWorkspace() {
        return localStorage.getItem(ACTIVE_WORKSPACE_KEY) || "All";
    }

    function setActiveWorkspace(workspace) {
        localStorage.setItem(ACTIVE_WORKSPACE_KEY, workspace);
        window.dispatchEvent(new CustomEvent("memoraWorkspaceChanged", { detail: workspace }));
        renderEverywhere();
    }

    /* =====================================================
       DATE & TIME UTILITIES
       ===================================================== */

    function isLeapYear(year) {
        return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    }

    function getDaysInMonth(year, month) {
        // month is 0-indexed (0 = Jan, 11 = Dec)
        const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        return days[month];
    }

    function formatDate(dateString) {
        if (!dateString) return "";
        try {
            const date = new Date(dateString + "T00:00:00");
            return date.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric"
            });
        } catch (e) {
            return dateString;
        }
    }

    function formatRelativeDate(dateString) {
        if (!dateString) return { label: "", status: "future" };
        const todayStr = getToday();
        if (dateString === todayStr) {
            return { label: "Today", status: "today" };
        }
        const tomorrowStr = addDays(todayStr, 1);
        if (dateString === tomorrowStr) {
            return { label: "Tomorrow", status: "tomorrow" };
        }
        const yesterdayStr = addDays(todayStr, -1);
        if (dateString === yesterdayStr) {
            return { label: "Yesterday", status: "yesterday" };
        }

        const todayDate = new Date(todayStr + "T00:00:00");
        const targetDate = new Date(dateString + "T00:00:00");
        const diffDays = Math.round((targetDate - todayDate) / 86400000);

        if (diffDays < 0) {
            return {
                label: `Overdue by ${Math.abs(diffDays)}d`,
                status: "overdue"
            };
        } else if (diffDays <= 7) {
            return {
                label: `In ${diffDays} days`,
                status: "upcoming"
            };
        } else {
            return {
                label: formatDate(dateString),
                status: "future"
            };
        }
    }

    function formatTime(timeStr) {
        if (!timeStr) return "";
        const parts = timeStr.split(":");
        if (parts.length < 2) return timeStr;
        let hour = parseInt(parts[0], 10);
        const minute = parts[1];
        const suffix = hour >= 12 ? "PM" : "AM";
        hour = hour % 12 || 12;
        return `${hour}:${minute} ${suffix}`;
    }

    function escapeHTML(value) {
        return String(value || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    /* =====================================================
       STATISTICS ENGINE (REAL-TIME COMPUTATION)
       ===================================================== */

    function getTaskStats(workspaceFilter) {
        let tasks = getTasks();
        if (workspaceFilter && workspaceFilter !== "All") {
            tasks = tasks.filter(t => t.workspace === workspaceFilter);
        }

        const today = getToday();
        const total = tasks.length;
        const completedTasks = tasks.filter(t => t.completed);
        const completed = completedTasks.length;
        const pendingTasks = tasks.filter(t => !t.completed);
        const pending = pendingTasks.length;

        const overdueTasks = pendingTasks.filter(t => t.date < today);
        const overdue = overdueTasks.length;

        const todayTasks = pendingTasks.filter(t => t.date === today);
        const todayCount = todayTasks.length;

        const upcomingTasks = pendingTasks.filter(t => t.date > today);
        const upcomingCount = upcomingTasks.length;

        const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

        // Subject breakdown
        const subjectMap = {};
        tasks.forEach(function (t) {
            const sub = t.subject || "General";
            if (!subjectMap[sub]) {
                subjectMap[sub] = { total: 0, completed: 0 };
            }
            subjectMap[sub].total += 1;
            if (t.completed) {
                subjectMap[sub].completed += 1;
            }
        });

        const subjects = Object.keys(subjectMap).map(function (sub) {
            const data = subjectMap[sub];
            const pct = data.total === 0 ? 0 : Math.round((data.completed / data.total) * 100);
            return {
                subject: sub,
                total: data.total,
                completed: data.completed,
                percentage: pct
            };
        }).sort((a, b) => b.total - a.total);

        // Weekly productivity (last 7 days completions)
        const weeklyTrends = [];
        for (let i = 6; i >= 0; i--) {
            const dayStr = addDays(today, -i);
            const dateObj = new Date(dayStr + "T00:00:00");
            const dayName = dateObj.toLocaleDateString("en-US", { weekday: "short" });
            const dayCompletedCount = tasks.filter(function (t) {
                if (!t.completed || !t.completedAt) return false;
                return t.completedAt.startsWith(dayStr);
            }).length;

            weeklyTrends.push({
                date: dayStr,
                dayName: dayName,
                isToday: i === 0,
                completedCount: dayCompletedCount
            });
        }

        // Recent activity feed
        const activity = [];
        tasks.forEach(function (t) {
            if (t.completed && t.completedAt) {
                activity.push({
                    type: "completed",
                    task: t,
                    timestamp: new Date(t.completedAt).getTime(),
                    timeFormatted: formatRelativeTimestamp(t.completedAt)
                });
            }
            if (t.createdAt) {
                activity.push({
                    type: "created",
                    task: t,
                    timestamp: new Date(t.createdAt).getTime(),
                    timeFormatted: formatRelativeTimestamp(t.createdAt)
                });
            }
        });
        activity.sort((a, b) => b.timestamp - a.timestamp);

        // Nearest upcoming exam or high-priority task
        const highPriorityUpcoming = pendingTasks
            .filter(t => t.date >= today)
            .sort((a, b) => a.date.localeCompare(b.date));

        const nearestExam = highPriorityUpcoming.find(t => t.type === "Exam") || highPriorityUpcoming[0] || null;

        return {
            total,
            completed,
            pending,
            overdue,
            todayCount,
            upcomingCount,
            percentage,
            subjects,
            weeklyTrends,
            overdueTasks,
            recentActivity: activity.slice(0, 6),
            nearestExam
        };
    }

    function formatRelativeTimestamp(isoString) {
        if (!isoString) return "";
        const diffMs = Date.now() - new Date(isoString).getTime();
        const diffMins = Math.floor(diffMs / 60000);
        if (diffMins < 2) return "Just now";
        if (diffMins < 60) return `${diffMins} minutes ago`;
        const diffHours = Math.floor(diffMins / 60);
        if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays === 1) return "Yesterday";
        if (diffDays < 7) return `${diffDays} days ago`;
        return formatDate(isoString.substring(0, 10));
    }

    /* =====================================================
       TASK MUTATIONS (CRUD & AUTOMATIC COMPLETION)
       ===================================================== */

    function createTask(taskData) {
        const tasks = getTasks();
        const newTask = {
            id: createId(),
            title: taskData.title.trim(),
            name: taskData.title.trim(),
            subject: taskData.subject.trim(),
            description: (taskData.description || "").trim(),
            date: taskData.date,
            time: taskData.time || "",
            priority: normalizePriority(taskData.priority),
            type: taskData.type || "Study",
            workspace: taskData.workspace || "Personal",
            completed: false,
            completedAt: null,
            createdAt: new Date().toISOString()
        };

        tasks.push(newTask);
        saveTasks(tasks);
        renderEverywhere();
        showToast("Task created successfully!");
        return newTask;
    }

    function updateTask(id, taskData) {
        const tasks = getTasks();
        const index = tasks.findIndex(t => String(t.id) === String(id));
        if (index === -1) return null;

        tasks[index].title = taskData.title.trim();
        tasks[index].name = taskData.title.trim();
        tasks[index].subject = taskData.subject.trim();
        tasks[index].description = (taskData.description || "").trim();
        tasks[index].date = taskData.date;
        tasks[index].time = taskData.time || "";
        tasks[index].priority = normalizePriority(taskData.priority);
        tasks[index].type = taskData.type || "Study";
        tasks[index].workspace = taskData.workspace || "Personal";

        saveTasks(tasks);
        renderEverywhere();
        showToast("Task updated successfully!");
        return tasks[index];
    }

    function deleteTask(id) {
        let tasks = getTasks();
        const initialLen = tasks.length;
        tasks = tasks.filter(t => String(t.id) !== String(id));
        if (tasks.length !== initialLen) {
            saveTasks(tasks);
            renderEverywhere();
            showToast("Task deleted.");
            return true;
        }
        return false;
    }

    function toggleTask(id, forceValue) {
        const tasks = getTasks();
        const task = tasks.find(t => String(t.id) === String(id));
        if (!task) return;

        const nextCompleted = typeof forceValue === "boolean" ? forceValue : !task.completed;
        task.completed = nextCompleted;
        task.completedAt = nextCompleted ? new Date().toISOString() : null;

        saveTasks(tasks);

        // Immediate visual update across all active modules
        renderEverywhere();

        if (nextCompleted) {
            showToast(`Completed: ${task.title} 🎉`);
        } else {
            showToast(`Task marked pending.`);
        }
    }

    /* =====================================================
       UNIFIED CREATE / EDIT TASK MODAL
       ===================================================== */

    let editingTaskId = null;

    function createUnifiedTaskModal() {
        if (document.getElementById("globalTaskModal")) return;

        const modal = document.createElement("div");
        modal.id = "globalTaskModal";
        modal.className = "global-task-modal";

        modal.innerHTML = `
            <div class="global-task-modal-box">
                <div class="global-task-modal-header">
                    <div>
                        <p class="global-modal-label">MEMORA WORKSPACE</p>
                        <h2 id="modalHeaderTitle">Create New Task</h2>
                        <p id="modalHeaderSubtitle">Add a structured task to your study plan.</p>
                    </div>
                    <button type="button" class="global-close-task" id="globalCloseTask" aria-label="Close modal">×</button>
                </div>

                <form id="globalTaskForm" novalidate>
                    <input type="hidden" id="editTaskId" value="">

                    <!-- Title -->
                    <div class="global-form-group">
                        <label for="globalTaskName">Task Title <span style="color:#EF4444">*</span></label>
                        <input type="text" id="globalTaskName" placeholder="e.g. Binary Search & Tree Traversals" required>
                        <span class="field-error-msg" id="errorTaskName" style="color:#EF4444; font-size:12px; display:none;"></span>
                    </div>

                    <!-- Subject & Workspace -->
                    <div class="global-form-row">
                        <div class="global-form-group">
                            <label for="globalTaskSubject">Subject / Topic <span style="color:#EF4444">*</span></label>
                            <input type="text" id="globalTaskSubject" placeholder="e.g. Data Structures" required>
                            <span class="field-error-msg" id="errorTaskSubject" style="color:#EF4444; font-size:12px; display:none;"></span>
                        </div>

                        <div class="global-form-group">
                            <label for="globalTaskWorkspace">Workspace</label>
                            <select id="globalTaskWorkspace">
                                <option value="Personal">👤 Personal Workspace</option>
                                <option value="Collaborative">👥 Collaborative Workspace</option>
                            </select>
                        </div>
                    </div>

                    <!-- Date & Time -->
                    <div class="global-form-row">
                        <div class="global-form-group">
                            <label for="globalTaskDate">Due Date <span style="color:#EF4444">*</span></label>
                            <input type="date" id="globalTaskDate" required>
                            <span class="field-error-msg" id="errorTaskDate" style="color:#EF4444; font-size:12px; display:none;"></span>
                        </div>

                        <div class="global-form-group">
                            <label for="globalTaskTime">Due Time (Optional)</label>
                            <input type="time" id="globalTaskTime">
                        </div>
                    </div>

                    <!-- Priority & Type -->
                    <div class="global-form-row">
                        <div class="global-form-group">
                            <label for="globalTaskPriority">Priority <span style="color:#EF4444">*</span></label>
                            <select id="globalTaskPriority">
                                <option value="High">🔴 High Priority</option>
                                <option value="Medium" selected>🟡 Medium Priority</option>
                                <option value="Low">🔵 Low Priority</option>
                            </select>
                        </div>

                        <div class="global-form-group">
                            <label for="globalTaskType">Task Type</label>
                            <select id="globalTaskType">
                                <option value="Study" selected>📖 Study</option>
                                <option value="Revision">🔄 Revision</option>
                                <option value="Assignment">📝 Assignment</option>
                                <option value="Exam">🎯 Exam / Test</option>
                                <option value="Project">💻 Project</option>
                                <option value="Other">📌 Other</option>
                            </select>
                        </div>
                    </div>

                    <!-- Description -->
                    <div class="global-form-group">
                        <label for="globalTaskDescription">Description <span style="color:#EF4444">*</span></label>
                        <textarea id="globalTaskDescription" rows="3" placeholder="Provide details, goals, or resources for this task..." required></textarea>
                        <span class="field-error-msg" id="errorTaskDescription" style="color:#EF4444; font-size:12px; display:none;"></span>
                    </div>

                    <div class="global-task-error" id="globalTaskError"></div>

                    <div class="global-form-actions">
                        <button type="button" class="global-cancel-task" id="globalCancelTask">Cancel</button>
                        <button type="submit" class="global-save-task" id="globalSaveTaskBtn">+ Create Task</button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(modal);

        // Attach modal listeners
        const closeBtn = document.getElementById("globalCloseTask");
        if (closeBtn) closeBtn.addEventListener("click", closeTaskModal);

        const cancelBtn = document.getElementById("globalCancelTask");
        if (cancelBtn) cancelBtn.addEventListener("click", closeTaskModal);

        modal.addEventListener("click", function (e) {
            if (e.target === modal) closeTaskModal();
        });

        const taskForm = document.getElementById("globalTaskForm");
        if (taskForm) taskForm.addEventListener("submit", handleTaskFormSubmit);

        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape") {
                const cur = document.getElementById("globalTaskModal");
                if (cur && cur.classList.contains("show")) {
                    closeTaskModal();
                }
            }
        });
    }

    function openTaskModal(prefillDate, editId) {
        createUnifiedTaskModal();
        const modal = document.getElementById("globalTaskModal");
        const form = document.getElementById("globalTaskForm");
        form.reset();
        clearModalErrors();

        const titleHeader = document.getElementById("modalHeaderTitle");
        const subtitleHeader = document.getElementById("modalHeaderSubtitle");
        const submitBtn = document.getElementById("globalSaveTaskBtn");
        const editHidden = document.getElementById("editTaskId");

        if (editId) {
            // Edit mode
            editingTaskId = editId;
            editHidden.value = editId;
            const task = getTasks().find(t => String(t.id) === String(editId));
            if (task) {
                titleHeader.textContent = "Edit Task";
                subtitleHeader.textContent = "Update your task details and schedule.";
                submitBtn.textContent = "Save Changes";

                document.getElementById("globalTaskName").value = task.title;
                document.getElementById("globalTaskSubject").value = task.subject;
                document.getElementById("globalTaskWorkspace").value = task.workspace || "Personal";
                document.getElementById("globalTaskDate").value = task.date;
                document.getElementById("globalTaskTime").value = task.time || "";
                document.getElementById("globalTaskPriority").value = task.priority;
                document.getElementById("globalTaskType").value = task.type || "Study";
                document.getElementById("globalTaskDescription").value = task.description || "";
            }
        } else {
            // Create mode
            editingTaskId = null;
            editHidden.value = "";
            titleHeader.textContent = "Create New Task";
            subtitleHeader.textContent = "Add a structured task to your study plan.";
            submitBtn.textContent = "+ Create Task";

            document.getElementById("globalTaskDate").value = prefillDate || getToday();
            document.getElementById("globalTaskPriority").value = "Medium";
            document.getElementById("globalTaskType").value = "Study";
            document.getElementById("globalTaskWorkspace").value =
                getActiveWorkspace() === "Collaborative" ? "Collaborative" : "Personal";
        }

        modal.classList.add("show");
        setTimeout(function () {
            const input = document.getElementById("globalTaskName");
            if (input) input.focus();
        }, 120);
    }

    function closeTaskModal() {
        const modal = document.getElementById("globalTaskModal");
        if (modal) {
            modal.classList.remove("show");
        }
        editingTaskId = null;
        clearModalErrors();
    }

    function clearModalErrors() {
        const errBox = document.getElementById("globalTaskError");
        if (errBox) errBox.textContent = "";
        document.querySelectorAll(".field-error-msg").forEach(function (el) {
            el.textContent = "";
            el.style.display = "none";
        });
        document.querySelectorAll(".global-form-group input, .global-form-group textarea").forEach(function (el) {
            el.style.borderColor = "";
        });
    }

    function handleTaskFormSubmit(e) {
        e.preventDefault();
        clearModalErrors();

        const nameInput = document.getElementById("globalTaskName");
        const subjectInput = document.getElementById("globalTaskSubject");
        const dateInput = document.getElementById("globalTaskDate");
        const timeInput = document.getElementById("globalTaskTime");
        const priorityInput = document.getElementById("globalTaskPriority");
        const typeInput = document.getElementById("globalTaskType");
        const workspaceInput = document.getElementById("globalTaskWorkspace");
        const descInput = document.getElementById("globalTaskDescription");

        const title = nameInput.value.trim();
        const subject = subjectInput.value.trim();
        const date = dateInput.value;
        const time = timeInput.value;
        const priority = priorityInput.value;
        const type = typeInput.value;
        const workspace = workspaceInput.value;
        const description = descInput.value.trim();

        let hasError = false;

        if (!title) {
            showFieldError("errorTaskName", nameInput, "Task title is required.");
            hasError = true;
        } else if (title.length < 2) {
            showFieldError("errorTaskName", nameInput, "Title must be at least 2 characters.");
            hasError = true;
        }

        if (!subject) {
            showFieldError("errorTaskSubject", subjectInput, "Subject or topic is required.");
            hasError = true;
        }

        if (!date) {
            showFieldError("errorTaskDate", dateInput, "Please select a due date.");
            hasError = true;
        }

        if (!description) {
            showFieldError("errorTaskDescription", descInput, "Please provide a brief task description.");
            hasError = true;
        }

        if (hasError) return;

        const taskData = {
            title,
            subject,
            date,
            time,
            priority,
            type,
            workspace,
            description
        };

        if (editingTaskId) {
            updateTask(editingTaskId, taskData);
        } else {
            createTask(taskData);
        }

        closeTaskModal();
    }

    function showFieldError(msgId, inputEl, message) {
        const errEl = document.getElementById(msgId);
        if (errEl) {
            errEl.textContent = message;
            errEl.style.display = "block";
        }
        if (inputEl) {
            inputEl.style.borderColor = "#EF4444";
        }
    }

    /* =====================================================
       DELETE CONFIRMATION MODAL
       ===================================================== */

    function confirmDeleteTask(id) {
        const task = getTasks().find(t => String(t.id) === String(id));
        if (!task) return;

        const confirmed = window.confirm(`Are you sure you want to delete "${task.title}"?`);
        if (confirmed) {
            deleteTask(id);
        }
    }

    /* =====================================================
       PAGE: TASKS MANAGEMENT (task.html)
       ===================================================== */

    let currentTaskFilter = "all"; // 'all', 'pending', 'completed', 'overdue', 'high'
    let currentTaskSearch = "";
    let currentTaskSort = "due_asc"; // 'due_asc', 'due_desc', 'priority', 'title', 'created'

    function renderTaskPage() {
        const container = document.getElementById("taskPageContainer");
        if (!container) return;

        const tasks = getTasks();
        const activeWorkspace = getActiveWorkspace();
        const today = getToday();

        // 1. Compute Stats
        const stats = getTaskStats(activeWorkspace);

        // Update Stat Cards
        const statTotal = document.getElementById("taskStatTotal");
        const statPending = document.getElementById("taskStatPending");
        const statCompleted = document.getElementById("taskStatCompleted");
        const statOverdue = document.getElementById("taskStatOverdue");

        if (statTotal) statTotal.textContent = stats.total;
        if (statPending) statPending.textContent = stats.pending;
        if (statCompleted) statCompleted.textContent = stats.completed;
        if (statOverdue) statOverdue.textContent = stats.overdue;

        // Update Pill Counts
        const badgeAll = document.getElementById("badgeFilterAll");
        const badgePending = document.getElementById("badgeFilterPending");
        const badgeCompleted = document.getElementById("badgeFilterCompleted");
        const badgeOverdue = document.getElementById("badgeFilterOverdue");
        const badgeHigh = document.getElementById("badgeFilterHigh");

        let workspaceFilteredTasks = activeWorkspace === "All"
            ? tasks
            : tasks.filter(t => t.workspace === activeWorkspace);

        if (badgeAll) badgeAll.textContent = workspaceFilteredTasks.length;
        if (badgePending) badgePending.textContent = workspaceFilteredTasks.filter(t => !t.completed).length;
        if (badgeCompleted) badgeCompleted.textContent = workspaceFilteredTasks.filter(t => t.completed).length;
        if (badgeOverdue) badgeOverdue.textContent = workspaceFilteredTasks.filter(t => !t.completed && t.date < today).length;
        if (badgeHigh) badgeHigh.textContent = workspaceFilteredTasks.filter(t => t.priority === "High").length;

        // 2. Apply Filters, Search & Sort
        let displayTasks = workspaceFilteredTasks.slice();

        // Filter tab
        if (currentTaskFilter === "pending") {
            displayTasks = displayTasks.filter(t => !t.completed);
        } else if (currentTaskFilter === "completed") {
            displayTasks = displayTasks.filter(t => t.completed);
        } else if (currentTaskFilter === "overdue") {
            displayTasks = displayTasks.filter(t => !t.completed && t.date < today);
        } else if (currentTaskFilter === "high") {
            displayTasks = displayTasks.filter(t => t.priority === "High");
        }

        // Search Query
        if (currentTaskSearch) {
            const query = currentTaskSearch.toLowerCase();
            displayTasks = displayTasks.filter(function (t) {
                return t.title.toLowerCase().includes(query) ||
                    t.subject.toLowerCase().includes(query) ||
                    (t.description && t.description.toLowerCase().includes(query));
            });
        }

        // Sort
        const priorityOrder = { High: 3, Medium: 2, Low: 1 };
        displayTasks.sort(function (a, b) {
            if (currentTaskSort === "due_asc") {
                return a.date.localeCompare(b.date);
            } else if (currentTaskSort === "due_desc") {
                return b.date.localeCompare(a.date);
            } else if (currentTaskSort === "priority") {
                return (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
            } else if (currentTaskSort === "title") {
                return a.title.localeCompare(b.title);
            } else if (currentTaskSort === "created") {
                return (b.createdAt || "").localeCompare(a.createdAt || "");
            }
            return 0;
        });

        // 3. Render Sections or Flat List
        const listContainer = document.getElementById("tasksDynamicList");
        if (!listContainer) return;

        if (displayTasks.length === 0) {
            listContainer.innerHTML = `
                <div class="memora-empty-state">
                    <div class="empty-state-icon">✨</div>
                    <h3>No tasks found</h3>
                    <p>${currentTaskSearch ? "No tasks matching your search." : "No tasks in this category. Click below to add one."}</p>
                    <button type="button" class="empty-state-btn" data-create-task>+ Create New Task</button>
                </div>
            `;
            connectCreateButtons();
            return;
        }

        // Categorize for grouped view if filter is 'all' or 'pending'
        if (currentTaskFilter === "all" || currentTaskFilter === "pending") {
            const overdueGroup = displayTasks.filter(t => !t.completed && t.date < today);
            const todayGroup = displayTasks.filter(t => !t.completed && t.date === today);
            const upcomingGroup = displayTasks.filter(t => !t.completed && t.date > today);
            const completedGroup = displayTasks.filter(t => t.completed);

            let html = "";

            if (overdueGroup.length > 0) {
                html += `
                    <div class="task-group-section">
                        <div class="task-group-header overdue">
                            <div>
                                <h3 class="task-group-title">
                                    ⚠️ Overdue Tasks
                                    <span class="task-group-count">${overdueGroup.length}</span>
                                </h3>
                                <p class="task-group-subtitle">Tasks past their scheduled deadline</p>
                            </div>
                        </div>
                        <div class="task-card-list">
                            ${overdueGroup.map(renderTaskCard).join("")}
                        </div>
                    </div>
                `;
            }

            if (todayGroup.length > 0) {
                html += `
                    <div class="task-group-section">
                        <div class="task-group-header">
                            <div>
                                <h3 class="task-group-title">
                                    📅 Today's Tasks
                                    <span class="task-group-count">${todayGroup.length}</span>
                                </h3>
                                <p class="task-group-subtitle">Tasks to focus on today</p>
                            </div>
                        </div>
                        <div class="task-card-list">
                            ${todayGroup.map(renderTaskCard).join("")}
                        </div>
                    </div>
                `;
            }

            if (upcomingGroup.length > 0) {
                html += `
                    <div class="task-group-section">
                        <div class="task-group-header">
                            <div>
                                <h3 class="task-group-title">
                                    🚀 Upcoming Tasks
                                    <span class="task-group-count">${upcomingGroup.length}</span>
                                </h3>
                                <p class="task-group-subtitle">Planned for upcoming days</p>
                            </div>
                        </div>
                        <div class="task-card-list">
                            ${upcomingGroup.map(renderTaskCard).join("")}
                        </div>
                    </div>
                `;
            }

            if (completedGroup.length > 0 && currentTaskFilter === "all") {
                html += `
                    <div class="task-group-section" style="margin-top: 32px;">
                        <div class="task-group-header">
                            <div>
                                <h3 class="task-group-title">
                                    ✓ Completed History
                                    <span class="task-group-count" style="background:#D1FAE5; color:#059669;">${completedGroup.length}</span>
                                </h3>
                                <p class="task-group-subtitle">Successfully finished tasks</p>
                            </div>
                        </div>
                        <div class="task-card-list">
                            ${completedGroup.map(renderTaskCard).join("")}
                        </div>
                    </div>
                `;
            }

            listContainer.innerHTML = html;
        } else {
            // Flat list for specific tabs (Completed, Overdue, High)
            listContainer.innerHTML = `
                <div class="task-card-list">
                    ${displayTasks.map(renderTaskCard).join("")}
                </div>
            `;
        }

        attachTaskCardListeners();
    }

    function renderTaskCard(task) {
        const rel = formatRelativeDate(task.date);
        const priorityClass = task.priority.toLowerCase();
        const workspaceClass = (task.workspace || "Personal").toLowerCase();
        const isOverdue = !task.completed && rel.status === "overdue";

        return `
            <div class="task-card ${task.completed ? "completed" : ""} ${isOverdue ? "task-overdue-card" : ""}" data-task-id="${escapeHTML(task.id)}">
                <button type="button" class="task-card-checkbox ${task.completed ? "checked" : ""}" data-action="toggle" data-task-id="${escapeHTML(task.id)}" aria-label="${task.completed ? "Mark pending" : "Mark completed"}">
                    ${task.completed ? "✓" : ""}
                </button>

                <div class="task-card-body">
                    <div class="task-card-top">
                        <h3 class="task-card-title">${escapeHTML(task.title)}</h3>
                        <div class="task-card-badges">
                            <span class="badge-priority ${priorityClass}">${escapeHTML(task.priority)}</span>
                            <span class="workspace-badge ${workspaceClass}">${task.workspace === "Collaborative" ? "👥 Team" : "👤 Personal"}</span>
                        </div>
                    </div>

                    ${task.description ? `<p class="task-card-desc">${escapeHTML(task.description)}</p>` : ""}

                    <div class="task-card-meta">
                        <span class="badge-subject">📚 ${escapeHTML(task.subject)}</span>
                        <span class="meta-item meta-date ${rel.status}">
                            📅 ${escapeHTML(rel.label)}
                        </span>
                        ${task.time ? `<span class="meta-item">⏱️ ${escapeHTML(formatTime(task.time))}</span>` : ""}
                        ${task.type ? `<span class="meta-item">🏷️ ${escapeHTML(task.type)}</span>` : ""}
                        ${task.completed && task.completedAt ? `<span class="meta-item" style="color:#059669;">✓ Completed ${escapeHTML(formatRelativeTimestamp(task.completedAt))}</span>` : ""}
                    </div>
                </div>

                <div class="task-card-actions">
                    <button type="button" class="task-action-btn edit-btn" data-action="edit" data-task-id="${escapeHTML(task.id)}" title="Edit Task" aria-label="Edit Task">✏️</button>
                    <button type="button" class="task-action-btn delete-btn" data-action="delete" data-task-id="${escapeHTML(task.id)}" title="Delete Task" aria-label="Delete Task">🗑️</button>
                </div>
            </div>
        `;
    }

    function attachTaskCardListeners() {
        document.querySelectorAll(".task-card").forEach(function (card) {
            const taskId = card.dataset.taskId;

            // Checkbox
            const checkBtn = card.querySelector("[data-action='toggle']");
            if (checkBtn) {
                checkBtn.addEventListener("click", function (e) {
                    e.stopPropagation();
                    // Smooth exit animation if completing on active views
                    const task = getTasks().find(t => String(t.id) === String(taskId));
                    if (task && !task.completed && (currentTaskFilter === "pending" || currentTaskFilter === "overdue")) {
                        card.classList.add("task-removing");
                        setTimeout(() => toggleTask(taskId), 200);
                    } else {
                        toggleTask(taskId);
                    }
                });
            }

            // Edit
            const editBtn = card.querySelector("[data-action='edit']");
            if (editBtn) {
                editBtn.addEventListener("click", function (e) {
                    e.stopPropagation();
                    openTaskModal(null, taskId);
                });
            }

            // Delete
            const deleteBtn = card.querySelector("[data-action='delete']");
            if (deleteBtn) {
                deleteBtn.addEventListener("click", function (e) {
                    e.stopPropagation();
                    confirmDeleteTask(taskId);
                });
            }
        });
    }

    function initTaskPageControls() {
        // Filter tabs
        document.querySelectorAll("[data-task-filter]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                document.querySelectorAll("[data-task-filter]").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                currentTaskFilter = btn.dataset.taskFilter;
                renderTaskPage();
            });
        });

        // Workspace pills
        document.querySelectorAll("[data-workspace-filter]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                document.querySelectorAll("[data-workspace-filter]").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                setActiveWorkspace(btn.dataset.workspaceFilter);
            });
        });

        document.querySelectorAll("[data-workspace-filter]").forEach(function (btn) {
            btn.classList.toggle("active", btn.dataset.workspaceFilter === getActiveWorkspace());
        });

        // Search input
        const searchInput = document.getElementById("taskSearchInput");
        const clearBtn = document.getElementById("taskSearchClear");

        if (searchInput) {
            searchInput.addEventListener("input", function () {
                currentTaskSearch = searchInput.value.trim();
                if (clearBtn) {
                    clearBtn.classList.toggle("visible", Boolean(currentTaskSearch));
                }
                renderTaskPage();
            });

            if (clearBtn) {
                clearBtn.addEventListener("click", function () {
                    searchInput.value = "";
                    currentTaskSearch = "";
                    clearBtn.classList.remove("visible");
                    renderTaskPage();
                    searchInput.focus();
                });
            }
        }

        // Sort selector
        const sortSelect = document.getElementById("taskSortSelect");
        if (sortSelect) {
            sortSelect.addEventListener("change", function () {
                currentTaskSort = sortSelect.value;
                renderTaskPage();
            });
        }
    }

    /* =====================================================
       PAGE: REVISION CALENDAR (calendar.html)
       ===================================================== */

    let calYear = new Date().getFullYear();
    let calMonth = new Date().getMonth(); // 0-indexed
    let calSelectedDate = getToday();

    function renderCalendarPage() {
        const calContainer = document.getElementById("calendarGrid");
        if (!calContainer) return;

        const tasks = getTasks();
        const today = getToday();

        // 1. Update Month Header Title
        const monthTitle = document.getElementById("calCurrentMonth");
        const monthNames = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December"
        ];
        if (monthTitle) {
            monthTitle.textContent = `${monthNames[calMonth]} ${calYear}`;
        }

        // 2. Compute Days
        const daysInMonth = getDaysInMonth(calYear, calMonth);
        const firstDayDate = new Date(calYear, calMonth, 1);
        // getDay(): 0 is Sunday, 1 is Monday ... 6 is Saturday.
        // We want Monday = 0, Sunday = 6.
        let firstDayIndex = firstDayDate.getDay() - 1;
        if (firstDayIndex === -1) firstDayIndex = 6;

        // Previous month filler days
        const prevMonth = calMonth === 0 ? 11 : calMonth - 1;
        const prevYear = calMonth === 0 ? calYear - 1 : calYear;
        const daysInPrevMonth = getDaysInMonth(prevYear, prevMonth);

        // Next month filler
        const totalCells = Math.ceil((firstDayIndex + daysInMonth) / 7) * 7;
        const nextMonthFiller = totalCells - (firstDayIndex + daysInMonth);

        let gridHtml = "";

        // Weekday headers are present in the calendar page markup.

        // 1. Previous Month Days
        for (let i = firstDayIndex - 1; i >= 0; i--) {
            const dayNum = daysInPrevMonth - i;
            const pMonthStr = String(prevMonth + 1).padStart(2, "0");
            const pDayStr = String(dayNum).padStart(2, "0");
            const cellDate = `${prevYear}-${pMonthStr}-${pDayStr}`;

            gridHtml += `
                <div class="day previous-month" data-date="${cellDate}">
                    <div class="day-header-number">
                        <span class="day-number">${dayNum}</span>
                    </div>
                </div>
            `;
        }

        // 2. Current Month Days
        for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
            const mStr = String(calMonth + 1).padStart(2, "0");
            const dStr = String(dayNum).padStart(2, "0");
            const cellDate = `${calYear}-${mStr}-${dStr}`;

            const isToday = cellDate === today;
            const isSelected = cellDate === calSelectedDate;

            // Tasks on this date
            const dayTasks = tasks.filter(t => t.date === cellDate);
            const activeCount = dayTasks.filter(t => !t.completed).length;
            const completedCount = dayTasks.filter(t => t.completed).length;

            let dayClasses = "day";
            if (isToday) dayClasses += " today";
            if (isSelected) dayClasses += " selected-day";
            if (dayTasks.length > 0 && activeCount === 0) dayClasses += " completed";

            // Render up to 2 task chips + "+N more"
            let chipsHtml = "";
            const displayChips = dayTasks.slice(0, 2);
            displayChips.forEach(function (t) {
                const priorityClass = t.priority.toLowerCase();
                chipsHtml += `
                    <div class="calendar-chip ${t.completed ? "completed" : priorityClass}" title="${escapeHTML(t.title)}">
                        ${t.completed ? "✓" : "•"} ${escapeHTML(t.title)}
                    </div>
                `;
            });

            if (dayTasks.length > 2) {
                chipsHtml += `<div class="calendar-chip-more">+${dayTasks.length - 2} more</div>`;
            }

            gridHtml += `
                <div class="${dayClasses}" data-date="${cellDate}">
                    <div class="day-header-number">
                        <span class="day-number">${dayNum}</span>
                        ${dayTasks.length > 0 ? `<small style="font-size:10px; font-weight:700; color:var(--primary);">${dayTasks.length}</small>` : ""}
                    </div>
                    <div class="calendar-task-chips">
                        ${chipsHtml}
                    </div>
                </div>
            `;
        }

        // 3. Next Month Days
        const nextMonth = calMonth === 11 ? 0 : calMonth + 1;
        const nextYear = calMonth === 11 ? calYear + 1 : calYear;
        for (let i = 1; i <= nextMonthFiller; i++) {
            const nMonthStr = String(nextMonth + 1).padStart(2, "0");
            const nDayStr = String(i).padStart(2, "0");
            const cellDate = `${nextYear}-${nMonthStr}-${nDayStr}`;

            gridHtml += `
                <div class="day next-month" data-date="${cellDate}">
                    <div class="day-header-number">
                        <span class="day-number">${i}</span>
                    </div>
                </div>
            `;
        }

        calContainer.innerHTML = gridHtml;

        // Day click listeners
        calContainer.querySelectorAll(".day[data-date]").forEach(function (cell) {
            cell.addEventListener("click", function () {
                calSelectedDate = cell.dataset.date;
                const selectedDate = new Date(`${calSelectedDate}T00:00:00`);
                calYear = selectedDate.getFullYear();
                calMonth = selectedDate.getMonth();
                renderCalendarPage();
                renderSelectedDayPanel();
            });
        });

        renderSelectedDayPanel();
    }

    function renderSelectedDayPanel() {
        const panel = document.getElementById("calendarSelectedDayPanel");
        if (!panel) return;

        const tasks = getTasks();
        const dateTasks = tasks.filter(t => t.date === calSelectedDate);
        const rel = formatRelativeDate(calSelectedDate);

        let listHtml = "";
        if (dateTasks.length === 0) {
            listHtml = `
                <div class="memora-empty-state" style="padding: 24px 16px;">
                    <p style="margin-bottom: 12px;">No tasks scheduled for this date.</p>
                    <button type="button" class="cal-add-task-btn" id="panelAddTaskBtn">+ Add Task for this Day</button>
                </div>
            `;
        } else {
            listHtml = `
                <div class="task-card-list">
                    ${dateTasks.map(renderTaskCard).join("")}
                </div>
            `;
        }

        panel.innerHTML = `
            <div class="calendar-day-panel-top">
                <div>
                    <h3>Tasks for ${formatDate(calSelectedDate)} ${rel.label ? `(${rel.label})` : ""}</h3>
                    <p style="font-size:13px; color:var(--muted); margin-top:2px;">
                        ${dateTasks.length} task${dateTasks.length === 1 ? "" : "s"} scheduled
                    </p>
                </div>
                <button type="button" class="cal-add-task-btn" id="panelAddTaskBtn">+ Add Task for this Day</button>
            </div>
            ${listHtml}
        `;

        const addBtn = document.getElementById("panelAddTaskBtn");
        if (addBtn) {
            addBtn.addEventListener("click", function () {
                openTaskModal(calSelectedDate);
            });
        }

        attachTaskCardListeners();
    }

    function initCalendarControls() {
        const prevBtn = document.getElementById("calPrevBtn");
        const nextBtn = document.getElementById("calNextBtn");
        const todayBtn = document.getElementById("calTodayBtn");

        if (prevBtn) {
            prevBtn.addEventListener("click", function () {
                if (calMonth === 0) {
                    calMonth = 11;
                    calYear--;
                } else {
                    calMonth--;
                }
                renderCalendarPage();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener("click", function () {
                if (calMonth === 11) {
                    calMonth = 0;
                    calYear++;
                } else {
                    calMonth++;
                }
                renderCalendarPage();
            });
        }

        if (todayBtn) {
            todayBtn.addEventListener("click", function () {
                const now = new Date();
                calYear = now.getFullYear();
                calMonth = now.getMonth();
                calSelectedDate = getToday();
                renderCalendarPage();
            });
        }
    }

    /* =====================================================
       PAGE: PROGRESS & ANALYTICS (progress.html)
       ===================================================== */

    function renderProgressPage() {
        const progressContainer = document.querySelector(".overall-progress");
        if (!progressContainer) return;

        const activeWorkspace = getActiveWorkspace();
        const stats = getTaskStats(activeWorkspace);

        // 1. Overall Circle & Percentages
        const circle = document.querySelector(".progress-circle");
        if (circle) {
            circle.style.background = `conic-gradient(var(--primary) ${stats.percentage}%, var(--light-purple) ${stats.percentage}%)`;
            const strong = circle.querySelector("strong");
            if (strong) strong.textContent = `${stats.percentage}%`;
        }

        const barFill = document.querySelector(".large-progress");
        if (barFill) {
            barFill.style.width = `${stats.percentage}%`;
        }

        const summaryText = document.querySelector(".progress-info > p");
        if (summaryText) {
            summaryText.textContent = `You have completed ${stats.completed} out of ${stats.total} planned topics.`;
        }

        // Numbers
        const numbers = document.querySelector(".progress-numbers");
        if (numbers) {
            numbers.innerHTML = `
                <div>
                    <strong>${stats.completed}</strong>
                    <span>Completed</span>
                </div>
                <div>
                    <strong>${stats.pending}</strong>
                    <span>Remaining</span>
                </div>
                <div>
                    <strong>${stats.overdue}</strong>
                    <span>At Risk / Overdue</span>
                </div>
                <div>
                    <strong>${stats.total}</strong>
                    <span>Total Planned</span>
                </div>
            `;
        }

        // 2. Weekly Trend Bar Chart
        const trendContainer = document.getElementById("progressTrendsContainer");
        if (trendContainer) {
            const maxVal = Math.max(1, ...stats.weeklyTrends.map(t => t.completedCount));
            const chartHtml = stats.weeklyTrends.map(function (item) {
                const heightPct = Math.max(8, Math.round((item.completedCount / maxVal) * 100));
                return `
                    <div class="chart-bar-col" title="${escapeHTML(item.date)}: ${item.completedCount} completed">
                        <span class="chart-bar-value">${item.completedCount > 0 ? item.completedCount : ""}</span>
                        <div class="chart-bar-pillar ${item.isToday ? "today-bar" : ""}" style="height: ${heightPct}%;"></div>
                        <span class="chart-bar-label">${escapeHTML(item.dayName)}</span>
                    </div>
                `;
            }).join("");

            trendContainer.innerHTML = chartHtml;
        }

        // 3. Subject Breakdown
        const subjectContainer = document.getElementById("progressSubjectsList");
        if (subjectContainer) {
            if (stats.subjects.length === 0) {
                subjectContainer.innerHTML = `<p style="color:var(--muted); font-size:13px;">No subjects recorded yet.</p>`;
            } else {
                subjectContainer.innerHTML = stats.subjects.map(function (sub) {
                    return `
                        <div class="subject">
                            <div class="subject-header">
                                <span>${escapeHTML(sub.subject)} (${sub.completed}/${sub.total})</span>
                                <strong>${sub.percentage}%</strong>
                            </div>
                            <div class="subject-bar">
                                <div class="subject-fill" style="width: ${sub.percentage}%;"></div>
                            </div>
                        </div>
                    `;
                }).join("");
            }
        }

        // 4. Topics At Risk
        const riskContainer = document.getElementById("progressRiskList");
        if (riskContainer) {
            if (stats.overdueTasks.length === 0) {
                riskContainer.innerHTML = `
                    <div class="memora-empty-state" style="padding:20px;">
                        <p style="margin:0; color:#059669; font-weight:600;">✨ All topics are currently on track! No overdue tasks.</p>
                    </div>
                `;
            } else {
                riskContainer.innerHTML = stats.overdueTasks.map(function (t) {
                    const rel = formatRelativeDate(t.date);
                    return `
                        <div class="risk-item-row">
                            <div class="risk-item-left">
                                <h4>${escapeHTML(t.title)}</h4>
                                <p>📚 ${escapeHTML(t.subject)} · Due ${escapeHTML(formatDate(t.date))}</p>
                            </div>
                            <div class="risk-actions">
                                <span class="risk-status-badge">⚠️ ${escapeHTML(rel.label)}</span>
                                <button type="button" class="risk-complete-btn" data-risk-complete="${escapeHTML(t.id)}">Mark done</button>
                            </div>
                        </div>
                    `;
                }).join("");
                riskContainer.querySelectorAll("[data-risk-complete]").forEach(function (button) {
                    button.addEventListener("click", function () {
                        toggleTask(button.dataset.riskComplete, true);
                    });
                });
            }
        }

        // 5. Recent Activity
        const activityContainer = document.getElementById("progressActivityList");
        if (activityContainer) {
            if (stats.recentActivity.length === 0) {
                activityContainer.innerHTML = `<p style="color:var(--muted); font-size:13px;">No recent activity yet.</p>`;
            } else {
                activityContainer.innerHTML = stats.recentActivity.map(function (act) {
                    const isComp = act.type === "completed";
                    return `
                        <div class="activity-row">
                            <div class="activity-icon" style="${isComp ? "" : "background:#E0E7FF; color:#4338CA;"}">
                                ${isComp ? "✓" : "+"}
                            </div>
                            <div class="activity-content">
                                <h4>${isComp ? "Completed" : "Created"}: ${escapeHTML(act.task.title)}</h4>
                                <p>${escapeHTML(act.timeFormatted)} · ${escapeHTML(act.task.subject)}</p>
                            </div>
                        </div>
                    `;
                }).join("");
            }
        }
    }

    /* =====================================================
       PAGE: DASHBOARD (dashboard.html)
       ===================================================== */

    function renderDashboardPage() {
        const topbar = document.querySelector(".topbar");
        if (!topbar) return;

        const tasks = getTasks();
        const profile = getProfile();
        const today = getToday();
        const stats = getTaskStats();

        // 1. Personalized Greeting
        const greetingHeader = topbar.querySelector("h1");
        if (greetingHeader) {
            const hour = new Date().getHours();
            let period = "Good Morning";
            if (hour >= 12 && hour < 17) period = "Good Afternoon";
            else if (hour >= 17) period = "Good Evening";
            greetingHeader.textContent = `${period}, ${profile.name}! 👋`;
        }

        // 2. Dynamic Stat Cards
        updateDashboardStatCard("Topics", stats.total);
        updateDashboardStatCard("Completed", stats.completed);
        updateDashboardStatCard("Day Streak", "5");
        updateDashboardStatCard("Study Time", `${Math.max(2, Math.round(stats.completed * 2.5))}h`);

        // 3. Upcoming Exam / Priority Card
        const examCard = document.querySelector(".exam-card");
        if (examCard && stats.nearestExam) {
            const ex = stats.nearestExam;
            const exDate = new Date(ex.date + "T00:00:00");
            const dayNum = exDate.getDate();
            const monthShort = exDate.toLocaleDateString("en-US", { month: "short" }).toUpperCase();

            const titleEl = examCard.querySelector("h2");
            const labelEl = examCard.querySelector(".small-title");
            const descEl = examCard.querySelector("div > p:last-child");
            const strongDate = examCard.querySelector(".exam-date strong");
            const spanMonth = examCard.querySelector(".exam-date span");

            if (labelEl) labelEl.textContent = ex.type === "Exam" ? "UPCOMING EXAMINATION" : "HIGH PRIORITY DEADLINE";
            if (titleEl) titleEl.textContent = ex.title;
            if (descEl) descEl.textContent = `${ex.subject} · ${ex.description || "Stay prepared and keep up the momentum!"}`;
            if (strongDate) strongDate.textContent = dayNum;
            if (spanMonth) spanMonth.textContent = monthShort;
        }

        // 4. Today's Plan (Interactive Task List)
        const dashboardTaskList = document.querySelector(".content-card .task-list");
        if (dashboardTaskList) {
            const todayTasks = tasks.filter(t => t.date === today && !t.completed);
            const todayCompleted = tasks.filter(t => t.date === today && t.completed);

            if (todayTasks.length === 0 && todayCompleted.length === 0) {
                dashboardTaskList.innerHTML = `
                    <div class="empty-task-message">
                        🎉 All caught up for today! Click <strong>Create Task</strong> to schedule your study.
                    </div>
                `;
            } else {
                const combined = todayTasks.concat(todayCompleted.slice(0, 2));
                dashboardTaskList.innerHTML = combined.map(function (task) {
                    return `
                        <div class="task-item global-dashboard-task ${task.completed ? "completed" : ""}" data-task-id="${escapeHTML(task.id)}">
                            <button type="button" class="task-check global-task-checkbox ${task.completed ? "checked" : ""}" data-task-id="${escapeHTML(task.id)}" aria-label="${task.completed ? "Mark pending" : "Mark completed"}">
                                ${task.completed ? "✓" : ""}
                            </button>
                            <div class="task-info">
                                <h3>${escapeHTML(task.title)}</h3>
                                <p>${escapeHTML(task.subject)}${task.time ? ` · ${escapeHTML(formatTime(task.time))}` : ""}</p>
                            </div>
                            <span class="task-time badge-priority ${task.priority.toLowerCase()}">
                                ${escapeHTML(task.priority)}
                            </span>
                        </div>
                    `;
                }).join("");

                // Attach checkbox listeners
                dashboardTaskList.querySelectorAll(".global-task-checkbox").forEach(function (btn) {
                    btn.addEventListener("click", function (e) {
                        e.stopPropagation();
                        toggleTask(btn.dataset.taskId);
                    });
                });
            }
        }

        // 5. Revision Calendar 5-Day Preview
        const previewContainer = document.querySelector(".calendar-preview");
        if (previewContainer) {
            let previewHtml = "";
            for (let i = -2; i <= 2; i++) {
                const dayStr = addDays(today, i);
                const dObj = new Date(dayStr + "T00:00:00");
                const dayNameShort = dObj.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
                const dNumber = String(dObj.getDate()).padStart(2, "0");

                const dayTasks = tasks.filter(t => t.date === dayStr);
                const isCompletedDay = dayTasks.length > 0 && dayTasks.every(t => t.completed);
                const isToday = i === 0;

                let cls = "calendar-day";
                if (isToday) cls += " today";
                else if (isCompletedDay) cls += " completed";

                previewHtml += `
                    <div class="${cls}">
                        <span>${escapeHTML(dayNameShort)}</span>
                        <strong>${dNumber}</strong>
                        ${isToday ? "<small>Today</small>" : isCompletedDay ? "<small>✓</small>" : (dayTasks.length > 0 ? `<small>${dayTasks.length}t</small>` : "")}
                    </div>
                `;
            }
            previewContainer.innerHTML = previewHtml;
        }

        // 6. Overall Progress Widget on Dashboard
        const dashCircle = document.querySelector(".progress-container .progress-circle");
        if (dashCircle) {
            dashCircle.style.background = `conic-gradient(var(--primary) ${stats.percentage}%, var(--light-purple) ${stats.percentage}%)`;
            const strongEl = dashCircle.querySelector("strong");
            if (strongEl) strongEl.textContent = `${stats.percentage}%`;
        }

        const dashDetails = document.querySelector(".progress-details");
        if (dashDetails) {
            dashDetails.innerHTML = `
                <p><span class="legend-dot completed-dot"></span> Completed: ${stats.completed}</p>
                <p><span class="legend-dot remaining-dot"></span> Remaining: ${stats.pending}</p>
            `;
        }
    }

    function updateDashboardStatCard(label, value) {
        document.querySelectorAll(".stat-card").forEach(function (card) {
            const p = card.querySelector("p");
            const h3 = card.querySelector("h3");
            if (p && h3 && p.textContent.trim().toLowerCase() === label.toLowerCase()) {
                h3.textContent = value;
            }
        });
    }

    /* =====================================================
       PAGE: USER PROFILE (profile.html)
       ===================================================== */

    function renderProfilePage() {
        const profileCard = document.querySelector(".profile-card");
        if (!profileCard) return;

        const profile = getProfile();

        const h2 = profileCard.querySelector(".profile-header h2");
        const pEmail = profileCard.querySelector(".profile-header p");

        if (h2) h2.textContent = profile.name;
        if (pEmail) pEmail.textContent = profile.email || "student@example.com";

        const infoRows = profileCard.querySelectorAll(".info-row");
        infoRows.forEach(function (row) {
            const span = row.querySelector("span");
            const strong = row.querySelector("strong");
            if (!span || !strong) return;
            const text = span.textContent.trim().toLowerCase();
            if (text.includes("course")) strong.textContent = profile.course || "B.Tech CSE";
            if (text.includes("year")) strong.textContent = profile.year || "3rd Year";
            if (text.includes("college") || text.includes("university")) strong.textContent = profile.college || "Institute of Technology";
        });

        const editBtn = document.getElementById("editProfile");
        if (editBtn && !editBtn.dataset.connected) {
            editBtn.dataset.connected = "true";
            editBtn.addEventListener("click", openEditProfileModal);
        }

        const logoutBtn = document.getElementById("logout");
        if (logoutBtn && !logoutBtn.dataset.connected) {
            logoutBtn.dataset.connected = "true";
            logoutBtn.addEventListener("click", function () {
                if (window.confirm("Are you sure you want to log out of Memora?")) {
                    localStorage.removeItem("memora_logged_in");
                    window.location.href = "login.html";
                }
            });
        }
    }

    function openEditProfileModal() {
        let modal = document.getElementById("memoraEditProfileModal");
        if (!modal) {
            modal = document.createElement("div");
            modal.id = "memoraEditProfileModal";
            modal.className = "global-task-modal";
            modal.innerHTML = `
                <div class="global-task-modal-box">
                    <div class="global-task-modal-header">
                        <div>
                            <p class="global-modal-label">MEMORA PROFILE</p>
                            <h2>Edit Your Profile</h2>
                            <p>Update your personal information & defaults.</p>
                        </div>
                        <button type="button" class="global-close-task" id="closeProfileModal">×</button>
                    </div>

                    <form id="editProfileForm">
                        <div class="global-form-group">
                            <label for="profName">Full Name</label>
                            <input type="text" id="profName" required>
                        </div>
                        <div class="global-form-group">
                            <label for="profEmail">Email</label>
                            <input type="email" id="profEmail" required>
                        </div>
                        <div class="global-form-row">
                            <div class="global-form-group">
                                <label for="profCourse">Course</label>
                                <input type="text" id="profCourse" required>
                            </div>
                            <div class="global-form-group">
                                <label for="profYear">Year</label>
                                <input type="text" id="profYear" required>
                            </div>
                        </div>
                        <div class="global-form-group">
                            <label for="profCollege">University / College</label>
                            <input type="text" id="profCollege" required>
                        </div>
                        <div class="global-form-actions">
                            <button type="button" class="global-cancel-task" id="cancelProfileModal">Cancel</button>
                            <button type="submit" class="global-save-task">Save Profile</button>
                        </div>
                    </form>
                </div>
            `;
            document.body.appendChild(modal);

            document.getElementById("closeProfileModal").addEventListener("click", () => modal.classList.remove("show"));
            document.getElementById("cancelProfileModal").addEventListener("click", () => modal.classList.remove("show"));
            modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("show"); });

            document.getElementById("editProfileForm").addEventListener("submit", function (e) {
                e.preventDefault();
                const updated = {
                    name: document.getElementById("profName").value.trim() || "Janwi",
                    email: document.getElementById("profEmail").value.trim() || "",
                    course: document.getElementById("profCourse").value.trim() || "B.Tech CSE",
                    year: document.getElementById("profYear").value.trim() || "3rd Year",
                    college: document.getElementById("profCollege").value.trim() || "Institute of Technology"
                };
                saveProfile(updated);
                modal.classList.remove("show");
                showToast("Profile updated successfully!");
                renderEverywhere();
            });
        }

        const profile = getProfile();
        document.getElementById("profName").value = profile.name;
        document.getElementById("profEmail").value = profile.email;
        document.getElementById("profCourse").value = profile.course;
        document.getElementById("profYear").value = profile.year;
        document.getElementById("profCollege").value = profile.college;

        modal.classList.add("show");
    }

    /* =====================================================
       PROFILE DROPDOWN & HEADER BUTTONS
       ===================================================== */

    function getInitials(name) {
        if (!name) return "J";
        return name
            .split(" ")
            .filter(Boolean)
            .map(part => part.charAt(0))
            .join("")
            .substring(0, 2)
            .toUpperCase() || "J";
    }

    function createProfileButton() {
        const profile = getProfile();
        document.querySelectorAll("[data-profile-button]").forEach(function (button) {
            button.innerHTML = `
                <span class="profile-avatar">${escapeHTML(getInitials(profile.name))}</span>
                <span class="profile-button-name">${escapeHTML(profile.name)}</span>
                <span class="profile-arrow">▾</span>
            `;
        });
    }

    function createProfileMenu() {
        if (document.getElementById("memoraProfileMenu")) return;

        const menu = document.createElement("div");
        menu.id = "memoraProfileMenu";
        menu.className = "memora-profile-menu";

        const profile = getProfile();
        const activeWorkspace = getActiveWorkspace();

        menu.innerHTML = `
            <div class="profile-menu-header">
                <div class="profile-menu-avatar">${escapeHTML(getInitials(profile.name))}</div>
                <div>
                    <strong id="menuProfileName">${escapeHTML(profile.name)}</strong>
                    <span id="menuProfileEmail">${escapeHTML(profile.email || "Student account")}</span>
                </div>
            </div>

            <div class="profile-menu-divider"></div>

            <div style="padding: 6px 12px; font-size:11px; font-weight:700; color:var(--muted); text-transform:uppercase;">Active Workspace</div>
            <button type="button" data-profile-action="workspace-all">
                🌐 All Workspaces ${activeWorkspace === "All" ? "✓" : ""}
            </button>
            <button type="button" data-profile-action="workspace-personal">
                👤 Personal Workspace ${activeWorkspace === "Personal" ? "✓" : ""}
            </button>
            <button type="button" data-profile-action="workspace-collab">
                👥 Collaborative Workspace ${activeWorkspace === "Collaborative" ? "✓" : ""}
            </button>

            <div class="profile-menu-divider"></div>

            <button type="button" data-profile-action="view-profile">👤 View Profile</button>
            <button type="button" data-profile-action="edit-profile">✏️ Edit Profile</button>

            <div class="profile-menu-divider"></div>

            <button type="button" data-profile-action="logout" class="profile-logout">↪ Log out</button>
        `;

        document.body.appendChild(menu);

        menu.addEventListener("click", function (e) {
            const btn = e.target.closest("[data-profile-action]");
            if (!btn) return;
            const action = btn.dataset.profileAction;
            closeProfileMenu();

            if (action === "workspace-all") setActiveWorkspace("All");
            if (action === "workspace-personal") setActiveWorkspace("Personal");
            if (action === "workspace-collab") setActiveWorkspace("Collaborative");
            if (action === "view-profile") window.location.href = "profile.html";
            if (action === "edit-profile") openEditProfileModal();
            if (action === "logout") {
                if (window.confirm("Are you sure you want to log out?")) {
                    localStorage.removeItem("memora_logged_in");
                    window.location.href = "login.html";
                }
            }
        });
    }

    function toggleProfileMenu(button) {
        const menu = document.getElementById("memoraProfileMenu");
        if (!menu) return;

        if (menu.classList.contains("show")) {
            closeProfileMenu();
            return;
        }

        const rect = button.getBoundingClientRect();
        menu.style.top = `${rect.bottom + 8}px`;
        menu.style.right = `${Math.max(16, window.innerWidth - rect.right)}px`;
        menu.classList.add("show");
    }

    function closeProfileMenu() {
        const menu = document.getElementById("memoraProfileMenu");
        if (menu) menu.classList.remove("show");
    }

    function connectProfileButtons() {
        createProfileMenu();
        document.querySelectorAll("[data-profile-button]").forEach(function (button) {
            if (button.dataset.profileConnected === "true") return;
            button.dataset.profileConnected = "true";

            button.addEventListener("click", function (e) {
                e.stopPropagation();
                toggleProfileMenu(button);
            });
        });

        document.addEventListener("click", closeProfileMenu);
    }

    function connectCreateButtons() {
        document.querySelectorAll("[data-create-task], #globalCreateTaskBtn").forEach(function (btn) {
            if (btn.dataset.taskConnected === "true") return;
            btn.dataset.taskConnected = "true";

            btn.addEventListener("click", function (e) {
                e.preventDefault();
                openTaskModal();
            });
        });
    }

    function addGlobalHeaderButtons() {
        const topbar = document.querySelector(".topbar, .header, .page-header");
        if (topbar && !topbar.querySelector(".global-header-actions")) {
            const actions = document.createElement("div");
            actions.className = "global-header-actions";
            actions.innerHTML = `
                <button type="button" class="global-create-task-button" data-create-task>
                    <span>+</span> Create Task
                </button>
                <button type="button" class="global-profile-button" data-profile-button aria-label="Open profile">
                </button>
            `;
            topbar.appendChild(actions);
        }
    }

    /* =====================================================
       TOAST NOTIFICATIONS
       ===================================================== */

    function showToast(message) {
        let toast = document.getElementById("memoraToast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "memoraToast";
            toast.className = "memora-toast";
            document.body.appendChild(toast);
        }

        toast.textContent = message;
        toast.classList.add("show");

        clearTimeout(toast._timeout);
        toast._timeout = setTimeout(function () {
            toast.classList.remove("show");
        }, 2800);
    }

    /* =====================================================
       GLOBAL RENDER DISPATCHER
       ===================================================== */

    function renderEverywhere() {
        renderDashboardPage();
        renderTaskPage();
        renderCalendarPage();
        renderProgressPage();
        renderProfilePage();
        createProfileButton();
    }

    /* =====================================================
       PUBLIC API EXPOSURE
       ===================================================== */

    window.MemoraTaskSystem = {
        getTasks,
        saveTasks,
        createTask,
        updateTask,
        deleteTask,
        toggleTask,
        getTaskStats,
        openTaskModal,
        closeTaskModal,
        renderEverywhere,
        getActiveWorkspace,
        setActiveWorkspace,
        getProfile,
        saveProfile
    };

    /* =====================================================
       INITIALIZATION
       ===================================================== */

    function init() {
        createUnifiedTaskModal();
        addGlobalHeaderButtons();
        connectCreateButtons();
        connectProfileButtons();
        initTaskPageControls();
        initCalendarControls();
        renderEverywhere();

        // Listen for storage changes across tabs
        window.addEventListener("storage", function (e) {
            if (e.key === STORAGE_KEY || e.key === PROFILE_KEY || e.key === ACTIVE_WORKSPACE_KEY) {
                renderEverywhere();
            }
        });

        // Listen for internal app updates
        window.addEventListener("memoraTasksUpdated", renderEverywhere);
        window.addEventListener("memoraProfileUpdated", renderEverywhere);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
