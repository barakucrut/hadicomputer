import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, writeFile, symlink, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  classifyAssets,
  duplicateGroups,
  extractAssetPaths,
  formatBytes,
  parseDiskPartitions,
  percentage,
  usageStatus,
  type AssetFile,
} from "../src/lib/server-monitor/model";
import { walkFiles } from "../src/lib/server-monitor/files";
import { canAccessGodPath, godNavFor } from "../src/lib/platform-access";

test("storage references include nested JSON, HTML, query strings and escaped URLs; traversal is rejected", () => {
  const paths = extractAssetPaths({
    photo: "/uploads/products/a.webp?x=1",
    content: '<img src="https://shop.example/uploads/products/b.webp#cover">',
    encodedHtml: "<img src=&quot;/uploads/products/c.webp&quot;>",
    nested: [
      "\\/uploads\\/logos\\/logo.webp",
      "/images/shared.webp",
      "/uploads/products/%2e%2e/secret.webp",
      "/uploads/bad%ZZ.webp",
    ],
  });
  assert.deepEqual(paths.sort(), [
    "/images/shared.webp",
    "/uploads/logos/logo.webp",
    "/uploads/products/a.webp",
    "/uploads/products/b.webp",
    "/uploads/products/c.webp",
  ]);
});

test("audit protects references across merchants, rollback, and recent uploads", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  const old = "2026-11-01T12:00:00Z";
  const files: AssetFile[] = [
    "shared",
    "rollback",
    "recent",
    "old",
    "legacy",
  ].map((name) => ({
    path: `/uploads/${name}.webp`,
    bytes: 10,
    modifiedAt: name === "recent" ? "2026-12-02T12:00:00Z" : old,
  }));
  const references = new Map([
    [
      "/uploads/shared.webp",
      [
        { tenantId: "A", source: "Foto soft-deleted" },
        { tenantId: "B", source: "Banner draft" },
      ],
    ],
    ["/uploads/legacy.webp", [{ tenantId: null, source: "Legacy" }]],
  ]);
  const report = classifyAssets(
    files,
    references,
    new Map([["/uploads/rollback.webp", ["Manifest rollback"]]]),
    now,
  );
  assert.deepEqual(
    report.map((file) => file.status),
    ["referenced", "protected", "recent", "candidate", "referenced"],
  );
  assert.deepEqual(report[0].tenants, ["A", "B"]);
  assert.equal(report[4].status, "referenced");
});

test("duplicate estimates require identical hash AND size and count one retained copy", () => {
  const files = [
    { path: "a", bytes: 100, hash: "same", modifiedAt: "" },
    { path: "b", bytes: 100, hash: "same", modifiedAt: "" },
    { path: "c", bytes: 100, hash: "same", modifiedAt: "" },
    { path: "d", bytes: 101, hash: "same", modifiedAt: "" },
    { path: "e", bytes: 100, hash: "different", modifiedAt: "" },
    { path: "f", bytes: 100, modifiedAt: "" },
  ];
  assert.deepEqual(duplicateGroups(files), [
    { bytes: 200, paths: ["a", "b", "c"] },
  ]);
});

test("disk partitions retain root overlay and physical mounts while excluding tmpfs", () => {
  const rows = parseDiskPartitions(
    "Filesystem 1024-blocks Used Available Capacity Mounted on\noverlay 1000 200 800 20% /\n/dev/sda1 2000 1500 500 75% /srv/data with spaces\ntmpfs 100 0 100 0% /run\nmalformed",
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].total, 1024000);
  assert.equal(rows[1].mount, "/srv/data with spaces");
  assert.equal(rows[1].percent, 75);
});

test("usage statuses and byte formatting handle bounds", () => {
  assert.equal(usageStatus(74.9), "safe");
  assert.equal(usageStatus(74.96), "warning");
  assert.equal(usageStatus(75), "warning");
  assert.equal(usageStatus(90), "critical");
  assert.equal(percentage(-10, 100), 0);
  assert.equal(percentage(110, 100), 100);
  assert.equal(percentage(1, 0), 0);
  assert.equal(formatBytes(1024), "1 KB");
});

test("filesystem audit skips nested symlinks but supports a persistent upload root symlink", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "rigspace-audit-test-"));
  try {
    await mkdir(path.join(root, "actual"));
    await writeFile(path.join(root, "actual/image.webp"), "image");
    await writeFile(path.join(root, "outside.txt"), "private");
    await symlink(
      path.join(root, "outside.txt"),
      path.join(root, "actual/escape"),
    );
    await symlink(path.join(root, "actual"), path.join(root, "uploads"));
    const found: string[] = [];
    const warnings: string[] = [];
    await walkFiles(
      path.join(root, "uploads"),
      async (_absolute, relative) => {
        found.push(relative);
      },
      warnings,
    );
    assert.deepEqual(found, ["image.webp"]);
    assert.equal(warnings.length, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("server dashboard is restricted to superadmin navigation and routes", () => {
  assert.equal(canAccessGodPath("SUPERADMIN", "/god-mode/server"), true);
  for (const role of ["CMO", "MARKETING"] as const) {
    assert.equal(canAccessGodPath(role, "/god-mode/server"), false);
    assert.ok(
      !godNavFor(role).some((item) => item.href === "/god-mode/server"),
    );
  }
  assert.ok(
    godNavFor("SUPERADMIN").some((item) => item.href === "/god-mode/server"),
  );
});

test("available RAM includes reclaimable memory and respects platform accounting", async () => {
  const { parseAvailableMemory } =
    await import("../src/lib/server-monitor/model");
  assert.equal(
    parseAvailableMemory(
      "linux",
      "MemFree: 5 kB\nMemAvailable: 200 kB\n",
      1024 * 1024,
    ),
    200 * 1024,
  );
  assert.equal(
    parseAvailableMemory(
      "darwin",
      "Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free: 10.\nPages inactive: 20.\nPages speculative: 5.\nPages purgeable: 10.\n",
      1024 * 1024,
    ),
    35 * 16384,
  );
  assert.equal(parseAvailableMemory("darwin", "partial output", 1024), null);
  assert.equal(
    parseAvailableMemory("linux", "MemAvailable: 200 kB", 1024),
    1024,
  );
});
