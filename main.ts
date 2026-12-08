import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// Default output directory expected by the make.fun runner when no override is set.
const DEFAULT_EXPORT_DIR = '/output';
const BUNDLE_FOLDERS = ['game', 'screenshots'] as const;

// Limits matching the bounty gate configuration.
const DOSSIER_LIMITS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: {
    max: 4,
    max_bytes: 262144,
  },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function resolveExportDir(): string {
  const configured = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  return resolve(configured && configured.length > 0 ? configured : DEFAULT_EXPORT_DIR);
}

function isHostMetadataFile(entryPath: string): boolean {
  const name = basename(entryPath);
  return name === '.DS_Store' || name.startsWith('._');
}

function stageFolder(repoDir: string, exportDir: string, folder: string): void {
  const sourcePath = join(repoDir, folder);
  const targetPath = join(exportDir, folder);

  rmSync(targetPath, { recursive: true, force: true });
  cpSync(sourcePath, targetPath, {
    recursive: true,
    filter: (candidate) => !isHostMetadataFile(candidate),
  });
}

function main(): void {
  const repoDir = dirname(fileURLToPath(import.meta.url));
  const exportDir = resolveExportDir();

  mkdirSync(exportDir, { recursive: true });

  for (const folder of BUNDLE_FOLDERS) {
    stageFolder(repoDir, exportDir, folder);
  }

  const dossierBytes = buildDossier(exportDir, DOSSIER_LIMITS);
  writeFileSync(join(exportDir, 'dossier.json'), dossierBytes);
}

try {
  main();
} catch (err) {
  const reason = err instanceof Error ? err.message : String(err);
  console.error(`dossier refused: ${reason}`);
  process.exit(1);
}
