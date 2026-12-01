import path from 'path';
import chalk from 'chalk';
import Postgrator from 'postgrator';
import { createPool } from '@Core/Database/Connection';

const MIGRATIONS_PATH = path.resolve(__dirname, 'Migrations/*');

export class Migrator {
    static async run(): Promise<void> {
        const pool = createPool();
        try {
            const postgrator = new Postgrator({
                migrationPattern: MIGRATIONS_PATH,
                driver: 'pg',
                execQuery: (query) => pool.query(query),
            });

            const applied = await postgrator.migrate();
            for (const migration of applied) {
                console.log(chalk.green(`Applied migration ${migration.filename}`));
            }
            const version = await postgrator.getDatabaseVersion();
            console.log(chalk.cyan(`Database schema at version ${version}`));
        } finally {
            await pool.end();
        }
    }
}