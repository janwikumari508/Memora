/* =========================================================
   MEMORA — API CLIENT & BACKEND CONNECTOR (api.js)
   Centralized network layer for Auth, Tasks, Workspaces,
   Events, Calendar, Notifications, Users, and Migration.
   ========================================================= */

(function (window) {
    "use strict";

    const DEFAULT_LOCAL_HOST =
        window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
            ? `http://${window.location.hostname}:5001/api`
            : "/api";

    const API_BASE = window.MEMORA_API_BASE || DEFAULT_LOCAL_HOST;
    const TOKEN_KEY = "memora_jwt_token";

    const Api = {
        getBaseUrl() {
            return API_BASE;
        },

        getToken() {
            return localStorage.getItem(TOKEN_KEY);
        },

        setToken(token) {
            if (token) {
                localStorage.setItem(TOKEN_KEY, token);
            } else {
                localStorage.removeItem(TOKEN_KEY);
            }
        },

        clearToken() {
            localStorage.removeItem(TOKEN_KEY);
        },

        async request(endpoint, options = {}) {
            const url = `${API_BASE}${endpoint}`;
            const headers = {
                "Content-Type": "application/json",
                ...(options.headers || {})
            };

            const token = this.getToken();
            if (token) {
                headers["Authorization"] = `Bearer ${token}`;
            }

            try {
                const response = await fetch(url, {
                    ...options,
                    headers
                });

                const data = await response.json().catch(() => ({}));

                if (response.status === 401) {
                    console.warn("API 401 Unauthorized:", data.message);
                    const isAuthEndpoint = endpoint.startsWith("/auth/login") || endpoint.startsWith("/auth/register") || endpoint.startsWith("/auth/google");
                    if (!isAuthEndpoint) {
                        this.clearToken();
                        localStorage.removeItem("memora_logged_in");
                        const inSubdir =
                            window.location.pathname.includes("/personal/") ||
                            window.location.pathname.includes("/collaborative/");
                        if (inSubdir) {
                            window.location.href = "../login.html?session=expired";
                        }
                    }
                }

                if (!response.ok) {
                    const err = new Error(data.message || `Request failed with status ${response.status}`);
                    err.status = response.status;
                    throw err;
                }

                return data;
            } catch (err) {
                console.error(`API Error [${endpoint}]:`, err.message);
                throw err;
            }
        },

        // Auth endpoints
        Auth: {
            async getConfig() {
                return Api.request("/auth/config");
            },

            async googleLogin(credential) {
                const data = await Api.request("/auth/google", {
                    method: "POST",
                    body: JSON.stringify({ credential })
                });
                if (data.token) Api.setToken(data.token);
                return data;
            },

            async login(email, password) {
                const data = await Api.request("/auth/login", {
                    method: "POST",
                    body: JSON.stringify({ email, password })
                });
                if (data.token) Api.setToken(data.token);
                return data;
            },

            async register(name, email, password, course) {
                const data = await Api.request("/auth/register", {
                    method: "POST",
                    body: JSON.stringify({ name, email, password, course })
                });
                if (data.token) Api.setToken(data.token);
                return data;
            },

            async getMe() {
                return Api.request("/auth/me");
            },

            async updateProfile(profileData) {
                return Api.request("/auth/profile", {
                    method: "PUT",
                    body: JSON.stringify(profileData)
                });
            }
        },

        // User endpoints
        Users: {
            async search(q) {
                const query = new URLSearchParams({ q }).toString();
                return Api.request(`/users/search?${query}`);
            }
        },

        // Task endpoints
        Tasks: {
            async getAll(params = {}) {
                const query = new URLSearchParams(params).toString();
                return Api.request(`/tasks${query ? `?${query}` : ""}`);
            },

            async create(taskData) {
                return Api.request("/tasks", {
                    method: "POST",
                    body: JSON.stringify(taskData)
                });
            },

            async update(id, updates) {
                return Api.request(`/tasks/${id}`, {
                    method: "PUT",
                    body: JSON.stringify(updates)
                });
            },

            async toggle(id) {
                return Api.request(`/tasks/${id}/toggle`, {
                    method: "PATCH"
                });
            },

            async delete(id) {
                return Api.request(`/tasks/${id}`, {
                    method: "DELETE"
                });
            }
        },

        // Workspace endpoints
        Workspaces: {
            async getAll() {
                return Api.request("/workspaces");
            },

            async getDetails(id) {
                return Api.request(`/workspaces/${id}`);
            },

            async create(data) {
                return Api.request("/workspaces", {
                    method: "POST",
                    body: JSON.stringify(data)
                });
            },

            async addMember(workspaceId, memberData) {
                return Api.request(`/workspaces/${workspaceId}/members`, {
                    method: "POST",
                    body: JSON.stringify(memberData)
                });
            },

            async removeMember(workspaceId, memberId) {
                return Api.request(`/workspaces/${workspaceId}/members/${memberId}`, {
                    method: "DELETE"
                });
            },

            async addProject(workspaceId, projectData) {
                return Api.request(`/workspaces/${workspaceId}/projects`, {
                    method: "POST",
                    body: JSON.stringify(projectData)
                });
            },

            async updateProject(workspaceId, projectId, updates) {
                return Api.request(`/workspaces/${workspaceId}/projects/${projectId}`, {
                    method: "PATCH",
                    body: JSON.stringify(updates)
                });
            },

            async deleteProject(workspaceId, projectId) {
                return Api.request(`/workspaces/${workspaceId}/projects/${projectId}`, {
                    method: "DELETE"
                });
            },

            async addResource(workspaceId, resourceData) {
                return Api.request(`/workspaces/${workspaceId}/resources`, {
                    method: "POST",
                    body: JSON.stringify(resourceData)
                });
            },

            async deleteResource(workspaceId, resourceId) {
                return Api.request(`/workspaces/${workspaceId}/resources/${resourceId}`, {
                    method: "DELETE"
                });
            }
        },

        // Events & Meetings
        Events: {
            async getAll(params = {}) {
                const query = new URLSearchParams(params).toString();
                return Api.request(`/events${query ? `?${query}` : ""}`);
            },

            async create(eventData) {
                return Api.request("/events", {
                    method: "POST",
                    body: JSON.stringify(eventData)
                });
            },

            async update(id, updates) {
                return Api.request(`/events/${id}`, {
                    method: "PUT",
                    body: JSON.stringify(updates)
                });
            },

            async delete(id) {
                return Api.request(`/events/${id}`, {
                    method: "DELETE"
                });
            }
        },

        // Unified Calendar
        Calendar: {
            async getUnified(month, year, filterType = "all") {
                const params = new URLSearchParams({ filterType });
                if (month) params.append("month", month);
                if (year) params.append("year", year);
                return Api.request(`/calendar?${params.toString()}`);
            }
        },

        // Notifications
        Notifications: {
            async getAll() {
                return Api.request("/notifications");
            },

            async markAsRead(id = "all") {
                return Api.request(`/notifications/${id}/read`, {
                    method: "PATCH"
                });
            },

            async dismiss(id) {
                return Api.request(`/notifications/${id}`, {
                    method: "DELETE"
                });
            },

            async getPreferences() {
                return Api.request("/notifications/preferences");
            },

            async updatePreferences(prefs) {
                return Api.request("/notifications/preferences", {
                    method: "PUT",
                    body: JSON.stringify(prefs)
                });
            }
        },

        // Data Migration
        Migration: {
            async migrateTasks(tasks) {
                return Api.request("/migration/tasks", {
                    method: "POST",
                    body: JSON.stringify({ tasks })
                });
            }
        }
    };

    window.MemoraApi = Api;

})(window);
