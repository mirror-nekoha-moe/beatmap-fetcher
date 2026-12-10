import chalk from 'chalk';

import { StatsRepository } from '@Domain/Stats/Repository/StatsRepository';
import { OsuApiService } from '@Service/OsuApiService';
import { EventPublishService } from '@Service/EventPublishService';
import { BaseTask } from '@Task/BaseTask';

const PAGE_SIZE = 1000;

export class ScoreFetcher {

    private static async processScores(maxPages: number): Promise<void> {
        const api = await OsuApiService.v2.getApiInstance();
        let cursor = await StatsRepository.getScoreCursor();

        if (cursor === null) {
            const result = await api.getScores();
            await StatsRepository.updateScoreCursor(result.cursor_string);
            console.log(chalk.cyan('ScoreFetcher: initialized score cursor'));
            return;
        }

        let scoreCount = 0;
        let page = 0;
        let caughtUp = false;

        while (page < maxPages) {
            const result = await api.getScores({ cursor_string: cursor });
            page++;
            cursor = result.cursor_string;

            if (result.scores.length > 0) {
                await EventPublishService.publishScores(result.scores);
            }
            await StatsRepository.updateScoreCursor(cursor);
            scoreCount += result.scores.length;

            if (result.scores.length < PAGE_SIZE) {
                caughtUp = true;
                break;
            }
        }

        console.log(chalk.gray(`ScoreFetcher: ${scoreCount} new scores`));
        if (!caughtUp) {
            console.log(chalk.yellow(`ScoreFetcher: page limit reached (${maxPages}), catching up next run`));
        }
    }

    static async run(interval: number, errorDelay: number, maxPages: number): Promise<void> {
        await BaseTask.runTask(interval*60*1000, errorDelay*60*1000, this.name, async () => {
            await this.processScores(maxPages);
        });
    }
}