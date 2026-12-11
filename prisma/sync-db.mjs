import { execSync } from "node:child_process";

const dbUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  "";

if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
  console.log("[sync-db] PostgreSQL URL detected — pushing Prisma schema...");
  execSync("npx prisma db push --skip-generate", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: dbUrl },
  });
} else {
  console.log("[sync-db] No PostgreSQL URL set — skipping prisma db push during build.");
}
