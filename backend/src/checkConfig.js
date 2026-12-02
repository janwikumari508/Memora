const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const fs = require("fs");

const envPath = path.join(__dirname, "..", ".env");
const envText = fs.readFileSync(envPath, "utf8");
const issues = [];

const parseMongo = (value) => {
  const match = value.match(/^(mongodb(?:\+srv)?:\/\/)([^/?#]+)(\/[^?#]*)(?:\?([^#]*))?$/);
  if (!match) return null;
  const [, scheme, authority, pathname, query = ""] = match;
  const at = authority.lastIndexOf("@");
  const hosts = (at >= 0 ? authority.slice(at + 1) : authority).split(",");
  return { scheme, hosts, pathname, params: new URLSearchParams(query) };
};

for (const file of [".env", ".env.example"]) {
  const text = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const seen = new Set();
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator < 1) {
      issues.push(`Malformed ${file} line ${index + 1}`);
      continue;
    }
    const key = line.slice(0, separator).trim();
    if (!/^[A-Z][A-Z0-9_]*$/.test(key)) issues.push(`Malformed key in ${file} line ${index + 1}`);
    if (seen.has(key)) issues.push(`Duplicate key ${key} in ${file}`);
    seen.add(key);
  }
}

for (const key of ["MONGO_URI", "JWT_SECRET", "GOOGLE_CLIENT_ID", "CLIENT_URL"]) {
  if (!process.env[key]) issues.push(`Missing required environment variable: ${key}`);
}

const mongoUri = process.env.MONGO_URI || "";
const parsedMongo = parseMongo(mongoUri);
if (!parsedMongo) issues.push("MONGO_URI is malformed");
else if (!parsedMongo.pathname || parsedMongo.pathname === "/") issues.push("MONGO_URI is missing the database name");
const rawPassword = mongoUri.match(/^mongodb(?:\+srv)?:\/\/[^:]+:(.+)@[^/]+\//)?.[1];
if (rawPassword && /[@:/\s]/.test(rawPassword)) issues.push("MongoDB password contains unencoded URI-reserved characters; percent-encode them in the URI");

const directUri = process.env.MONGO_URI_DIRECT || "";
if (directUri) {
  const direct = parseMongo(directUri);
  if (!direct || direct.scheme !== "mongodb://") issues.push("MONGO_URI_DIRECT must be a valid mongodb:// URI");
  else {
    if (direct.hosts.some((host) => !/^[^:]+:27017$/.test(host))) issues.push("MONGO_URI_DIRECT must give every Atlas host an explicit :27017 port");
    if (direct.params.get("tls") !== "true" && direct.params.get("ssl") !== "true") issues.push("MONGO_URI_DIRECT must include tls=true (or ssl=true)");
    if (!direct.params.get("replicaSet")) issues.push("MONGO_URI_DIRECT must include replicaSet");
    if (direct.params.get("authSource") !== "admin") issues.push("MONGO_URI_DIRECT must include authSource=admin");
  }
}

const loginHtml = fs.readFileSync(path.join(__dirname, "../../login.html"), "utf8");
const frontendId = loginHtml.match(/const\s+GOOGLE_CLIENT_ID\s*=\s*["']([^"']+)["']/)?.[1];
if (process.env.GOOGLE_CLIENT_ID !== frontendId) issues.push("GOOGLE_CLIENT_ID does not match the browser client ID in login.html");
const clientOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
if (!clientOrigins.length || clientOrigins.some((o) => !/^https?:\/\/[^/]+$/.test(o))) {
  issues.push("CLIENT_URL must contain one or more comma-separated http(s) origins without trailing paths");
}

if (issues.length) {
  console.error("Configuration check failed:");
  for (const issue of issues) console.error(`- ${issue}`);
  process.exit(1);
}

console.log("Configuration check passed. MongoDB URI parses with a database name; Google client ID matches login.html.");
console.log(`MongoDB mode: ${mongoUri.startsWith("mongodb+srv://") ? "SRV" : "direct"}`);
console.log(`Direct-host fallback: ${process.env.MONGO_URI_DIRECT ? "configured" : "not configured"}`);
console.log(`Google client ID: configured; client secret: not required for this ID-token flow`);
