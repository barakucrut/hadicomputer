import "dotenv/config";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../src/lib/db";
import { runStorageAudit } from "../src/lib/server-monitor/storage-audit";
import { formatBytes } from "../src/lib/server-monitor/model";

async function main() {
  const report = await runStorageAudit();
  const output = process.argv[2];
  if (output)
    await writeFile(path.resolve(output), JSON.stringify(report, null, 2), {
      mode: 0o600,
    });
  console.log(
    JSON.stringify(
      {
        at: report.at,
        complete: report.complete,
        files: report.totals.files,
        uploads: formatBytes(report.totals.bytes),
        candidates: formatBytes(report.totals.candidateBytes),
        protected: formatBytes(report.totals.protectedBytes),
        duplicates: formatBytes(report.totals.duplicateBytes),
        missingFiles: report.totals.missingFiles,
        starterPack: report.starterPack,
        warnings: report.warnings,
        ...(output ? { report: path.resolve(output) } : {}),
      },
      null,
      2,
    ),
  );
}
main()
  .catch((error) => {
    console.error(
      "Audit storage gagal:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
