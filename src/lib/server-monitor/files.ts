import { lstat, readdir } from "node:fs/promises";
import type { Stats } from "node:fs";
import path from "node:path";

/** Traverse only regular files. Root symlinks (persistent uploads) work; nested symlinks are excluded. */
export async function walkFiles(
  root: string,
  onFile: (absolute: string, relative: string, stat: Stats) => Promise<void>,
  warnings: string[],
) {
  async function walk(directory: string, prefix: string) {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT" || prefix)
        warnings.push(
          `Folder tidak dapat dibaca: ${prefix || path.basename(root)}`,
        );
      return;
    }
    for (const entry of entries) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const absolute = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) {
        warnings.push(`Symlink dilewati: ${relative}`);
        continue;
      }
      if (entry.isDirectory()) await walk(absolute, relative);
      else if (entry.isFile()) {
        try {
          await onFile(absolute, relative, await lstat(absolute));
        } catch {
          warnings.push(`File berubah atau tidak terbaca: ${relative}`);
        }
      }
    }
  }
  await walk(root, "");
}
export async function directorySize(root: string) {
  let bytes = 0;
  let files = 0;
  const warnings: string[] = [];
  await walkFiles(
    root,
    async (_absolute, _relative, stat) => {
      bytes += stat.size;
      files++;
    },
    warnings,
  );
  return { bytes, files, warnings };
}
