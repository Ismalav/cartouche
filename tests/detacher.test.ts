import { expect, it } from "vitest";
import { req } from "./aide";

it.runIf(process.platform === "darwin")("lance un programme adopté par le système", async () => {
  const { detacher } = req("../electron/lib/mac/detacher.cjs");
  const proc = detacher("/bin/sleep", ["30"], { cwd: "/", env: process.env });
  expect(proc.pid).toBeGreaterThan(1);
  const { execFileSync } = req("child_process");
  expect(execFileSync("ps", ["-o", "ppid=", "-p", String(proc.pid)], { encoding: "utf8" }).trim()).toBe("1");
  const fin = new Promise((r) => proc.once("exit", () => r(true)));
  expect(proc.kill()).toBe(true);
  expect(await fin).toBe(true);
});
