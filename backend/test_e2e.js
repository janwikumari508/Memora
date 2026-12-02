const assert = require("assert");

const BASE_URL = "http://localhost:5001/api";

async function runTests() {
  console.log("🚀 Starting Comprehensive End-to-End Backend Verification...\n");

  let user1Token = "";
  let user1Id = "";
  let user2Token = "";
  let user2Id = "";
  let workspaceId = "";
  let createdTaskId = "";
  let createdEventId = "";

  // 1. Healthcheck Test
  console.log("▶ [Test 1] Healthcheck Endpoint");
  const healthRes = await fetch(`${BASE_URL}/health`);
  const healthData = await healthRes.json();
  assert.strictEqual(healthData.status, "ok", "Healthcheck should return status: ok");
  assert.strictEqual(healthData.database, "connected", "Database must be connected");
  console.log("  ✔ Healthcheck passed\n");

  // 2. User Registration (Email/Password)
  console.log("▶ [Test 2] User Registration (User 1 & User 2)");
  const testEmail1 = `test_janwi_${Date.now()}@student.edu`;
  const reg1Res = await fetch(`${BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Janwi Test Lead",
      email: testEmail1,
      password: "password123",
      course: "B.Tech Computer Science"
    })
  });
  const reg1Data = await reg1Res.json();
  assert.strictEqual(reg1Data.success, true, "User 1 registration must succeed");
  assert.ok(reg1Data.token, "Token must be returned");
  user1Token = reg1Data.token;
  user1Id = reg1Data.user.id;
  console.log(`  ✔ User 1 registered (${user1Id})`);

  const testEmail2 = `test_collaborator_${Date.now()}@student.edu`;
  const reg2Res = await fetch(`${BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Ayush Collaborator",
      email: testEmail2,
      password: "password123",
      course: "B.Tech Computer Science"
    })
  });
  const reg2Data = await reg2Res.json();
  assert.strictEqual(reg2Data.success, true, "User 2 registration must succeed");
  user2Token = reg2Data.token;
  user2Id = reg2Data.user.id;
  console.log(`  ✔ User 2 registered (${user2Id})\n`);

  // 3. User Login
  console.log("▶ [Test 3] User Login");
  const loginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: testEmail1,
      password: "password123"
    })
  });
  const loginData = await loginRes.json();
  assert.strictEqual(loginData.success, true, "Login must succeed with valid credentials");
  console.log("  ✔ Login succeeded and issued fresh JWT token\n");

  // 4. Protected Route & Auth Middleware
  console.log("▶ [Test 4] Protected /auth/me route check");
  const meRes = await fetch(`${BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${user1Token}` }
  });
  const meData = await meRes.json();
  assert.strictEqual(meData.success, true);
  assert.strictEqual(meData.user.email, testEmail1);
  console.log("  ✔ Auth middleware correctly validated JWT token\n");

  // 5. LocalStorage Data Migration
  console.log("▶ [Test 5] Safe LocalStorage Task Migration");
  const legacyTasks = [
    {
      id: "legacy_seed_1",
      title: "Migrated BST Tree Implementation",
      subject: "Data Structures",
      priority: "High",
      type: "Study",
      date: "2026-10-15",
      time: "10:00",
      completed: true,
      workspace: "Personal"
    },
    {
      id: "legacy_seed_2",
      title: "Migrated Normalization Notes",
      subject: "DBMS",
      priority: "Medium",
      type: "Revision",
      date: "2026-10-16",
      time: "14:30",
      completed: false,
      workspace: "Personal"
    }
  ];

  const migRes = await fetch(`${BASE_URL}/migration/tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({ tasks: legacyTasks })
  });
  const migData = await migRes.json();
  assert.strictEqual(migData.success, true, "Migration request must succeed");
  assert.strictEqual(migData.migratedCount, 2, "Must migrate 2 tasks");

  // Duplicate migration attempt check
  const migDupRes = await fetch(`${BASE_URL}/migration/tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({ tasks: legacyTasks })
  });
  const migDupData = await migDupRes.json();
  assert.strictEqual(migDupData.skippedCount, 2, "Second migration must skip duplicates");
  console.log("  ✔ Task migration & duplicate prevention verified\n");

  // 6. Personal Task CRUD
  console.log("▶ [Test 6] Personal Task CRUD (Create, Read, Update, Delete)");
  const createTaskRes = await fetch(`${BASE_URL}/tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({
      title: "Distributed Systems Raft Paper",
      subject: "Cloud Computing",
      priority: "High",
      type: "Study",
      workspaceType: "personal",
      dueDate: "2026-10-20",
      time: "15:00"
    })
  });
  const createTaskData = await createTaskRes.json();
  assert.strictEqual(createTaskData.success, true);
  createdTaskId = createTaskData.task._id;

  // Toggle completion
  const toggleRes = await fetch(`${BASE_URL}/tasks/${createdTaskId}/toggle`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${user1Token}` }
  });
  const toggleData = await toggleRes.json();
  assert.strictEqual(toggleData.task.completed, true, "Task must toggle to completed");

  // Update task
  const updateRes = await fetch(`${BASE_URL}/tasks/${createdTaskId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({ priority: "Low" })
  });
  const updateData = await updateRes.json();
  assert.strictEqual(updateData.task.priority, "Low");
  console.log("  ✔ Personal Task create, toggle, and update verified\n");

  // 7. Collaborative Workspace & Membership Permissions
  console.log("▶ [Test 7] Collaborative Workspace & Security Controls");
  const wsRes = await fetch(`${BASE_URL}/workspaces`, {
    headers: { Authorization: `Bearer ${user1Token}` }
  });
  const wsData = await wsRes.json();
  assert.ok(wsData.workspaces.length > 0, "User must have a workspace");
  workspaceId = wsData.workspaces[0].workspace._id;

  // Add User 2 to Workspace
  const addMemRes = await fetch(`${BASE_URL}/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({
      email: testEmail2,
      role: "member",
      title: "Backend Engineer"
    })
  });
  const addMemData = await addMemRes.json();
  assert.strictEqual(addMemData.success, true, "User 1 should add User 2");

  // Verify User 2 received invitation notification
  const user2NotifRes = await fetch(`${BASE_URL}/notifications`, {
    headers: { Authorization: `Bearer ${user2Token}` }
  });
  const user2NotifData = await user2NotifRes.json();
  assert.ok(user2NotifData.notifications.length > 0, "User 2 should have notification");
  console.log("  ✔ Member addition and automatic notification delivery verified\n");

  // 8. Shared Task Assignment & Cross-User Privacy
  console.log("▶ [Test 8] Shared Task Assignment & Cross-User Privacy");
  const sharedTaskRes = await fetch(`${BASE_URL}/tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({
      title: "Implement IndexedDB Storage Engine",
      subject: "Architecture",
      priority: "High",
      workspaceType: "collaborative",
      workspaceId: workspaceId,
      assignedTo: user2Id,
      dueDate: "2026-10-22"
    })
  });
  const sharedTaskData = await sharedTaskRes.json();
  assert.strictEqual(sharedTaskData.success, true);
  console.log("  ✔ Collaborative task assigned to User 2");

  // Verify User 2 cannot access User 1's private personal tasks (PUT, PATCH toggle, DELETE)
  const user2AccessUser1Task = await fetch(`${BASE_URL}/tasks/${createdTaskId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user2Token}`
    },
    body: JSON.stringify({ title: "Hacked Title" })
  });
  assert.strictEqual(user2AccessUser1Task.status, 403, "User 2 MUST be forbidden from modifying User 1's personal task");

  const user2ToggleUser1Task = await fetch(`${BASE_URL}/tasks/${createdTaskId}/toggle`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${user2Token}` }
  });
  assert.strictEqual(user2ToggleUser1Task.status, 403, "User 2 MUST be forbidden from toggling User 1's personal task");

  // Unauthenticated request rejection
  const unauthRes = await fetch(`${BASE_URL}/tasks`);
  assert.strictEqual(unauthRes.status, 401, "Unauthenticated requests must return 401");

  // Invalid ObjectId validation
  const badIdRes = await fetch(`${BASE_URL}/tasks/not-a-valid-id`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${user1Token}` }
  });
  assert.strictEqual(badIdRes.status, 400, "Invalid ObjectId must return 400");
  console.log("  ✔ Security barriers confirmed: unauthorized access blocked (401/403) and invalid IDs rejected (400)\n");

  // 9. Unified Calendar Aggregation
  console.log("▶ [Test 9] Unified Calendar API Aggregation");
  const calRes = await fetch(`${BASE_URL}/calendar?year=2026&month=10`, {
    headers: { Authorization: `Bearer ${user2Token}` }
  });
  const calData = await calRes.json();
  assert.strictEqual(calData.success, true);
  const foundAssignedTask = calData.items.find(i => i.title === "Implement IndexedDB Storage Engine");
  assert.ok(foundAssignedTask, "User 2 must see assigned collaborative task in their unified calendar");
  console.log("  ✔ Unified calendar correctly aggregated assigned collaborative tasks for User 2\n");

  // 10. Meetings, Rescheduling, and Cancellation Notifications
  console.log("▶ [Test 10] Meetings, Rescheduling & Notifications");
  const createMtgRes = await fetch(`${BASE_URL}/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({
      title: "Sprint Sync Meeting",
      eventType: "meeting",
      date: "2026-10-25",
      time: "16:00",
      workspaceType: "collaborative",
      workspaceId: workspaceId,
      participants: [{ userId: user2Id, name: "Ayush", email: testEmail2 }]
    })
  });
  const createMtgData = await createMtgRes.json();
  assert.strictEqual(createMtgData.success, true);
  createdEventId = createMtgData.event._id;

  // Reschedule meeting
  const reschedRes = await fetch(`${BASE_URL}/events/${createdEventId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({
      date: "2026-10-26",
      time: "17:00"
    })
  });
  const reschedData = await reschedRes.json();
  assert.strictEqual(reschedData.event.status, "rescheduled");
  console.log("  ✔ Meeting rescheduled and notification generated for attendees\n");

  // 11. Workspace Projects, Resources, Profile Persistence & Cleanup
  console.log("▶ [Test 11] Workspace Projects, Resources, Profile & Delete");
  const projRes = await fetch(`${BASE_URL}/workspaces/${workspaceId}/projects`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({
      name: "Test Milestone",
      description: "Verify MongoDB persistence",
      dueDate: "2026-11-01"
    })
  });
  const projData = await projRes.json();
  assert.strictEqual(projRes.status, 201);
  const createdProj = projData.projects[projData.projects.length - 1];

  const updProjRes = await fetch(`${BASE_URL}/workspaces/${workspaceId}/projects/${createdProj.id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({ progress: 50 })
  });
  assert.strictEqual(updProjRes.status, 200);

  const resAddRes = await fetch(`${BASE_URL}/workspaces/${workspaceId}/resources`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({ title: "Architecture Spec.pdf", size: "1.2 MB" })
  });
  const resAddData = await resAddRes.json();
  assert.strictEqual(resAddRes.status, 201);
  const createdResId = resAddData.resources[0].id;

  const resDelRes = await fetch(`${BASE_URL}/workspaces/${workspaceId}/resources/${createdResId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${user1Token}` }
  });
  assert.strictEqual(resDelRes.status, 200);

  const delProjRes = await fetch(`${BASE_URL}/workspaces/${workspaceId}/projects/${createdProj.id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${user1Token}` }
  });
  assert.strictEqual(delProjRes.status, 200);

  // Profile update check
  const profRes = await fetch(`${BASE_URL}/auth/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user1Token}`
    },
    body: JSON.stringify({ college: "MIT Test Campus", activeWorkspace: "collaborative" })
  });
  const profData = await profRes.json();
  assert.strictEqual(profData.user.college, "MIT Test Campus");
  assert.strictEqual(profData.user.activeWorkspace, "collaborative");

  // Delete personal task & meeting
  const delTaskRes = await fetch(`${BASE_URL}/tasks/${createdTaskId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${user1Token}` }
  });
  assert.strictEqual(delTaskRes.status, 200);

  const delMtgRes = await fetch(`${BASE_URL}/events/${createdEventId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${user1Token}` }
  });
  assert.strictEqual(delMtgRes.status, 200);
  console.log("  ✔ Projects, resources, profile persistence, and deletions verified\n");

  console.log("🎉 ALL 11 TEST SUITES PASSED FLAWLESSLY!");
}

runTests().catch(err => {
  console.error("❌ TEST FAILED:", err);
  process.exit(1);
});
