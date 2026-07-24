import { describe, expect, test } from "bun:test";
import { runCLI } from "./helpers";

// All cases fail validation before any network request — the suite is
// network-free except live-smoke.test.ts.

describe("jobs.ac.uk CLI error contract", () => {
  test("search without a query fails with JSON on stderr", async () => {
    const result = await runCLI(["search"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr)).toEqual({
      error: "--query is required",
      code: "MISSING_REQUIRED",
    });
  });

  test("detail without an ID fails before making a request", async () => {
    const result = await runCLI(["detail"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr)).toEqual({
      error: "Job ID or URL is required",
      code: "MISSING_REQUIRED",
    });
  });

  test("detail with an unparseable ID fails before making a request", async () => {
    const result = await runCLI(["detail", "not/a/valid/id!"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ID");
  });

  test("an unknown command fails with JSON on stderr", async () => {
    const result = await runCLI(["frobnicate"]);

    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stderr).code).toBe("BAD_CMD");
  });
});

describe("jobs.ac.uk CLI flag validation", () => {
  const badNumeric = [
    ["--limit", "-1"],
    ["--limit", "0"],
    ["--limit", "1.5"],
    ["--page", "0"],
    ["--page", "not-a-number"],
    ["--jobage", "-7"],
  ];

  for (const [flag, value] of badNumeric) {
    test(`${flag}=${value} is rejected with BAD_ARG`, async () => {
      const result = await runCLI(["search", "--query", "test", `${flag}=${value}`]);

      expect(result.exitCode).toBe(1);
      expect(result.stdout).toBe("");
      const error = JSON.parse(result.stderr);
      expect(error.code).toBe("BAD_ARG");
      expect(error.error).toContain(flag.replace(/^--/, ""));
    });
  }

  test("valid numeric flags pass validation (proven offline via the required-flag guard)", async () => {
    const result = await runCLI(["search", "--page=2", "--limit=5", "--jobage=14"]);

    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stderr)).toEqual({
      error: "--query is required",
      code: "MISSING_REQUIRED",
    });
  });
});
