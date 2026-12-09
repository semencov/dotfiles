import type { CliDependencies } from "./dependencies";
import { runApplyCommand } from "../commands/apply";
import { runEditCommand } from "../commands/edit";
import { runSetupCommand } from "../commands/setup";
import { runSyncCommand } from "../commands/sync";
import { runUpdateCommand } from "../commands/update";
import { NodeFileSystem } from "../lib/filesystem";
import { DurableLogger } from "../lib/logger";
import { createDotfilesPaths } from "../lib/paths";
import { detectPlatform } from "../lib/platform";
import { BunProcessRunner } from "../lib/process";
import { ClackPromptAdapter } from "../lib/prompts";

export async function createProductionDependencies(): Promise<CliDependencies> {
  const platform = await detectPlatform();
  const paths = createDotfilesPaths(platform.homeDir);
  const logger = DurableLogger.create({ logsDirectory: paths.logs });

  let dependencies: CliDependencies;
  dependencies = {
    process: new BunProcessRunner(logger),
    fs: new NodeFileSystem(),
    prompts: new ClackPromptAdapter(),
    logger,
    setVerbose: (enabled) => logger.setVerbose(enabled),
    platform,
    paths,
    commands: {
      setup: (options) => runSetupCommand(dependencies, options),
      apply: (options) => runApplyCommand(dependencies, options),
      edit: () => runEditCommand(dependencies),
      sync: (options) => runSyncCommand(dependencies, options),
      update: (options) => runUpdateCommand(dependencies, options),
    },
  };
  return dependencies;
}
