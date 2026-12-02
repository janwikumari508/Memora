/* =========================================================
   MEMORA — COLLABORATIVE WORKSPACE CONTROLLER (collaborative.js)
   Team Overview, Shared Tasks, Project & Member Management,
   Meeting Room with Notes, Shared Resources, and Profile.
   ========================================================= */

(function (window) {
    "use strict";

    const COLLAB_STORAGE_KEY = "memora_collaborative_data";

    function getEmptyCollabData() {
        return {
            team: {
                id: null,
                name: "Collaborative Workspace",
                tagline: "Shared Academic & Project Coordination",
                institution: "Institute of Technology",
                lead: ""
            },
            currentUserRole: "owner",
            members: [],
            projects: [],
            meetings: [],
            resources: [],
            activity: []
        };
    }

    const CollabStorage = {
        activeWorkspaceId: null,
        isSyncing: false,

        async syncWithBackend() {
            if (!window.MemoraApi || !Memora.Auth.isLoggedIn()) return;
            this.isSyncing = true;
            try {
                const wsRes = await window.MemoraApi.Workspaces.getAll();
                if (wsRes && wsRes.success && Array.isArray(wsRes.workspaces) && wsRes.workspaces.length > 0) {
                    const primaryWs = wsRes.workspaces[0].workspace;
                    this.activeWorkspaceId = primaryWs._id;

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
                        data.currentUserRole = detailsRes.currentUserRole || "member";
                        data.members = Array.isArray(detailsRes.members)
                            ? detailsRes.members.map((m) => ({
                                id: m.userId?._id || m._id,
                                name: m.userId?.name || "Member",
                                email: m.userId?.email || "",
                                role: m.role || "member",
                                title: m.title || "Collaborator",
                                avatar: Memora.Profile.getInitials(m.userId?.name || "M")
                            }))
                            : [];
                        data.projects = Array.isArray(ws.projects) ? ws.projects : [];
                        data.resources = Array.isArray(ws.resources) ? ws.resources : [];
                        data.activity = Array.isArray(ws.activity) ? ws.activity : [];
                        this.saveData(data);
                    }
                }

                const eventsRes = await window.MemoraApi.Events.getAll({ workspaceType: "collaborative" });
                if (eventsRes && eventsRes.success && Array.isArray(eventsRes.events)) {
                    const data = this.getData();
                    data.meetings = eventsRes.events.map((e) => ({
                        id: e._id,
                        title: e.title,
                        date: e.date,
                        time: e.time,
                        status: e.status || "scheduled",
                        participants: Array.isArray(e.participants)
                            ? e.participants.map((p) => p.name || (p.email ? p.email.split("@")[0] : "Member"))
                            : [],
                        agenda: e.agenda || "",
                        notes: e.notes || ""
                    }));
                    this.saveData(data);
                }
            } catch (err) {
                console.warn("CollabStorage sync error:", err.message);
            } finally {
                this.isSyncing = false;
            }
        },

        getData() {
            try {
                const raw = localStorage.getItem(COLLAB_STORAGE_KEY);
                if (!raw) {
                    return getEmptyCollabData();
                }
                const parsed = JSON.parse(raw);
                return Object.assign(getEmptyCollabData(), parsed);
            } catch (e) {
                return getEmptyCollabData();
            }
        },

        saveData(data) {
            localStorage.setItem(COLLAB_STORAGE_KEY, JSON.stringify(data));
            window.dispatchEvent(new CustomEvent("memoraCollabUpdated", { detail: data }));
        },

        async addMeeting(meetingData) {
            if (!window.MemoraApi || !Memora.Auth.isLoggedIn()) {
                throw new Error("Authentication required");
            }
            const data = this.getData();
            const participantsPayload = data.members.map((m) => ({
                userId: m.id,
                name: m.name,
                email: m.email
            }));

            const res = await window.MemoraApi.Events.create({
                title: meetingData.title.trim(),
                eventType: "meeting",
                date: meetingData.date,
                time: meetingData.time || "10:00",
                agenda: meetingData.agenda || "",
                workspaceType: "collaborative",
                workspaceId: this.activeWorkspaceId,
                participants: participantsPayload
            });

            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show(`Meeting scheduled: "${meetingData.title.trim()}"`);
                return res.event;
            }
            throw new Error(res?.message || "Failed to schedule meeting");
        },

        async updateMeeting(id, updates) {
            if (!window.MemoraApi || !Memora.Auth.isLoggedIn()) return;
            const res = await window.MemoraApi.Events.update(id, updates);
            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show("Meeting updated");
            }
        },

        async deleteMeeting(id) {
            if (!window.MemoraApi || !Memora.Auth.isLoggedIn()) return;
            const res = await window.MemoraApi.Events.delete(id);
            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show("Meeting deleted");
            }
        },

        async addProject(projData) {
            if (!this.activeWorkspaceId) throw new Error("No active collaborative workspace");
            const res = await window.MemoraApi.Workspaces.addProject(this.activeWorkspaceId, {
                name: projData.name.trim(),
                description: projData.description.trim(),
                dueDate: projData.dueDate,
                progress: 0,
                status: "Active"
            });
            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show(`Milestone created: "${projData.name.trim()}"`);
            }
        },

        async updateProject(projectId, updates) {
            if (!this.activeWorkspaceId) return;
            const res = await window.MemoraApi.Workspaces.updateProject(this.activeWorkspaceId, projectId, updates);
            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show("Project progress updated");
            }
        },

        async deleteProject(projectId) {
            if (!this.activeWorkspaceId) return;
            const res = await window.MemoraApi.Workspaces.deleteProject(this.activeWorkspaceId, projectId);
            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show("Project milestone removed");
            }
        },

        async addMember(memberData) {
            if (!this.activeWorkspaceId) throw new Error("No active collaborative workspace");
            const res = await window.MemoraApi.Workspaces.addMember(this.activeWorkspaceId, memberData);
            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show("Team member added");
            }
        },

        async removeMember(memberId) {
            if (!this.activeWorkspaceId) return;
            const res = await window.MemoraApi.Workspaces.removeMember(this.activeWorkspaceId, memberId);
            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show("Member removed");
            }
        },

        async addResource(resourceData) {
            if (!this.activeWorkspaceId) throw new Error("No active collaborative workspace");
            const res = await window.MemoraApi.Workspaces.addResource(this.activeWorkspaceId, resourceData);
            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show(`Shared resource added: "${resourceData.title}"`);
            }
        },

        async deleteResource(resourceId) {
            if (!this.activeWorkspaceId) return;
            const res = await window.MemoraApi.Workspaces.deleteResource(this.activeWorkspaceId, resourceId);
            if (res && res.success) {
                await this.syncWithBackend();
                Memora.Toast.show("Shared resource deleted");
            }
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
            const sharedTasks = Memora.Tasks.getTasks().filter((t) => t.workspace.toLowerCase() === "collaborative");
            const completedShared = sharedTasks.filter((t) => t.completed).length;

            // 1. Team Banner
            const teamNameEl = document.getElementById("collabTeamName");
            const teamDescEl = document.getElementById("collabTeamDesc");
            const teamAvatarsEl = document.getElementById("collabTeamAvatars");

            const profile = Memora.Profile.getProfile();
            const institution = profile.college || collabData.team.institution;

            if (teamNameEl) teamNameEl.textContent = collabData.team.name;
            if (teamDescEl) teamDescEl.textContent = `${collabData.team.tagline} · ${institution}`;
            if (teamAvatarsEl) {
                teamAvatarsEl.innerHTML = collabData.members.map((m) => `
                    <div class="team-member-chip" title="${Memora.Utils.escapeHTML(m.name)} (${Memora.Utils.escapeHTML(m.title || m.role)})">${Memora.Utils.escapeHTML(m.avatar)}</div>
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
                if (collabData.projects.length === 0) {
                    projGrid.innerHTML = `<div style="grid-column:1/-1; padding:24px; text-align:center; color:var(--text-muted); font-size:0.88rem;">No project milestones yet. Click <strong>+ New Milestone</strong> to create one.</div>`;
                } else {
                    projGrid.innerHTML = collabData.projects.map((p) => {
                        const pid = p.id || p._id;
                        const statusClass = (p.status || "Active").toLowerCase().replace(/\s+/g, "-");
                        return `
                        <div class="project-card">
                            <div>
                                <div class="project-card-header">
                                    <h3>${Memora.Utils.escapeHTML(p.name)}</h3>
                                    <span class="project-status-badge status-${statusClass}">${Memora.Utils.escapeHTML(p.status || "Active")}</span>
                                </div>
                                <p>${Memora.Utils.escapeHTML(p.description)}</p>
                            </div>
                            <div>
                                <div class="project-progress-label">
                                    <span>Milestone Progress</span>
                                    <strong>${p.progress || 0}%</strong>
                                </div>
                                <div class="project-progress-track">
                                    <div class="project-progress-fill" style="width: ${p.progress || 0}%;"></div>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; font-size:0.75rem; color:var(--text-muted);">
                                    <span>Lead: ${Memora.Utils.escapeHTML((p.lead || "Team").split(" ")[0])}</span>
                                    <span>Due: ${p.dueDate ? Memora.Utils.formatDate(p.dueDate) : "TBD"}</span>
                                </div>
                                <div style="display:flex; gap:6px; margin-top:10px; padding-top:8px; border-top:1px solid var(--border-subtle);">
                                    <button type="button" class="btn-outline" data-advance-proj="${pid}" data-current-progress="${p.progress || 0}" style="padding:3px 8px; font-size:0.72rem; flex:1;">+25% Progress</button>
                                    <button type="button" class="btn-icon" data-delete-proj="${pid}" style="width:26px; height:26px; font-size:0.72rem;" title="Delete milestone">🗑️</button>
                                </div>
                            </div>
                        </div>
                    `;
                    }).join("");

                    projGrid.querySelectorAll("[data-advance-proj]").forEach((btn) => {
                        btn.addEventListener("click", async () => {
                            const next = Math.min(100, Number(btn.dataset.currentProgress || 0) + 25);
                            try {
                                await CollabStorage.updateProject(btn.dataset.advanceProj, {
                                    progress: next,
                                    status: next >= 100 ? "Completed" : "Active"
                                });
                            } catch (err) {
                                Memora.Toast.show("Error: " + err.message);
                            }
                        });
                    });

                    projGrid.querySelectorAll("[data-delete-proj]").forEach((btn) => {
                        btn.addEventListener("click", async () => {
                            if (window.confirm("Remove this project milestone?")) {
                                try {
                                    await CollabStorage.deleteProject(btn.dataset.deleteProj);
                                } catch (err) {
                                    Memora.Toast.show("Error: " + err.message);
                                }
                            }
                        });
                    });
                }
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
                    sharedTasksContainer.innerHTML = sharedTasks.map((t) => `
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
                            <div class="task-card-actions">
                                <button type="button" class="action-btn-sm" data-edit-collab-task="${t.id}" title="Edit task">✏️</button>
                                <button type="button" class="action-btn-sm" data-delete-collab-task="${t.id}" title="Delete task">🗑️</button>
                            </div>
                        </div>
                    `).join("");

                    sharedTasksContainer.querySelectorAll("[data-toggle-collab-task]").forEach((btn) => {
                        btn.addEventListener("click", async () => {
                            try {
                                await Memora.Tasks.toggleTask(btn.dataset.toggleCollabTask);
                            } catch (err) {
                                Memora.Toast.show("Error: " + err.message);
                            }
                        });
                    });

                    sharedTasksContainer.querySelectorAll("[data-edit-collab-task]").forEach((btn) => {
                        btn.addEventListener("click", () => Memora.TaskModal.open(btn.dataset.editCollabTask));
                    });

                    sharedTasksContainer.querySelectorAll("[data-delete-collab-task]").forEach((btn) => {
                        btn.addEventListener("click", async () => {
                            if (window.confirm("Delete this shared team task?")) {
                                try {
                                    await Memora.Tasks.deleteTask(btn.dataset.deleteCollabTask);
                                } catch (err) {
                                    Memora.Toast.show("Error: " + err.message);
                                }
                            }
                        });
                    });
                }
            }

            // 5. Meeting Room List
            const mtgContainer = document.getElementById("collabMeetingsList");
            if (mtgContainer) {
                if (collabData.meetings.length === 0) {
                    mtgContainer.innerHTML = `<div style="padding:18px; text-align:center; color:var(--text-muted); font-size:0.86rem;">No team meetings scheduled. Click <strong>Schedule Meeting</strong> above.</div>`;
                } else {
                    mtgContainer.innerHTML = collabData.meetings.map((m) => `
                        <div class="meeting-card">
                            <div class="meeting-header">
                                <h4>${Memora.Utils.escapeHTML(m.title)} ${m.status === "rescheduled" ? `<span style="font-size:0.7rem; color:var(--accent-amber);">(Rescheduled)</span>` : ""}</h4>
                                <span class="meeting-datetime">📅 ${Memora.Utils.formatDate(m.date)} at ${Memora.Utils.formatTime(m.time)}</span>
                            </div>
                            <div class="meeting-agenda">
                                <strong>Agenda:</strong> ${Memora.Utils.escapeHTML(m.agenda || "General group sprint synchronization.")}
                            </div>
                            <div class="meeting-footer">
                                <span>👥 ${Memora.Utils.escapeHTML(m.participants.join(", ") || "Team")}</span>
                                <div style="display:flex; gap:6px;">
                                    <button type="button" class="btn-outline" data-open-meeting-notes="${m.id}" style="padding:4px 10px; font-size:0.75rem;">
                                        ${m.notes ? "📝 Notes / Edit" : "✍️ Add Notes"}
                                    </button>
                                    <button type="button" class="btn-icon" data-delete-meeting="${m.id}" style="width:28px; height:28px; font-size:0.75rem;" title="Cancel/Delete meeting">🗑️</button>
                                </div>
                            </div>
                        </div>
                    `).join("");

                    mtgContainer.querySelectorAll("[data-open-meeting-notes]").forEach((btn) => {
                        btn.addEventListener("click", () => {
                            this.openMeetingNotesModal(btn.dataset.openMeetingNotes);
                        });
                    });

                    mtgContainer.querySelectorAll("[data-delete-meeting]").forEach((btn) => {
                        btn.addEventListener("click", async () => {
                            if (window.confirm("Delete this scheduled team meeting?")) {
                                try {
                                    await CollabStorage.deleteMeeting(btn.dataset.deleteMeeting);
                                } catch (err) {
                                    Memora.Toast.show("Error: " + err.message);
                                }
                            }
                        });
                    });
                }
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

                    const hasMeeting = collabData.meetings.some((m) => m.date === dStr);
                    const hasDeadline = collabData.projects.some((p) => p.dueDate === dStr) || sharedTasks.some((t) => t.date === dStr);

                    let statusText = "—";
                    if (hasMeeting) statusText = "🗓️ Mtg";
                    else if (hasDeadline) statusText = "🚩 Due";

                    stripHtml += `
                        <div class="mini-cal-day ${i === 0 ? "today" : ""}">
                            <span class="day-name">${dayName}</span>
                            <strong class="day-num">${dayNum}</strong>
                            <small class="day-status" style="${hasMeeting ? "color:var(--primary); font-weight:700;" : ""}">${statusText}</small>
                        </div>
                    `;
                }
                calStrip.innerHTML = stripHtml;
            }

            // 7. Shared Resources List
            const resContainer = document.getElementById("collabResourcesList");
            if (resContainer) {
                if (collabData.resources.length === 0) {
                    resContainer.innerHTML = `<div style="padding:16px; text-align:center; color:var(--text-muted); font-size:0.85rem;">No shared documents yet. Click <strong>+ Add Resource</strong>.</div>`;
                } else {
                    resContainer.innerHTML = collabData.resources.map((r) => {
                        const rid = r.id || r._id;
                        return `
                        <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 14px; background:var(--bg-inset); border-radius:var(--radius-md); margin-bottom:8px; font-size:0.85rem;">
                            <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                                <span style="font-size:1.1rem;">📄</span>
                                <div style="min-width:0;">
                                    <strong style="display:block; font-size:0.85rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${Memora.Utils.escapeHTML(r.title)}</strong>
                                    <span style="font-size:0.72rem; color:var(--text-muted);">${Memora.Utils.escapeHTML(r.size || "Resource")} · Shared by ${Memora.Utils.escapeHTML(r.uploadedBy || "Team")}</span>
                                </div>
                            </div>
                            <div style="display:flex; gap:6px; flex-shrink:0;">
                                <button type="button" class="btn-outline" data-open-res="${rid}" style="padding:4px 8px; font-size:0.75rem;">${r.url ? "Open" : "Export"}</button>
                                <button type="button" class="btn-icon" data-delete-res="${rid}" style="width:26px; height:26px; font-size:0.72rem;" title="Delete resource">🗑️</button>
                            </div>
                        </div>
                    `;
                    }).join("");

                    resContainer.querySelectorAll("[data-open-res]").forEach((btn) => {
                        btn.addEventListener("click", () => {
                            const resItem = collabData.resources.find((r) => (r.id || r._id) === btn.dataset.openRes);
                            if (!resItem) return;
                            if (resItem.url && /^https?:\/\//i.test(resItem.url)) {
                                window.open(resItem.url, "_blank", "noopener,noreferrer");
                            } else {
                                const blob = new Blob([`Memora Shared Resource\nTitle: ${resItem.title}\nShared By: ${resItem.uploadedBy}\nDate: ${resItem.date}\nURL: ${resItem.url || "N/A"}\n`], { type: "text/plain" });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = `${resItem.title.replace(/[^a-z0-9._-]/gi, "_")}.txt`;
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                                setTimeout(() => URL.revokeObjectURL(url), 1000);
                            }
                        });
                    });

                    resContainer.querySelectorAll("[data-delete-res]").forEach((btn) => {
                        btn.addEventListener("click", async () => {
                            if (window.confirm("Remove this shared resource?")) {
                                try {
                                    await CollabStorage.deleteResource(btn.dataset.deleteRes);
                                } catch (err) {
                                    Memora.Toast.show("Error: " + err.message);
                                }
                            }
                        });
                    });
                }
            }

            // 8. Activity Feed List
            const activityContainer = document.getElementById("collabActivityList");
            if (activityContainer) {
                if (collabData.activity.length === 0) {
                    activityContainer.innerHTML = `<div style="padding:12px; color:var(--text-muted); font-size:0.85rem;">No recent team activity recorded.</div>`;
                } else {
                    activityContainer.innerHTML = collabData.activity.slice(0, 10).map((a) => `
                        <div class="activity-feed-item">
                            <div class="activity-feed-icon">${a.icon || "✓"}</div>
                            <div class="activity-feed-text">
                                <div>${a.text}</div>
                                <div class="activity-feed-time">${a.time || ""}</div>
                            </div>
                        </div>
                    `).join("");
                }
            }
        },

        setText(id, val) {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        },

        openMeetingNotesModal(meetingId) {
            const collabData = CollabStorage.getData();
            const mtg = collabData.meetings.find((m) => String(m.id) === String(meetingId));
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
                                <p>MEETING ROOM NOTES & RESCHEDULE</p>
                                <h2 id="modalMtgTitle">Meeting Notes</h2>
                            </div>
                            <button type="button" class="modal-close-btn" id="modalMtgCloseBtn">×</button>
                        </div>
                        <div style="font-size:0.85rem; color:var(--text-secondary); margin-bottom:14px;" id="modalMtgMeta"></div>
                        <form id="meetingNotesForm">
                            <div class="form-row">
                                <div class="form-group">
                                    <label for="modalMtgDateInput">Date</label>
                                    <input type="date" id="modalMtgDateInput" required>
                                </div>
                                <div class="form-group">
                                    <label for="modalMtgTimeInput">Time</label>
                                    <input type="time" id="modalMtgTimeInput" required>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="modalMtgNotesInput">Meeting Minutes & Key Decisions</label>
                                <textarea id="modalMtgNotesInput" rows="5" placeholder="Record discussion outcomes, assigned deliverables, and follow-ups..."></textarea>
                            </div>
                            <div class="modal-actions">
                                <button type="button" class="btn-outline" id="modalMtgCancelBtn">Close</button>
                                <button type="submit" class="btn-primary" id="modalMtgSaveBtn">Save Meeting</button>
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
            modal.querySelector("#modalMtgMeta").textContent = `👥 Attendees: ${mtg.participants.join(", ") || "Team"}`;
            modal.querySelector("#modalMtgDateInput").value = mtg.date;
            modal.querySelector("#modalMtgTimeInput").value = mtg.time || "10:00";
            modal.querySelector("#modalMtgNotesInput").value = mtg.notes || "";

            modal.querySelector("#meetingNotesForm").onsubmit = async (e) => {
                e.preventDefault();
                const saveBtn = modal.querySelector("#modalMtgSaveBtn");
                try {
                    saveBtn.disabled = true;
                    saveBtn.textContent = "Saving...";
                    await CollabStorage.updateMeeting(meetingId, {
                        date: modal.querySelector("#modalMtgDateInput").value,
                        time: modal.querySelector("#modalMtgTimeInput").value,
                        notes: modal.querySelector("#modalMtgNotesInput").value.trim()
                    });
                    modal.classList.remove("show");
                } catch (err) {
                    Memora.Toast.show("Error: " + err.message);
                } finally {
                    saveBtn.disabled = false;
                    saveBtn.textContent = "Save Meeting";
                }
            };

            modal.classList.add("show");
        },

        initModals() {
            const scheduleBtn = document.getElementById("collabScheduleMeetingBtn");
            if (scheduleBtn) {
                scheduleBtn.addEventListener("click", () => this.openScheduleMeetingModal());
            }

            const projectBtn = document.getElementById("collabAddProjectBtn");
            if (projectBtn) {
                projectBtn.addEventListener("click", () => this.openAddProjectModal());
            }

            const membersBtn = document.getElementById("collabManageMembersBtn");
            if (membersBtn) {
                membersBtn.addEventListener("click", () => this.openMembersModal());
            }

            const resourceBtn = document.getElementById("collabAddResourceBtn");
            if (resourceBtn) {
                resourceBtn.addEventListener("click", () => this.openAddResourceModal());
            }
        },

        openMembersModal() {
            let modal = document.getElementById("manageMembersModalOverlay");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "manageMembersModalOverlay";
                modal.className = "global-modal-overlay";
                modal.innerHTML = `
                    <div class="global-modal-box">
                        <div class="modal-header">
                            <div class="modal-header-text">
                                <p>TEAM MANAGEMENT</p>
                                <h2>Workspace Members</h2>
                            </div>
                            <button type="button" class="modal-close-btn" id="memCloseBtn">×</button>
                        </div>
                        <div id="memCurrentList" style="max-height:200px; overflow-y:auto; margin-bottom:18px;"></div>
                        <form id="addMemberForm">
                            <div class="form-group">
                                <label for="inviteMemberEmail">Invite Member by Email *</label>
                                <input type="email" id="inviteMemberEmail" placeholder="teammate@university.edu" required>
                            </div>
                            <div class="form-row">
                                <div class="form-group">
                                    <label for="inviteMemberTitle">Role Title</label>
                                    <input type="text" id="inviteMemberTitle" placeholder="e.g. Frontend Developer" value="Collaborator">
                                </div>
                                <div class="form-group">
                                    <label for="inviteMemberRole">Access Level</label>
                                    <select id="inviteMemberRole">
                                        <option value="member">Member</option>
                                        <option value="admin">Admin</option>
                                    </select>
                                </div>
                            </div>
                            <div class="modal-actions">
                                <button type="button" class="btn-outline" id="memCancelBtn">Close</button>
                                <button type="submit" class="btn-primary" id="memAddSubmitBtn">+ Invite Member</button>
                            </div>
                        </form>
                    </div>
                `;
                document.body.appendChild(modal);

                const close = () => modal.classList.remove("show");
                modal.querySelector("#memCloseBtn").addEventListener("click", close);
                modal.querySelector("#memCancelBtn").addEventListener("click", close);

                modal.querySelector("#addMemberForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const btn = modal.querySelector("#memAddSubmitBtn");
                    try {
                        btn.disabled = true;
                        btn.textContent = "Inviting...";
                        await CollabStorage.addMember({
                            email: modal.querySelector("#inviteMemberEmail").value.trim(),
                            title: modal.querySelector("#inviteMemberTitle").value.trim(),
                            role: modal.querySelector("#inviteMemberRole").value
                        });
                        modal.querySelector("#inviteMemberEmail").value = "";
                        this.renderMembersModalList(modal);
                    } catch (err) {
                        Memora.Toast.show("Error: " + err.message);
                    } finally {
                        btn.disabled = false;
                        btn.textContent = "+ Invite Member";
                    }
                });
            }

            this.renderMembersModalList(modal);
            modal.classList.add("show");
        },

        renderMembersModalList(modal) {
            const listEl = modal.querySelector("#memCurrentList");
            const data = CollabStorage.getData();
            listEl.innerHTML = data.members.map((m) => `
                <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 12px; background:var(--bg-inset); border-radius:var(--radius-md); margin-bottom:8px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <div class="team-member-chip" style="margin:0; width:30px; height:30px; font-size:0.72rem;">${Memora.Utils.escapeHTML(m.avatar)}</div>
                        <div>
                            <strong style="font-size:0.85rem; display:block;">${Memora.Utils.escapeHTML(m.name)}</strong>
                            <span style="font-size:0.74rem; color:var(--text-muted);">${Memora.Utils.escapeHTML(m.email)} · ${Memora.Utils.escapeHTML(m.title)} (${m.role})</span>
                        </div>
                    </div>
                    ${m.role !== "owner" && (data.currentUserRole === "owner" || data.currentUserRole === "admin")
                        ? `<button type="button" class="btn-outline" data-remove-member="${m.id}" style="padding:3px 8px; font-size:0.72rem; color:#DC2626;">Remove</button>`
                        : `<span style="font-size:0.7rem; font-weight:700; color:var(--sage); text-transform:uppercase;">${m.role}</span>`
                    }
                </div>
            `).join("");

            listEl.querySelectorAll("[data-remove-member]").forEach((btn) => {
                btn.addEventListener("click", async () => {
                    if (window.confirm("Remove this member from the workspace?")) {
                        try {
                            await CollabStorage.removeMember(btn.dataset.removeMember);
                            this.renderMembersModalList(modal);
                        } catch (err) {
                            Memora.Toast.show("Error: " + err.message);
                        }
                    }
                });
            });
        },

        openAddResourceModal() {
            let modal = document.getElementById("addResourceModalOverlay");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "addResourceModalOverlay";
                modal.className = "global-modal-overlay";
                modal.innerHTML = `
                    <div class="global-modal-box">
                        <div class="modal-header">
                            <div class="modal-header-text">
                                <p>TEAM REPOSITORY</p>
                                <h2>Share Project Resource</h2>
                            </div>
                            <button type="button" class="modal-close-btn" id="resCloseBtn">×</button>
                        </div>
                        <form id="addResourceForm">
                            <div class="form-group">
                                <label for="resTitle">Document / Resource Title *</label>
                                <input type="text" id="resTitle" placeholder="e.g. System Architecture Diagram.pdf" required>
                            </div>
                            <div class="form-group">
                                <label for="resUrl">External Link (Optional)</label>
                                <input type="url" id="resUrl" placeholder="https://docs.google.com/...">
                            </div>
                            <div class="form-group">
                                <label for="resSize">Type / Size Label</label>
                                <input type="text" id="resSize" placeholder="e.g. PDF · 1.8 MB" value="Shared Document">
                            </div>
                            <div class="modal-actions">
                                <button type="button" class="btn-outline" id="resCancelBtn">Cancel</button>
                                <button type="submit" class="btn-primary" id="resSaveBtn">Share Resource</button>
                            </div>
                        </form>
                    </div>
                `;
                document.body.appendChild(modal);

                const close = () => modal.classList.remove("show");
                modal.querySelector("#resCloseBtn").addEventListener("click", close);
                modal.querySelector("#resCancelBtn").addEventListener("click", close);

                modal.querySelector("#addResourceForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const btn = modal.querySelector("#resSaveBtn");
                    try {
                        btn.disabled = true;
                        btn.textContent = "Sharing...";
                        await CollabStorage.addResource({
                            title: modal.querySelector("#resTitle").value,
                            url: modal.querySelector("#resUrl").value,
                            size: modal.querySelector("#resSize").value
                        });
                        modal.querySelector("#addResourceForm").reset();
                        close();
                    } catch (err) {
                        Memora.Toast.show("Error: " + err.message);
                    } finally {
                        btn.disabled = false;
                        btn.textContent = "Share Resource";
                    }
                });
            }
            modal.classList.add("show");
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
                                <button type="submit" class="btn-primary" id="schedSaveBtn">Schedule Meeting</button>
                            </div>
                        </form>
                    </div>
                `;
                document.body.appendChild(modal);

                const close = () => modal.classList.remove("show");
                modal.querySelector("#schedCloseBtn").addEventListener("click", close);
                modal.querySelector("#schedCancelBtn").addEventListener("click", close);

                modal.querySelector("#scheduleMeetingForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const saveBtn = modal.querySelector("#schedSaveBtn");
                    try {
                        saveBtn.disabled = true;
                        saveBtn.textContent = "Scheduling...";
                        await CollabStorage.addMeeting({
                            title: modal.querySelector("#schedMtgTitle").value,
                            date: modal.querySelector("#schedMtgDate").value,
                            time: modal.querySelector("#schedMtgTime").value,
                            agenda: modal.querySelector("#schedMtgAgenda").value
                        });
                        modal.querySelector("#scheduleMeetingForm").reset();
                        close();
                    } catch (err) {
                        Memora.Toast.show("Error: " + err.message);
                    } finally {
                        saveBtn.disabled = false;
                        saveBtn.textContent = "Schedule Meeting";
                    }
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
                                <button type="submit" class="btn-primary" id="projSaveBtn">Create Milestone</button>
                            </div>
                        </form>
                    </div>
                `;
                document.body.appendChild(modal);

                const close = () => modal.classList.remove("show");
                modal.querySelector("#projCloseBtn").addEventListener("click", close);
                modal.querySelector("#projCancelBtn").addEventListener("click", close);

                modal.querySelector("#addProjectForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const saveBtn = modal.querySelector("#projSaveBtn");
                    try {
                        saveBtn.disabled = true;
                        saveBtn.textContent = "Creating...";
                        await CollabStorage.addProject({
                            name: modal.querySelector("#projName").value,
                            description: modal.querySelector("#projDesc").value,
                            dueDate: modal.querySelector("#projDueDate").value
                        });
                        modal.querySelector("#addProjectForm").reset();
                        close();
                    } catch (err) {
                        Memora.Toast.show("Error: " + err.message);
                    } finally {
                        saveBtn.disabled = false;
                        saveBtn.textContent = "Create Milestone";
                    }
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
            this.setText("collabProfInstitution", profile.college || collabData.team.institution);

            const avatar = document.getElementById("collabProfAvatar");
            if (avatar) avatar.textContent = Memora.Profile.getInitials(profile.name);

            const switchBtn = document.getElementById("collabSwitchToPersonalBtn");
            if (switchBtn && !switchBtn.dataset.bound) {
                switchBtn.dataset.bound = "true";
                switchBtn.addEventListener("click", () => {
                    Memora.Workspace.switchTo("personal");
                });
            }

            const editBtn = document.getElementById("collabEditProfileBtn");
            if (editBtn && !editBtn.dataset.bound) {
                editBtn.dataset.bound = "true";
                editBtn.addEventListener("click", () => this.openEditModal());
            }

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

        openEditModal() {
            let modal = document.getElementById("collabEditProfileModalOverlay");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "collabEditProfileModalOverlay";
                modal.className = "global-modal-overlay";
                modal.innerHTML = `
                    <div class="global-modal-box">
                        <div class="modal-header">
                            <div class="modal-header-text">
                                <p>TEAM PROFILE</p>
                                <h2>Edit Member Information</h2>
                            </div>
                            <button type="button" class="modal-close-btn" id="cProfCloseBtn">×</button>
                        </div>
                        <form id="collabEditProfileForm">
                            <div class="form-group">
                                <label for="cProfName">Full Name</label>
                                <input type="text" id="cProfName" required>
                            </div>
                            <div class="form-group">
                                <label for="cProfRole">Team Role</label>
                                <input type="text" id="cProfRole" required>
                            </div>
                            <div class="form-group">
                                <label for="cProfCollege">Institution / University</label>
                                <input type="text" id="cProfCollege" required>
                            </div>
                            <div class="modal-actions">
                                <button type="button" class="btn-outline" id="cProfCancelBtn">Cancel</button>
                                <button type="submit" class="btn-primary" id="cProfSaveBtn">Save Changes</button>
                            </div>
                        </form>
                    </div>
                `;
                document.body.appendChild(modal);

                const close = () => modal.classList.remove("show");
                modal.querySelector("#cProfCloseBtn").addEventListener("click", close);
                modal.querySelector("#cProfCancelBtn").addEventListener("click", close);

                modal.querySelector("#collabEditProfileForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const saveBtn = modal.querySelector("#cProfSaveBtn");
                    const payload = {
                        name: modal.querySelector("#cProfName").value.trim(),
                        role: modal.querySelector("#cProfRole").value.trim(),
                        college: modal.querySelector("#cProfCollege").value.trim()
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
            modal.querySelector("#cProfName").value = p.name;
            modal.querySelector("#cProfRole").value = p.role || "Lead Student Researcher";
            modal.querySelector("#cProfCollege").value = p.college || "Institute of Technology";
            modal.classList.add("show");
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
        if (!Memora.Auth.requireAuth()) return;

        CollabDashboard.initModals();
        CollabDashboard.render();
        CollabProfile.render();

        Memora.Auth.refreshSession().then(() => {
            CollabProfile.render();
        });
        if (Memora.Tasks && Memora.Tasks.syncWithBackend) {
            Memora.Tasks.syncWithBackend().then(() => CollabDashboard.render());
        }
        CollabStorage.syncWithBackend().then(() => {
            CollabDashboard.render();
            CollabProfile.render();
        });

        window.addEventListener("memoraTasksUpdated", () => {
            CollabDashboard.render();
            if (document.getElementById("collabDashboardView")) {
                CollabStorage.syncWithBackend();
            }
        });
        window.addEventListener("memoraCollabUpdated", () => CollabDashboard.render());
        window.addEventListener("memoraProfileUpdated", () => CollabProfile.render());
    });

    window.MemoraCollab = {
        Storage: CollabStorage,
        Dashboard: CollabDashboard,
        Profile: CollabProfile
    };

})(window);
