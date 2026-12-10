import chalk from 'chalk';
import crypto from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import unzipper from 'unzipper';
import { pipeline } from 'stream/promises';
import { ZipArchive } from 'archiver';
import { Environment } from '@Bootstrap/Environment';
import { ArchiveService } from '@Service/ArchiveService';
import { BeatmapRepository } from '@Domain/Beatmap/Repository/BeatmapRepository';
import { Beatmap } from '@Domain/Beatmap/Model/BeatmapModel';

const OSU_FOLDER = path.join(Environment.env.ARCHIVE_DIR, 'graveyard-osu-std');
const ZIP_FILE = path.join(Environment.env.ARCHIVE_DIR, 'graveyard-osu-std.zip');

type GraveyardBeatmap = Pick<Beatmap, 'id' | 'beatmapset_id' | 'checksum'>;

function osuFileName(beatmap: GraveyardBeatmap): string {
    return `${beatmap.beatmapset_id}/${beatmap.id}.osu`;
}

function findByChecksum(beatmaps: GraveyardBeatmap[], buffer: Buffer): GraveyardBeatmap | undefined {
    const checksum = crypto.createHash('md5').update(buffer).digest('hex');
    for (const beatmap of beatmaps) {
        if (beatmap.checksum === checksum) {
            return beatmap;
        }
    }
    return undefined;
}

// old .osu files have no beatmap id written inside
function findByBeatmapId(beatmaps: GraveyardBeatmap[], buffer: Buffer): GraveyardBeatmap | undefined {
    const beatmapIdMatch = buffer.toString('utf-8').match(/^BeatmapID:\s*(\d+)/m);
    if (!beatmapIdMatch) {
        return undefined;
    }
    for (const beatmap of beatmaps) {
        if (String(beatmap.id) === beatmapIdMatch[1]) {
            return beatmap;
        }
    }
    return undefined;
}

export class GraveyardOsuArchiver {
    static async buildArchive(): Promise<void> {
        const existing = await GraveyardOsuArchiver.listArchivedFiles();
        console.log(chalk.cyan(`GraveyardOsuArchiver: ${existing.size} .osu files already archived`));

        const beatmaps = await BeatmapRepository.getGraveyardStd();
        const missingBySet = new Map<string, GraveyardBeatmap[]>();
        for (const beatmap of beatmaps) {
            if (existing.has(osuFileName(beatmap))) {
                continue;
            }
            const setId = String(beatmap.beatmapset_id);
            let setBeatmaps = missingBySet.get(setId);
            if (!setBeatmaps) {
                setBeatmaps = [];
                missingBySet.set(setId, setBeatmaps);
            }
            setBeatmaps.push(beatmap);
        }

        console.log(chalk.cyan(`GraveyardOsuArchiver: ${missingBySet.size} beatmapsets to check`));

        let checked = 0;
        let added = 0;
        for (const [setId, setBeatmaps] of missingBySet) {
            try {
                added += await GraveyardOsuArchiver.extractSet(setId, setBeatmaps);
            } catch (err) {
                console.error(chalk.red(`GraveyardOsuArchiver: ${setId} failed:`), err);
            }

            checked++;
            if (checked % 1000 === 0) {
                console.log(chalk.cyan(`GraveyardOsuArchiver: checked ${checked}/${missingBySet.size} beatmapsets`));
            }
        }

        console.log(chalk.cyan(`GraveyardOsuArchiver: added ${added} .osu files, zipping`));
        await GraveyardOsuArchiver.zipFolder();
        console.log(chalk.green('GraveyardOsuArchiver: finished'));
    }

    private static async listArchivedFiles(): Promise<Set<string>> {
        const names = new Set<string>();

        await fsp.mkdir(OSU_FOLDER, { recursive: true });
        const setFolders = await fsp.readdir(OSU_FOLDER);
        for (const setFolder of setFolders) {
            const files = await fsp.readdir(path.join(OSU_FOLDER, setFolder));
            for (const file of files) {
                names.add(`${setFolder}/${file}`);
            }
        }

        return names;
    }

    private static async extractSet(setId: string, beatmaps: GraveyardBeatmap[]): Promise<number> {
        const oszPath = await ArchiveService.findOsz(Number(setId));
        if (oszPath === null) {
            return 0;
        }

        const osz = await unzipper.Open.file(oszPath);
        const buffers: Buffer[] = [];
        for (const file of osz.files) {
            if (!file.path.toLowerCase().endsWith('.osu')) {
                continue;
            }
            buffers.push(await file.buffer());
        }

        const found = new Map<GraveyardBeatmap, Buffer>();
        for (const buffer of buffers) {
            const beatmap = findByChecksum(beatmaps, buffer);
            if (beatmap) {
                found.set(beatmap, buffer);
            }
        }

        // some .osz have multiple copies of maps, only use those when no hash matched
        for (const buffer of buffers) {
            const beatmap = findByBeatmapId(beatmaps, buffer);
            if (beatmap && !found.has(beatmap)) {
                found.set(beatmap, buffer);
            }
        }

        for (const [beatmap, buffer] of found) {
            const filePath = path.join(OSU_FOLDER, osuFileName(beatmap));
            await fsp.mkdir(path.dirname(filePath), { recursive: true });
            await fsp.writeFile(filePath, buffer);
        }
        return found.size;
    }

    private static async zipFolder(): Promise<void> {
        const tempPath = `${ZIP_FILE}.tmp`;

        const archive = new ZipArchive({ zlib: { level: 9 } });
        archive.directory(OSU_FOLDER, false);
        await Promise.all([
            pipeline(archive, fs.createWriteStream(tempPath)),
            archive.finalize(),
        ]);

        await fsp.rename(tempPath, ZIP_FILE);
    }
}