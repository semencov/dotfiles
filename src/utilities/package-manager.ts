import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

const lockfiles = {
  yarn: ["yarn.lock"],
  pnpm: ["pnpm-lock.yaml"],
  bun: ["bun.lock", "bun.lockb"],
  npm: ["package-lock.json", "npm-shrinkwrap.json"],
} as const;

type Manager = keyof typeof lockfiles;

interface Project {
  manager: Manager;
  directory: string;
  locked: boolean;
}

export async function resolveProject(start: string): Promise<Project | undefined> {
  const manifests: string[] = [];
  let workspace: string | undefined;
  for (let directory = start; ; directory = dirname(directory)) {
    for (const [manager, files] of Object.entries(lockfiles)) {
      if (files.some(file => existsSync(join(directory, file)))) {
        return { manager: manager as Manager, directory, locked: true };
      }
    }
    if (!workspace && ["pnpm-workspace.yaml", "pnpm-workspace.yml"].some(file => existsSync(join(directory, file)))) {
      workspace = directory;
    }
    if (existsSync(join(directory, "package.json"))) manifests.push(directory);
    if (existsSync(join(directory, ".git")) || dirname(directory) === directory) break;
  }

  if (workspace) return { manager: "pnpm", directory: workspace, locked: false };
  for (const directory of manifests) {
    const manifest: { packageManager?: unknown } = await Bun.file(join(directory, "package.json")).json();
    const manager = typeof manifest.packageManager === "string" && manifest.packageManager.split("@")[0];
    if (manager && Object.hasOwn(lockfiles, manager)) return { manager: manager as Manager, directory, locked: false };
  }
  if (manifests.includes(start)) return { manager: "npm", directory: start, locked: false };
}

export async function installChanged(paths: readonly string[], root: string): Promise<number> {
  const installed = new Set<string>();
  const dirs = new Set(paths.map(path => dirname(join(root, path))));
  for (const dir of dirs) {
    if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) continue;
    const project = await resolveProject(dir);
    if (!project || installed.has(project.directory)) continue;
    const { manager, directory, locked } = project;
    installed.add(directory);
    const disabled = process.env[`GIT_FRIENDLY_NO_${manager.toUpperCase()}`];
    if ((disabled && disabled !== "0" && disabled !== "false") || !Bun.which(manager)) continue;
    const args = !locked ? ["install"] : manager === "npm" ? ["ci"] : ["install", "--frozen-lockfile"];
    console.log(`⚔  Running ${manager} ${args.join(" ")} in ${directory}...`);
    const status = await Bun.spawn([manager, ...args], { cwd: directory, stdin: "ignore", stdout: "inherit", stderr: "inherit" }).exited;
    if (status !== 0) return status;
  }
  return 0;
}
