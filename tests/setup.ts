import { beforeEach } from "vitest";
import { resetDbForTests } from "@/db";

process.env.DATABASE_URL = "memory";
process.env.APP_SECRET = Buffer.alloc(32, 7).toString("base64");

// Every test file starts from an empty in-memory database.
beforeEach(() => {
  resetDbForTests();
});
