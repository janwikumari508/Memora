# Memora — Unified Productivity & Collaborative Workspace Management System

**Memora** is a full-stack web application that brings personal task management, scheduling, resource organization, and team project collaboration into a single platform. It provides two dedicated workspace modes—a **Personal Productivity Workspace** and a **Collaborative Team Workspace**—backed by a Node.js, Express.js, and MongoDB REST API.

---

## Key Features

* **Dual Workspace Architecture**
  * **Personal Workspace:** Dashboard overview, full CRUD task management (priorities, statuses, deadlines, categories), interactive calendar views, progress analytics, a personal resource vault, and profile settings.
  * **Collaborative Workspace:** Shared team workspaces, role-based access control (Owner vs. Member), delegated task assignments, shared resource links, and workspace profile settings.
* **Authentication & Session Management:** Supports email/password sign-up and login as well as Google Identity Services (OAuth 2.0) sign-in, paired with JWT authorization and client session handling[cite: 67].
* **Automated Reminders & Notifications:** Includes a background scheduler (`reminderScheduler.js`) that checks upcoming deadlines and generates notifications[cite: 67].
* **Responsive UI & Theme Support:** Built with modular HTML5, CSS3 (with light/dark mode styling), and ES6+ Vanilla JavaScript[cite: 67].

---

## Tech Stack

* **Frontend:** HTML5, CSS3 (`css/global.css`, `css/personal.css`, `css/collaborative.css`), Vanilla JavaScript (`js/api.js`, `js/app.js`, `js/personal.js`, `js/collaborative.js`), Google Identity Services[cite: 67]
* **Backend:** Node.js, Express.js (`backend/src/server.js`), JWT (`jsonwebtoken`), `bcryptjs`, `node-cron`[cite: 67]
* **Database:** MongoDB with Mongoose ODM (`User`, `Task`, `Event`, `Workspace`, `WorkspaceMember`, `Notification`, `NotificationPreference`)[cite: 67]

---

## Project Structure

```text
Memora/
├── loading.html
├── home.html
├── login.html
├── css/
│   ├── global.css
│   ├── personal.css
│   └── collaborative.css
├── js/
│   ├── api.js
│   ├── app.js
│   ├── personal.js
│   └── collaborative.js
├── personal/
│   ├── dashboard.html
│   ├── tasks.html
│   ├── calendar.html
│   ├── progress.html
│   ├── vault.html
│   └── profile.html
├── collaborative/
│   ├── dashboard.html
│   └── profile.html
└── backend/
    ├── .env.example
    ├── package.json
    ├── test_e2e.js
    └── src/
        ├── server.js
        ├── checkConfig.js
        ├── controllers/
        ├── middleware/
        ├── models/
        ├── routes/
        └── services/
            └── reminderScheduler.js
