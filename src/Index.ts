import { Environment } from '@Bootstrap/Environment';
import { BUILD_VERSION, BUILD_DATE } from './BuildInfo';

async function main(): Promise<void> {
    await Environment.initialize();

    const { Migrator } = await import('@Core/Database/Migrator');
    const { Logger } = await import('@Core/Logging/Logger');
    const { TaskRunner } = await import('@Task/TaskRunner');

    Logger.hookConsole();
    console.log(`[ mirror-core v${BUILD_VERSION} | ${BUILD_DATE} ]`);
    await Migrator.run();
    TaskRunner.run();
    console.log("main() execution done.");
}

main().catch((err) => {
    console.error('Fatal error:', err instanceof Error ? err.message : err);
    process.exit(1);
});
