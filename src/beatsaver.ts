import { CompCubeError } from './errors.js';
import { HttpClient } from './http.js';
import type { DifficultyName } from './types.js';

// the parts of the beatsaver api the compcube server and site rely on

export interface BeatSaverDifficulty {
	characteristic: string;
	difficulty: DifficultyName;
	seconds: number;
	maxScore: number;
	notes: number;
	nps: number;
	njs: number;
	bombs: number;
	obstacles: number;
}

export interface BeatSaverVersion {
	hash: string;
	key: string;
	state: string;
	coverURL: string;
	previewURL: string;
	downloadURL: string;
	diffs: BeatSaverDifficulty[];
}

export interface BeatSaverMap {
	id: string;
	name: string;
	description: string;
	uploader: { id: number; name: string; avatar?: string };
	metadata: {
		bpm: number;
		duration: number;
		songName: string;
		songSubName: string;
		songAuthorName: string;
		levelAuthorName: string;
	};
	stats: { upvotes: number; downvotes: number; score: number };
	uploaded: string;
	tags?: string[];
	versions: BeatSaverVersion[];
}

/** beatsaver allows up to 50 hashes in one lookup */
export const BEATSAVER_HASH_BATCH = 50;

export class BeatSaverApi {
	constructor(private readonly http: HttpClient) {}

	/** null when the key does not exist */
	async getMapByKey(key: string): Promise<BeatSaverMap | null> {
		return orNull(this.http.json<BeatSaverMap>(`/maps/id/${encodeURIComponent(key.trim().toLowerCase())}`));
	}

	/** null when the hash is unknown */
	async getMapByHash(hash: string): Promise<BeatSaverMap | null> {
		return orNull(this.http.json<BeatSaverMap>(`/maps/hash/${encodeURIComponent(hash.trim().toLowerCase())}`));
	}

	/** looks up many hashes at once, keyed by lowercase hash. unknown hashes are left out */
	async getMapsByHashes(hashes: string[]): Promise<Map<string, BeatSaverMap>> {
		const unique = [...new Set(hashes.map((hash) => hash.trim().toLowerCase()).filter(Boolean))];
		const result = new Map<string, BeatSaverMap>();

		const batches: string[][] = [];

		for (let i = 0; i < unique.length; i += BEATSAVER_HASH_BATCH) {
			batches.push(unique.slice(i, i + BEATSAVER_HASH_BATCH));
		}

		await Promise.all(
			batches.map(async (batch) => {
				// a single hash returns the map itself, several return an object keyed by hash
				if (batch.length === 1) {
					const map = await this.getMapByHash(batch[0]!);

					if (map) {
						result.set(batch[0]!, map);
					}

					return;
				}

				const maps = await this.http.json<Record<string, BeatSaverMap | null>>(`/maps/hash/${batch.join(',')}`);

				for (const [hash, map] of Object.entries(maps ?? {})) {
					if (map) {
						result.set(hash.toLowerCase(), map);
					}
				}
			})
		);

		return result;
	}
}

/** the version of a map that matches a hash, or the newest one */
export function beatSaverVersion(map: BeatSaverMap, hash?: string): BeatSaverVersion | undefined {
	const wanted = hash?.toLowerCase();

	return (wanted && map.versions.find((version) => version.hash.toLowerCase() === wanted)) || map.versions[0];
}

/** standard characteristic difficulties, the only ones compcube plays */
export function standardDifficulties(version: BeatSaverVersion | undefined): BeatSaverDifficulty[] {
	return version?.diffs.filter((diff) => diff.characteristic === 'Standard') ?? [];
}

async function orNull<T>(promise: Promise<T>): Promise<T | null> {
	try {
		return await promise;
	} catch (error) {
		if (error instanceof CompCubeError && error.isNotFound) {
			return null;
		}

		throw error;
	}
}
