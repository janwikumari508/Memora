const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const reminderScheduler = require("./services/reminderScheduler");

// Routes
const authRoutes = require("./routes/authRoutes");
const taskRoutes = require("./routes/taskRoutes");
const workspaceRoutes = require("./routes/workspaceRoutes");
const eventRoutes = require("./routes/eventRoutes");
const calendarRoutes = require("./routes/calendarRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const migrationRoutes = require("./routes/migrationRoutes");
const userRoutes = require("./routes/userRoutes");

const app = express();
const PORT = process.env.PORT || 5001;

const mongoUri = () => process.env.MONGO_URI?.trim();
const directMongoUri = () => process.env.MONGO_URI_DIRECT?.trim();
const parseMongoUri = (uri) => {
  const match = uri.match(/^(mongodb(?:\+srv)?:\/\/)([^/?#]+)(\/[^?#]*)(?:\?([^#]*))?$/);
  if (!match) throw new Error("MongoDB URI is malformed or missing its database name.");
  const [, scheme, authority, pathname, query = ""] = match;
  const at = authority.lastIndexOf("@");
  const credentials = at >= 0 ? authority.slice(0, at) : "";
  const hosts = (at >= 0 ? authority.slice(at + 1) : authority).split(",");
  const params = new URLSearchParams(query);
  return { scheme, credentials, hosts, pathname, params };
};
const describeMongoUri = (uri) => {
  try {
    const parsed = parseMongoUri(uri);
    const credentials = parsed.credentials ? `${parsed.credentials.split(":", 1)[0]}:***@` : "";
    const query = parsed.params.toString();
    return `${parsed.scheme}${credentials}${parsed.hosts.join(",")}${parsed.pathname}${query ? `?${query}` : ""}`;
  } catch {
    return "<invalid MongoDB URI>";
  }
};

const isSrvUri = (uri) => uri.startsWith("mongodb+srv://");
const validateDirectUri = (uri) => {
  if (!uri.startsWith("mongodb://")) throw new Error("MONGO_URI_DIRECT must use mongodb://.");
  const parsed = parseMongoUri(uri);
  if (!parsed.pathname || parsed.pathname === "/") throw new Error("MONGO_URI_DIRECT must include a database name.");
  if (!parsed.hosts.length || parsed.hosts.some((host) => !/^[^:]+:27017$/.test(host))) throw new Error("MONGO_URI_DIRECT must include every host with an explicit :27017 port.");
  if (parsed.params.get("tls") !== "true" && parsed.params.get("ssl") !== "true") throw new Error("MONGO_URI_DIRECT must enable tls=true (or ssl=true).");
  if (!parsed.params.get("replicaSet")) throw new Error("MONGO_URI_DIRECT must include replicaSet.");
  if (parsed.params.get("authSource") !== "admin") throw new Error("MONGO_URI_DIRECT must include authSource=admin.");
};
const isSrvDnsFailure = (error) =>
  error.code === "ECONNREFUSED" || error.code === "ENOTFOUND" || error.code === "ETIMEOUT" ||
  error.code === "ESERVFAIL" || /querySrv|ENODATA|DNS/i.test(error.message || "");

const mongoHelp = (error, uri) => {
  const code = error.code || error.cause?.code;
  if (isSrvUri(uri) && isSrvDnsFailure(error)) {
    return "Atlas SRV DNS lookup failed. Check DNS/VPN/ISP access. If SRV is blocked, copy Atlas's complete Standard connection string from Connect → Drivers into MONGO_URI_DIRECT (including all shard hosts, replicaSet and authSource=admin); do not guess shard names.";
  }
  if (code === 18 || /Authentication failed|bad auth/i.test(error.message || "")) {
    return "MongoDB authentication failed. Verify the Atlas database user/password, URL-encode special characters in the password, and confirm authSource=admin for a direct URI.";
  }
  if (code === "ETIMEDOUT" || code === "ECONNREFUSED" || /timed out/i.test(error.message || "")) {
    return "MongoDB hosts are unreachable. Check Atlas Network Access/IP allowlist, firewall access to TCP 27017, and the replica set host list.";
  }
  return "Check the MongoDB URI, Atlas database user, Network Access allowlist, and Atlas cluster status.";
};

// CORS configuration
const envOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    ...envOrigins
  ])
);

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  next();
});

app.use(
  cors({
    origin: function (origin, callback) {
      // allow requests with no origin (like mobile apps, curl, Postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const corsErr = new Error("Origin is not allowed by CORS");
      corsErr.status = 403;
      return callback(corsErr);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Health Check Endpoint
app.get("/api/health", (req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? "ok" : "degraded",
    service: "Memora Backend API",
    timestamp: new Date().toISOString(),
    database: databaseReady ? "connected" : "disconnected",
    googleOAuth: process.env.GOOGLE_CLIENT_ID ? "configured" : "missing"
  });
});

// Mount API Routes
app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/calendar", calendarRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/migration", migrationRoutes);
app.use("/api/users", userRoutes);

// Centralized 404 handler
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`
  });
});

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error("Centralized Error:", err.message);
  let status = err.status || 500;
  if (err.name === "CastError" || err.name === "ValidationError") {
    status = 400;
  }
  res.status(status).json({
    success: false,
    message: err.message || "Internal server error occurred.",
    error: process.env.NODE_ENV === "development" ? err.stack : undefined
  });
});

// Connect Database & Start Server
const startServer = async () => {
  let attemptedMongoUri = mongoUri() || "";
  try {
    const primaryUri = mongoUri();
    if (!primaryUri) {
      throw new Error("MONGO_URI is not defined in backend/.env.");
    }
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error("JWT_SECRET must be set to a random value of at least 32 characters.");
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
      throw new Error("GOOGLE_CLIENT_ID is not defined in environment variables.");
    }
    if (directMongoUri()) validateDirectUri(directMongoUri());

    attemptedMongoUri = primaryUri;
    console.log(`Connecting to MongoDB (${isSrvUri(attemptedMongoUri) ? "SRV" : "direct hosts"}): ${describeMongoUri(attemptedMongoUri)}`);
    try {
      await mongoose.connect(attemptedMongoUri, { serverSelectionTimeoutMS: 10000 });
    } catch (primaryError) {
      const fallbackUri = directMongoUri();
      if (!isSrvUri(attemptedMongoUri) || !fallbackUri) throw primaryError;
      console.warn(`SRV connection failed (${primaryError.code || primaryError.name}). Trying configured direct-host fallback: ${describeMongoUri(fallbackUri)}`);
      attemptedMongoUri = fallbackUri;
      await mongoose.connect(attemptedMongoUri, { serverSelectionTimeoutMS: 10000 });
    }
    const databaseName = mongoose.connection.name;
    console.log(`✅ Connected to MongoDB (${isSrvUri(attemptedMongoUri) ? "SRV" : "direct hosts"}; database: ${databaseName})`);
    console.log(`Google ID-token verification configured; allowed frontend origin: ${process.env.CLIENT_URL}`);

    // Start background reminder scheduler
    reminderScheduler.start();

    app.listen(PORT, () => {
      console.log(`🚀 Memora Backend server running on port ${PORT}`);
      console.log(`Healthcheck: http://localhost:${PORT}/api/health`);
    });
  } catch (error) {
    console.error(`❌ Failed to connect to MongoDB (${describeMongoUri(attemptedMongoUri)}): ${error.message}`);
    console.error(`Action: ${mongoHelp(error, attemptedMongoUri)}`);
    process.exit(1);
  }
};

startServer();
