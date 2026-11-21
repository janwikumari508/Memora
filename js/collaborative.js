/* =========================================================
   MEMORA — COLLABORATIVE WORKSPACE CONTROLLER (collaborative.js)
   Team Overview, Shared Tasks, Project & Member Management,
   Meeting Room with Notes, Shared Resources, and Profile.
   ========================================================= */

(function (window) {
    "use strict";

    const COLLAB_STORAGE_KEY = "memora_collaborative_data";

    function getDefaultCollabData() {
        const today = Memora.Utils.getToday();
        const tomorrow = Memora.Utils.addDays(today, 1);
        const inThreeDays = Memora.Utils.addDays(today, 3);
        const inFiveDays = Memora.Utils.addDays(today, 5);

        return {
            team: {
                name: "Computer Science · Project Alpha",
                tagline: "Autonomous Campus Study Planner & Collaboration Suite",
                institution: "Institute of Technology",
                lead: "Janwi Kumari"
            },
            members: [
                { id: "m1", name: "Janwi Kumari", role: "Architecture & Frontend Lead", email: "janwi@student.edu", avatar: "JK" },
                { id: "m2", name: "Ayush Kumar", role: "Backend Services & Storage", email: "ayush@student.edu", avatar: "AK" },
                { id: "m3", name: "Rohan Sharma", role: "UI Components & Accessibility", email: "rohan@student.edu", avatar: "RS" },
                { id: "m4", name: "Ananya Mishra", role: "Testing & Documentation", email: "ananya@student.edu", avatar: "AM" }
            ],
            projects: [
                {
                    id: "p1",
                    name: "Campus Study Planner SaaS",
                    description: "Deliver modular personal productivity suites with IndexedDB Document Vault.",
                    progress: 75,
                    status: "Active",
                    dueDate: inFiveDays,
                    lead: "Janwi Kumari"
                },
                {
                    id: "p2",
                    name: "API Spec & Synchronization",
                    description: "Author comprehensive OpenAPI definitions and local-first data models.",
                    progress: 45,
                    status: "In Review",
                    dueDate: Memora.Utils.addDays(today, 10),
                    lead: "Ayush Kumar"
                }
            ],
            meetings: [
                {
                    id: "mtg1",
                    title: "Sprint Sync: Storage Engine & Vault",
                    date: today,
                    time: "16:30",
                    participants: ["Janwi", "Ayush", "Rohan", "Ananya"],
                    agenda: "Evaluate IndexedDB performance and test fallback mechanisms.",
                    notes: "Confirmed IndexedDB object store with ArrayBuffer blob storage for PDF files."
                },
                {
                    id: "mtg2",
                    title: "Capstone Prototype Dry Run",
                    date: inThreeDays,
                    time: "14:00",
                    participants: ["Janwi", "Ayush", "Rohan"],
                    agenda: "Slide deck review, demo dry run, and presentation roles.",
                    notes: ""
                }
            ],
            resources: [
                {
                    id: "res1",
                    title: "System Architecture & Data Flow.pdf",
                    size: "2.4 MB",
                    uploadedBy: "Ayush",
                    date: today
                },
                {
                    id: "res2",
                    title: "Sprint Backlog & User Stories.docx",
                    size: "620 KB",
                    uploadedBy: "Janwi",
                    date: Memora.Utils.addDays(today, -2)
                },
                {
                    id: "res3",
                    title: "Botanical Color Tokens Reference.json",
                    size: "45 KB",
                    uploadedBy: "Rohan",
                    date: Memora.Utils.addDays(today, -3)
                }
            ],
            activity: [
                { text: "<strong>Janwi</strong> completed task: <em>Database Normalization</em>", time: "2 hours ago", icon: "✓" },
                { text: "<strong>Ayush</strong> scheduled meeting: <em>Sprint Sync: Storage Engine</em>", time: "4 hours ago", icon: "🗓️" },
                { text: "<strong>Rohan</strong> uploaded resource: <em>Botanical Color Tokens</em>", time: "Yesterday", icon: "📁" },
                { text: "<strong>Ananya</strong> joined team workspace <em>Project Alpha</em>", time: "3 days ago", icon: "👥" }
            ]
        };
    }

    const CollabStorage = {
        async syncWithBackend() {
            if (!window.MemoraApi || !Memora.Auth.isLoggedIn()) return;
            try {
                // Fetch user workspaces
                const wsRes = await window.MemoraApi.Workspaces.getAll();
                if (wsRes && wsRes.success && wsRes.workspaces && wsRes.workspaces.length > 0) {
                    const primaryWs = wsRes.workspaces[0].workspace;
                    this.activeWorkspaceId = primaryWs._id;

                    // Fetch full workspace details
                    const detailsRes = await window.MemoraApi.Workspaces.getDetails(primaryWs._id);
                    if (detailsRes && detailsRes.success) {
                        const ws = detailsRes.workspace;
                        const data = this.getData();
                        data.team = {
                            id: ws._id,
                            name: ws.name,
                            tagline: ws.tagline,
                            institution: ws.institution,
                            lead: ws.ownerId?.name || "Team Lead"
                        };
                        if (detailsRes.members) {
                            data.members = detailsRes.members.map(m => ({
                                id: m.userId?._id || m._id,
                                name: m.userId?.name || "Member",
                                email: m.userId?.email || "",
                                role: m.title || m.role,
                                avatar: Memora.Profile.getInitials(m.userId?.name)
                            }));
                        }
                        if (ws.projects && ws.projects.length > 0) {
                            data.projects = ws.projects;
                        }
                        if (ws.activity && ws.activity.length > 0) {
                            data.activity = ws.activity;
                        }
                        this.saveData(data);
                    }
                }

                // Fetch collaborative events/meetings
                const eventsRes = await window.MemoraApi.Events.getAll({ workspaceType: "collaborative" });
                if (eventsRes && eventsRes.success && eventsRes.events) {
                    const data = this.getData();
                    data.meetings = eventsRes.events.map(e => ({
                        id: e._id,
                        title: e.title,
                        date: e.date,
                        time: e.time,
                        participants: e.participants.map(p => p.name || p.email.split("@")[0]),
                        agenda: e.agenda,
                        notes: e.notes
                    }));
                    this.saveData(data);
                }
            } catch (err) {
                console.warn("CollabStorage sync error:", err.message);
            }
        },

        getData() {
            try {
                const raw = localStorage.getItem(COLLAB_STORAGE_KEY);
                if (!raw) {
                    const d = getDefaultCollabData();
                    this.saveData(d);
                    return d;
                }
                return JSON.parse(raw);
            } catch (e) {
                return getDefaultCollabData();
            }
        },

        saveData(data) {
            localStorage.setItem(COLLAB_STORAGE_KEY, JSON.stringify(data));
            window.dispatchEvent(new CustomEvent("memoraCollabUpdated", { detail: data }));
        },

        addMeeting(meetingData) {
            const data = this.getData();
            const tempId = "mtg_" + Date.now().toString(36);
            const newMtg = {
                id: tempId,
                title: meetingData.title.trim(),
                date: meetingData.date,
                time: meetingData.time || "10:00",
                participants: meetingData.participants || ["Janwi", "Ayush"],
                agenda: meetingData.agenda || "",
                notes: ""
            };
            data.meetings.unshift(newMtg);
            data.activity.unshift({
                text: `<strong>You</strong> scheduled a team meeting: <em>${newMtg.title}</em>`,
                time: "Just now",
                icon: "🗓️"
            });
            this.saveData(data);
            Memora.Toast.show(`Meeting scheduled: "${newMtg.title}"`);

            // Persist to backend
            if (window.MemoraApi && Memora.Auth.isLoggedIn()) {
                window.MemoraApi.Events.create({
                    title: newMtg.title,
                    eventType: "meeting",
                    date: newMtg.date,
                    time: newMtg.time,
                    agenda: newMtg.agenda,
                    workspaceType: "collaborative",
                    workspaceId: this.activeWorkspaceId,
                    participants: newMtg.participants.map(p => ({ name: p }))
                }).then(res => {
                    if (res && res.success && res.event) {
                        newMtg.id = String(res.event._id);
                        this.saveData(data);
                    }
                }).catch(err => console.warn(err));
            }

            return newMtg;
        },

        updateMeetingNotes(id, notes) {
            const data = this.getData();
            const mtg = data.meetings.find(m => String(m.id) === String(id));
            if (mtg) {
                mtg.notes = notes;
                this.saveData(data);
                Memora.Toast.show("Meeting notes saved");

                if (window.MemoraApi && Memora.Auth.isLoggedIn()) {
                    window.MemoraApi.Events.update(id, { notes }).catch(err => console.warn(err));
                }
            }
        },

        addProject(projData) {
            const data = this.getData();
            const newProj = {
                id: "proj_" + Date.now().toString(36),
                name: projData.name.trim(),
                description: projData.description.trim(),
                progress: 0,
                status: "Active",
                dueDate: projData.dueDate,
                lead: projData.lead || "Janwi Kumari"
            };
            data.projects.push(newProj);
            data.activity.unshift({
                text: `<strong>You</strong> created project milestone: <em>${newProj.name}</em>`,
                time: "Just now",
                icon: "🚀"
            });
            this.saveData(data);
            Memora.Toast.show(`Project created: "${newProj.name}"`);

            if (window.MemoraApi && Memora.Auth.isLoggedIn() && this.activeWorkspaceId) {
                window.MemoraApi.Workspaces.addProject(this.activeWorkspaceId, newProj).catch(err => console.warn(err));
            }

            return newProj;
        }
    };

    /* =====================================================
       2. COLLABORATIVE DASHBOARD CONTROLLER
       ===================================================== */
    const CollabDashboard = {
        render() {
            const container = document.getElementById("collabDashboardView");
            if (!container) return;

            const collabData = CollabStorage.getData();
            const sharedTasks = Memora.Tasks.getTasks().filter(t => t.workspace.toLowerCase() === "collaborative");
            const completedShared = sharedTasks.filter(t => t.completed).length;

            // 1. Team Banner
            const teamNameEl = document.getElementById("collabTeamName");
            const teamDescEl = document.getElementById("collabTeamDesc");
            const teamAvatarsEl = document.getElementById("collabTeamAvatars");

            if (teamNameEl) teamNameEl.textContent = collabData.team.name;
            if (teamDescEl) teamDescEl.textContent = `${collabData.team.tagline} · ${collabData.team.institution}`;
            if (teamAvatarsEl) {
                teamAvatarsEl.innerHTML = collabData.members.map(m => `
                    <div class="team-member-chip" title="${m.name} (${m.role})">${m.avatar}</div>
                `).join("");
            }

            // 2. Metrics Strip
            this.setText("metricCollabProjects", collabData.projects.length);
            this.setText("metricCollabTasks", `${completedShared}/${sharedTasks.length}`);
            this.setText("metricCollabMeetings", collabData.meetings.length);
            this.setText("metricCollabResources", collabData.resources.length);

            // 3. Projects Grid
            const projGrid = document.getElementById("collabProjectsGrid");
            if (projGrid) {
                projGrid.innerHTML = collabData.projects.map(p => `
                    <div class="project-card">
                        <div>
                            <div class="project-card-header">
                                <h3>${Memora.Utils.escapeHTML(p.name)}</h3>
                                <span class="project-status-badge status-${p.status.toLowerCase().replace(" ", "-")}">${p.status}</span>
                            </div>
                            <p>${Memora.Utils.escapeHTML(p.description)}</p>
                        </div>
                        <div>
                            <div class="project-progress-label">
                                <span>Milestone Progress</span>
                                <strong>${p.progress}%</strong>
                            </div>
                            <div class="project-progress-track">
                                <div class="project-progress-fill" style="width: ${p.progress}%;"></div>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; font-size:0.75rem; color:var(--text-muted);">
                                <span>Lead: ${p.lead.split(" ")[0]}</span>
                                <span>Due: ${Memora.Utils.formatDate(p.dueDate)}</span>
                            </div>
                        </div>
                    </div>
                `).join("");
            }

            // 4. Shared Tasks List
            const sharedTasksContainer = document.getElementById("collabSharedTasksList");
            if (sharedTasksContainer) {
                if (sharedTasks.length === 0) {
                    sharedTasksContainer.innerHTML = `
                        <div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 0.88rem;">
                            No collaborative deliverables yet. Click <strong>+ Create Task</strong> with workspace set to Collaborative.
                        </div>
                    `;
                } else {
                    sharedTasksContainer.innerHTML = sharedTasks.map(t => `
                        <div class="task-card-item ${t.completed ? "is-completed" : ""}">
                            <button type="button" class="task-checkbox-btn ${t.completed ? "checked" : ""}" data-toggle-collab-task="${t.id}">
                                ${t.completed ? "✓" : ""}
                            </button>
                            <div class="task-main-details">
                                <div class="task-title">${Memora.Utils.escapeHTML(t.title)}</div>
                                <div class="task-meta-sub">
                                    <span>${Memora.Utils.escapeHTML(t.subject)}</span>
                                    <span>📅 Due ${Memora.Utils.formatDate(t.date)}</span>
                                    <span class="task-priority-pill priority-${t.priority.toLowerCase()}">${t.priority}</span>
                                </div>
                            </div>
                        </div>
                    `).join("");

                    sharedTasksContainer.querySelectorAll("[data-toggle-collab-task]").forEach(btn => {
                        btn.addEventListener("click", () => {
                            Memora.Tasks.toggleTask(btn.dataset.toggleCollabTask);
                        });
                    });
                }
            }

            // 5. Meeting Room List
            const mtgContainer = document.getElementById("collabMeetingsList");
            if (mtgContainer) {
                mtgContainer.innerHTML = collabData.meetings.map(m => `
                    <div class="meeting-card">
                        <div class="meeting-header">
                            <h4>${Memora.Utils.escapeHTML(m.title)}</h4>
                            <span class="meeting-datetime">📅 ${Memora.Utils.formatDate(m.date)} at ${Memora.Utils.formatTime(m.time)}</span>
                        </div>
                        <div class="meeting-agenda">
                            <strong>Agenda:</strong> ${Memora.Utils.escapeHTML(m.agenda || "General group sprint synchronization.")}
                        </div>
                        <div class="meeting-footer">
                            <span>👥 ${m.participants.join(", ")}</span>
                            <button type="button" class="btn-outline" data-open-meeting-notes="${m.id}" style="padding:4px 10px; font-size:0.75rem;">
                                ${m.notes ? "📝 View Notes" : "✍️ Add Notes"}
                            </button>
                        </div>
                    </div>
                `).join("");

                mtgContainer.querySelectorAll("[data-open-meeting-notes]").forEach(btn => {
                    btn.addEventListener("click", () => {
                        this.openMeetingNotesModal(btn.dataset.openMeetingNotes);
                    });
                });
            }

            // 6. Compact Team Calendar Strip
            const calStrip = document.getElementById("collabTeamCalendarStrip");
            if (calStrip) {
                const today = Memora.Utils.getToday();
                let stripHtml = "";
                for (let i = 0; i < 7; i++) {
                    const dStr = Memora.Utils.addDays(today, i);
                    const dObj = new Date(dStr + "T00:00:00");
                    const dayName = dObj.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
                    const dayNum = String(dObj.getDate()).padStart(2, "0");

                    const hasMeeting = collabData.meetings.some(m => m.date === dStr);
                    const hasDeadline = collabData.projects.some(p => p.dueDate === dStr) || sharedTasks.some(t => t.date === dStr);

                    let statusText = "—";
                    if (hasMeeting) statusText = "🗓️ Mtg";
                    else if (hasDeadline) statusText = "🚩 Due";

                    stripHtml += `
                        <div class="mini-cal-day ${i === 0 ? "today" : ""}">
                            <span class="day-name">${dayName}</span>
                            <strong class="day-num">${dayNum}</strong>
                            <small class="day-status" style="${hasMeeting ? 'color:var(--primary); font-weight:700;' : ''}">${statusText}</small>
                        </div>
                    `;
                }
                calStrip.innerHTML = stripHtml;
            }

            // 7. Shared Resources List
            const resContainer = document.getElementById("collabResourcesList");
            if (resContainer) {
                resContainer.innerHTML = collabData.resources.map(r => `
                    <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 14px; background:var(--bg-inset); border-radius:var(--radius-md); margin-bottom:8px; font-size:0.85rem;">
                        <div style="display:flex; align-items:center; gap:10px;">
                            <span style="font-size:1.1rem;">📄</span>
                            <div>
                                <strong style="display:block; font-size:0.85rem;">${Memora.Utils.escapeHTML(r.title)}</strong>
                                <span style="font-size:0.72rem; color:var(--text-muted);">${r.size} · Uploaded by ${r.uploadedBy}</span>
                            </div>
                        </div>
                        <button type="button" class="btn-outline" style="padding:4px 8px; font-size:0.75rem;" onclick="Memora.Toast.show('Resource download simulated: ${r.title}')">Download</button>
                    </div>
                `).join("");
            }

            // 8. Activity Feed List
            const activityContainer = document.getElementById("collabActivityList");
            if (activityContainer) {
                activityContainer.innerHTML = collabData.activity.map(a => `
                    <div class="activity-feed-item">
                        <div class="activity-feed-icon">${a.icon}</div>
                        <div class="activity-feed-text">
                            <div>${a.text}</div>
                            <div class="activity-feed-time">${a.time}</div>
                        </div>
                    </div>
                `).join("");
            }
        },

        setText(id, val) {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        },

        openMeetingNotesModal(meetingId) {
            const collabData = CollabStorage.getData();
            const mtg = collabData.meetings.find(m => m.id === meetingId);
            if (!mtg) return;

            let modal = document.getElementById("meetingNotesModalOverlay");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "meetingNotesModalOverlay";
                modal.className = "global-modal-overlay";
                modal.innerHTML = `
                    <div class="global-modal-box">
                        <div class="modal-header">
                            <div class="modal-header-text">
                                <p>MEETING ROOM NOTES</p>
                                <h2 id="modalMtgTitle">Meeting Notes</h2>
                            </div>
                            <button type="button" class="modal-close-btn" id="modalMtgCloseBtn">×</button>
                        </div>
                        <div style="font-size:0.85rem; color:var(--text-secondary); margin-bottom:14px;" id="modalMtgMeta"></div>
                        <form id="meetingNotesForm">
                            <div class="form-group">
                                <label for="modalMtgNotesInput">Meeting Minutes & Key Decisions</label>
                                <textarea id="modalMtgNotesInput" rows="6" placeholder="Record discussion outcomes, assigned deliverables, and follow-ups..."></textarea>
                            </div>
                            <div class="modal-actions">
                                <button type="button" class="btn-outline" id="modalMtgCancelBtn">Close</button>
                                <button type="submit" class="btn-primary">Save Notes</button>
                            </div>
                        </form>
                    </div>
                `;
                document.body.appendChild(modal);

                const close = () => modal.classList.remove("show");
                modal.querySelector("#modalMtgCloseBtn").addEventListener("click", close);
                modal.querySelector("#modalMtgCancelBtn").addEventListener("click", close);
            }

            modal.querySelector("#modalMtgTitle").textContent = mtg.title;
            modal.querySelector("#modalMtgMeta").textContent = `📅 ${Memora.Utils.formatDate(mtg.date)} at ${Memora.Utils.formatTime(mtg.time)} · Attendees: ${mtg.participants.join(", ")}`;
            modal.querySelector("#modalMtgNotesInput").value = mtg.notes || "";

            modal.querySelector("#meetingNotesForm").onsubmit = (e) => {
                e.preventDefault();
                const notes = modal.querySelector("#modalMtgNotesInput").value.trim();
                CollabStorage.updateMeetingNotes(meetingId, notes);
                modal.classList.remove("show");
                this.render();
            };

            modal.classList.add("show");
        },

        initModals() {
            // Schedule Meeting Trigger
            const scheduleBtn = document.getElementById("collabScheduleMeetingBtn");
            if (scheduleBtn) {
                scheduleBtn.addEventListener("click", () => this.openScheduleMeetingModal());
            }

            // Create Project Trigger
            const projectBtn = document.getElementById("collabAddProjectBtn");
            if (projectBtn) {
                projectBtn.addEventListener("click", () => this.openAddProjectModal());
            }
        },

        openScheduleMeetingModal() {
            let modal = document.getElementById("scheduleMeetingModalOverlay");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "scheduleMeetingModalOverlay";
                modal.className = "global-modal-overlay";
                modal.innerHTML = `
                    <div class="global-modal-box">
                        <div class="modal-header">
                            <div class="modal-header-text">
                                <p>TEAM COORDINATION</p>
                                <h2>Schedule Group Meeting</h2>
                            </div>
                            <button type="button" class="modal-close-btn" id="schedCloseBtn">×</button>
                        </div>
                        <form id="scheduleMeetingForm">
                            <div class="form-group">
                                <label for="schedMtgTitle">Meeting Title *</label>
                                <input type="text" id="schedMtgTitle" placeholder="e.g. Sprint Backlog & Demo Review" required>
                            </div>
                            <div class="form-row">
                                <div class="form-group">
                                    <label for="schedMtgDate">Meeting Date *</label>
                                    <input type="date" id="schedMtgDate" required>
                                </div>
                                <div class="form-group">
                                    <label for="schedMtgTime">Time *</label>
                                    <input type="time" id="schedMtgTime" value="15:00" required>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="schedMtgAgenda">Meeting Agenda & Topics</label>
                                <textarea id="schedMtgAgenda" rows="3" placeholder="Outline specific discussion items..."></textarea>
                            </div>
                            <div class="modal-actions">
                                <button type="button" class="btn-outline" id="schedCancelBtn">Cancel</button>
                                <button type="submit" class="btn-primary">Schedule Meeting</button>
                            </div>
                        </form>
                    </div>
                `;
                document.body.appendChild(modal);

                const close = () => modal.classList.remove("show");
                modal.querySelector("#schedCloseBtn").addEventListener("click", close);
                modal.querySelector("#schedCancelBtn").addEventListener("click", close);

                modal.querySelector("#scheduleMeetingForm").addEventListener("submit", (e) => {
                    e.preventDefault();
                    CollabStorage.addMeeting({
                        title: modal.querySelector("#schedMtgTitle").value,
                        date: modal.querySelector("#schedMtgDate").value,
                        time: modal.querySelector("#schedMtgTime").value,
                        agenda: modal.querySelector("#schedMtgAgenda").value
                    });
                    close();
                    this.render();
                });
            }

            modal.querySelector("#schedMtgDate").value = Memora.Utils.getToday();
            modal.classList.add("show");
        },

        openAddProjectModal() {
            let modal = document.getElementById("addProjectModalOverlay");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "addProjectModalOverlay";
                modal.className = "global-modal-overlay";
                modal.innerHTML = `
                    <div class="global-modal-box">
                        <div class="modal-header">
                            <div class="modal-header-text">
                                <p>PROJECT MANAGEMENT</p>
                                <h2>Create Project Milestone</h2>
                            </div>
                            <button type="button" class="modal-close-btn" id="projCloseBtn">×</button>
                        </div>
                        <form id="addProjectForm">
                            <div class="form-group">
                                <label for="projName">Milestone Title *</label>
                                <input type="text" id="projName" placeholder="e.g. Sprint 2 Prototype Build" required>
                            </div>
                            <div class="form-group">
                                <label for="projDesc">Goal & Deliverables</label>
                                <textarea id="projDesc" rows="3" placeholder="Define completion criteria..."></textarea>
                            </div>
                            <div class="form-group">
                                <label for="projDueDate">Target Completion Date *</label>
                                <input type="date" id="projDueDate" required>
                            </div>
                            <div class="modal-actions">
                                <button type="button" class="btn-outline" id="projCancelBtn">Cancel</button>
                                <button type="submit" class="btn-primary">Create Milestone</button>
                            </div>
                        </form>
                    </div>
                `;
                document.body.appendChild(modal);

                const close = () => modal.classList.remove("show");
                modal.querySelector("#projCloseBtn").addEventListener("click", close);
                modal.querySelector("#projCancelBtn").addEventListener("click", close);

                modal.querySelector("#addProjectForm").addEventListener("submit", (e) => {
                    e.preventDefault();
                    CollabStorage.addProject({
                        name: modal.querySelector("#projName").value,
                        description: modal.querySelector("#projDesc").value,
                        dueDate: modal.querySelector("#projDueDate").value
                    });
                    close();
                    this.render();
                });
            }

            modal.querySelector("#projDueDate").value = Memora.Utils.addDays(Memora.Utils.getToday(), 7);
            modal.classList.add("show");
        }
    };

    /* =====================================================
       3. COLLABORATIVE PROFILE CONTROLLER
       ===================================================== */
    const CollabProfile = {
        render() {
            const container = document.getElementById("collabProfileView");
            if (!container) return;

            const profile = Memora.Profile.getProfile();
            const collabData = CollabStorage.getData();

            this.setText("collabProfName", profile.name);
            this.setText("collabProfEmail", profile.email);
            this.setText("collabProfTeam", collabData.team.name);
            this.setText("collabProfRole", profile.role || "Lead Student Researcher");
            this.setText("collabProfInstitution", collabData.team.institution);

            const avatar = document.getElementById("collabProfAvatar");
            if (avatar) avatar.textContent = Memora.Profile.getInitials(profile.name);

            // Workspace Switcher to Personal
            const switchBtn = document.getElementById("collabSwitchToPersonalBtn");
            if (switchBtn && !switchBtn.dataset.bound) {
                switchBtn.dataset.bound = "true";
                switchBtn.addEventListener("click", () => {
                    Memora.Workspace.switchTo("personal");
                });
            }

            // Logout
            const logoutBtn = document.getElementById("collabLogoutBtn");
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
        }
    };

    /* =====================================================
       4. INITIALIZATION
       ===================================================== */
    document.addEventListener("DOMContentLoaded", () => {
        CollabDashboard.initModals();
        CollabDashboard.render();
        CollabProfile.render();
        CollabStorage.syncWithBackend().then(() => {
            CollabDashboard.render();
            CollabProfile.render();
        });

        window.addEventListener("memoraTasksUpdated", () => CollabDashboard.render());
        window.addEventListener("memoraCollabUpdated", () => CollabDashboard.render());
    });

    window.MemoraCollab = {
        Storage: CollabStorage,
        Dashboard: CollabDashboard,
        Profile: CollabProfile
    };

})(window);
