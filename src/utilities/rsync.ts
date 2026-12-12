import { $ } from "bun";
import { homedir } from "node:os";
import { join } from "node:path";
import { childExit, requireTools, UtilityUsageError } from "./runtime";

export type RsyncDirection = "from" | "to";

export async function globalGitignore(): Promise<string> {
  await requireTools(["git"]);
  const result = await $`git config --global --null --path --get core.excludesFile`.quiet().nothrow();
  if (result.exitCode === 0) return result.text().replace(/\0$/, "");
  if (result.exitCode !== 1) childExit("git config", result.exitCode);
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "git", "ignore");
}

export function rsyncOperands(direction: RsyncDirection, remote: string, local: string, ignoreFile?: string): readonly string[] {
  if (remote.length === 0 || remote.startsWith("-")) throw new UtilityUsageError("Invalid rsync remote operand");
  const filters = ignoreFile !== undefined ? ["--exclude-from", ignoreFile] : ["--delete"];
  const common = ["-rvazph", "--force", ...filters, "--progress", "--"];
  return direction === "from" ? [...common, remote, local] : [...common, local, remote];
}
