import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { access, readFile, stat } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { prisma } from "@/lib/db";
import starterPack from "@/data/starter-pack.json";
import { walkFiles, directorySize } from "./files";
import {
  classifyAssets,
  duplicateGroups,
  extractAssetPaths,
  type AssetFile,
  type AssetReference,
  type StorageAudit,
} from "./model";

type PageArgs = {
  take: number;
  orderBy: { id: "asc" };
  cursor?: { id: string };
  skip?: number;
};
async function eachPage<T extends { id: string }>(
  query: (args: PageArgs) => Promise<T[]>,
  consume: (row: T) => void,
) {
  let cursor: string | undefined;
  while (true) {
    const rows = await query({
      take: 500,
      orderBy: { id: "asc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    for (const row of rows) consume(row);
    if (rows.length < 500) return;
    cursor = rows[rows.length - 1].id;
  }
}

export async function runStorageAudit(): Promise<StorageAudit> {
  const started = Date.now();
  const root = process.cwd();
  const warnings: string[] = [];
  const references = new Map<string, AssetReference[]>();
  const protectedPaths = new Map<string, string[]>();
  const addReferences = (
    value: unknown,
    tenantId: string | null,
    source: string,
  ) => {
    for (const asset of extractAssetPaths(value))
      references.set(asset, [
        ...(references.get(asset) ?? []),
        { tenantId, source },
      ]);
  };
  const protect = (value: unknown, source: string) => {
    for (const asset of extractAssetPaths(value))
      protectedPaths.set(asset, [
        ...new Set([...(protectedPaths.get(asset) ?? []), source]),
      ]);
  };

  // Include ALL states: draft, archived and soft-deleted records still own their media.
  // Abort the audit if any DB query fails; a failed reference scan must never look like unused media.
  const tenants = await prisma.tenant.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      siteStatus: true,
    },
    orderBy: { name: "asc" },
  });
  await eachPage(
    (args) =>
      prisma.productImage.findMany({
        ...args,
        select: {
          id: true,
          url: true,
          product: { select: { tenantId: true } },
        },
      }),
    (row) => addReferences(row.url, row.product.tenantId, "Foto produk"),
  );
  await eachPage(
    (args) =>
      prisma.product.findMany({
        ...args,
        select: { id: true, tenantId: true, description: true, summary: true },
      }),
    (row) =>
      addReferences(
        [row.description, row.summary],
        row.tenantId,
        "Konten produk",
      ),
  );
  await eachPage(
    (args) =>
      prisma.banner.findMany({
        ...args,
        select: {
          id: true,
          tenantId: true,
          imageUrl: true,
          ctaUrl: true,
          subtitle: true,
        },
      }),
    (row) => addReferences(row, row.tenantId, "Banner"),
  );
  await eachPage(
    (args) =>
      prisma.service.findMany({
        ...args,
        select: {
          id: true,
          tenantId: true,
          imageUrl: true,
          description: true,
          summary: true,
        },
      }),
    (row) => addReferences(row, row.tenantId, "Layanan"),
  );
  await eachPage(
    (args) =>
      prisma.serviceCase.findMany({
        ...args,
        select: { id: true, tenantId: true, images: true, summary: true },
      }),
    (row) => addReferences(row, row.tenantId, "Portofolio"),
  );
  await eachPage(
    (args) =>
      prisma.testimonial.findMany({
        ...args,
        select: {
          id: true,
          tenantId: true,
          photoUrl: true,
          sourceUrl: true,
          quote: true,
        },
      }),
    (row) => addReferences(row, row.tenantId, "Testimoni"),
  );
  await eachPage(
    (args) =>
      prisma.brand.findMany({
        ...args,
        select: { id: true, tenantId: true, logoUrl: true },
      }),
    (row) => addReferences(row.logoUrl, row.tenantId, "Merek"),
  );
  await eachPage(
    (args) =>
      prisma.tenantSetting.findMany({
        ...args,
        select: {
          id: true,
          tenantId: true,
          logoUrl: true,
          faviconUrl: true,
          ogImageUrl: true,
          homepageConfig: true,
          announcementText: true,
          whatsappDefaultTemplate: true,
        },
      }),
    (row) => addReferences(row, row.tenantId, "Pengaturan toko"),
  );
  await eachPage(
    (args) =>
      prisma.storeSetting.findMany({
        ...args,
        select: {
          id: true,
          announcementText: true,
          whatsappDefaultTemplate: true,
        },
      }),
    (row) => addReferences(row, null, "Pengaturan legacy"),
  );

  protect(starterPack, "Starter Pack bersama");
  for (const folder of ["src", "scripts"]) {
    // Audit deployed files at runtime. Do not bundle the application tree into this route.
    const sourceFolder = path.join(/* turbopackIgnore: true */ root, folder);
    try {
      await access(sourceFolder);
    } catch {
      warnings.push(`Referensi kode tidak dapat diperiksa: ${folder}`);
      continue;
    }
    await walkFiles(
      sourceFolder,
      async (absolute, _relative, file) => {
        if (!/\.(tsx?|json|css)$/.test(absolute)) return;
        if (file.size > 5 * 1024 * 1024) {
          warnings.push(
            `Sumber terlalu besar untuk diperiksa: ${path.basename(absolute)}`,
          );
          return;
        }
        protect(await readFile(absolute, "utf8"), "Referensi kode");
      },
      warnings,
    );
  }
  await walkFiles(
    path.join(/* turbopackIgnore: true */ root, ".upload-backups"),
    async (absolute, _relative, file) => {
      if (!absolute.endsWith(".json")) return;
      if (file.size > 10 * 1024 * 1024) {
        warnings.push("Manifest rollback terlalu besar untuk diperiksa.");
        return;
      }
      protect(
        JSON.parse(await readFile(absolute, "utf8")),
        "Manifest rollback",
      );
    },
    warnings,
  );

  const files: AssetFile[] = [];
  await walkFiles(
    path.join(/* turbopackIgnore: true */ root, "public/uploads"),
    async (_absolute, relative, file) => {
      files.push({
        path: `/uploads/${relative}`,
        bytes: file.size,
        modifiedAt: file.mtime.toISOString(),
      });
    },
    warnings,
  );
  // Only read content for equal-size files. Hash identity is stronger than identical names or URLs.
  const sizes = new Map<number, number>();
  for (const file of files)
    sizes.set(file.bytes, (sizes.get(file.bytes) ?? 0) + 1);
  for (const file of files) {
    if ((sizes.get(file.bytes) ?? 0) < 2) continue;
    try {
      const absolute = path.join(
        /* turbopackIgnore: true */ root,
        "public",
        file.path,
      );
      const hash = createHash("sha256");
      for await (const chunk of createReadStream(absolute)) hash.update(chunk);
      const current = await stat(absolute);
      if (
        current.size !== file.bytes ||
        current.mtime.toISOString() !== file.modifiedAt
      ) {
        warnings.push(`File berubah selama audit: ${file.path}`);
        continue;
      }
      file.hash = hash.digest("hex");
    } catch {
      warnings.push(`File gagal dibandingkan: ${file.path}`);
    }
  }

  const complete = warnings.length === 0;
  if (!complete)
    for (const file of files) {
      if (!references.has(file.path) && !protectedPaths.has(file.path))
        protectedPaths.set(file.path, ["Audit belum lengkap"]);
    }
  const assets = classifyAssets(files, references, protectedPaths, started).map(
    ({ hash: _hash, ...file }) => file,
  );
  const uploaded = new Set(files.map((file) => file.path));
  const missing: StorageAudit["missing"] = [];
  for (const [asset, refs] of references) {
    let exists = uploaded.has(asset);
    if (!exists && asset.startsWith("/images/")) {
      try {
        exists = (
          await stat(
            path.join(/* turbopackIgnore: true */ root, "public", asset),
          )
        ).isFile();
      } catch {
        /* Report the missing reference. */
      }
    }
    if (!exists)
      missing.push({
        path: asset,
        sources: [...new Set(refs.map((ref) => ref.source))],
        tenants: [
          ...new Set(
            refs.flatMap((ref) => (ref.tenantId ? [ref.tenantId] : [])),
          ),
        ],
      });
  }
  const folders: StorageAudit["folders"] = [];
  for (const [name, folder] of [
    ["Upload merchant", "public/uploads"],
    ["Aset bawaan bersama", "public/images"],
    ["Build & cache Next.js", ".next"],
    ["Dependencies", "node_modules"],
    ["Backup gambar", ".upload-backups"],
    ["Dokumentasi", "docs"],
  ]) {
    const size = await directorySize(
      path.join(/* turbopackIgnore: true */ root, folder),
    );
    folders.push({ name, bytes: size.bytes, files: size.files });
  }
  let packBytes = 0;
  const pm2Logs = await directorySize(
    path.join(process.env.PM2_HOME || path.join(os.homedir(), ".pm2"), "logs"),
  );
  if (pm2Logs.files > 0)
    folders.push({
      name: "Log PM2",
      bytes: pm2Logs.bytes,
      files: pm2Logs.files,
    });
  let packFiles = 0;
  for (const asset of extractAssetPaths(starterPack)) {
    try {
      const file = await stat(
        path.join(/* turbopackIgnore: true */ root, "public", asset),
      );
      if (file.isFile()) {
        packBytes += file.size;
        packFiles++;
      }
    } catch {
      warnings.push(`Aset Starter Pack hilang: ${asset}`);
    }
  }
  const duplicates = duplicateGroups(files);
  const sumStatus = (status: string) =>
    assets
      .filter((file) => file.status === status)
      .reduce((total, file) => total + file.bytes, 0);
  return {
    at: new Date(started).toISOString(),
    durationMs: Date.now() - started,
    complete: complete && warnings.length === 0,
    warnings,
    totals: {
      files: assets.length,
      bytes: assets.reduce((sum, file) => sum + file.bytes, 0),
      referencedBytes: sumStatus("referenced"),
      protectedBytes: sumStatus("protected"),
      recentBytes: sumStatus("recent"),
      candidateBytes: sumStatus("candidate"),
      sharedUploadBytes: assets
        .filter((file) => file.tenants.length > 1)
        .reduce((sum, file) => sum + file.bytes, 0),
      missingFiles: missing.length,
      duplicateBytes: duplicates.reduce((sum, group) => sum + group.bytes, 0),
    },
    folders,
    assets,
    missing,
    duplicates,
    starterPack: { files: packFiles, bytes: packBytes },
    tenants: tenants
      .map((tenant) => {
        const owned = assets.filter((file) => file.tenants.includes(tenant.id));
        const shared = owned
          .filter((file) => file.tenants.length > 1)
          .reduce((sum, file) => sum + file.bytes, 0);
        const bytes = owned.reduce((sum, file) => sum + file.bytes, 0);
        return {
          ...tenant,
          files: owned.length,
          bytes,
          sharedBytes: shared,
          exclusiveBytes: bytes - shared,
          missingFiles: missing.filter((file) =>
            file.tenants.includes(tenant.id),
          ).length,
        };
      })
      .sort((a, b) => b.bytes - a.bytes),
  };
}

// Single flight in the server process. Polling monitoring never triggers an expensive disk scan.
interface AuditState {
  inFlight?: Promise<StorageAudit>;
  report: StorageAudit | null;
}
declare global {
  var __rigspaceStorageAudit: AuditState | undefined;
}
function auditState() {
  return (global.__rigspaceStorageAudit ??= { report: null });
}
export function cachedStorageAudit() {
  return auditState().report;
}
export function startStorageAudit() {
  const state = auditState();
  if (!state.inFlight)
    state.inFlight = runStorageAudit()
      .then((report) => {
        state.report = report;
        return report;
      })
      .finally(() => {
        state.inFlight = undefined;
      });
  return state.inFlight;
}
