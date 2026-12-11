import { execSync } from "node:child_process";

const dbUrl = process.env.DATABASE_URL || "";

if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
  console.log("[sync-db] PostgreSQL DATABASE_URL detected — pushing Prisma schema...");
  execSync("npx prisma db push --skip-generate", { stdio: "inherit" });
} else {
  console.log("[sync-db] No PostgreSQL DATABASE_URL set — skipping prisma db push during build.");
}
