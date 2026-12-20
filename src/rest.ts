import { CompCubeError } from './errors.js';
import type { HttpClient } from './http.js';
import type {
	BeatmapDataFull,
	CompetitiveInfo,
	EventData,
	Flair,
	FlairUpdate,
	ForceAddMapOptions,
	DifficultyName,
	LoginMode,
	MapCategoryName,
	Permission,
	Playlist,
	Queue,
	ServerStatus,
	TokenResponse,
	UserProfile,
	UserProfileFull, Match
} from './types.js';

/** the server never returns more than this many leaderboard rows per request */
export const LEADERBOARD_CHUNK = 10;

export interface LeaderboardPage {
	page: number;
	pageSize: number;
	players: UserProfile[];
	/** true when the page came back full, so another page probably exists */
	hasMore: boolean;
}

export class RestApi {
	constructor(private readonly http: HttpClient) {}

	// auth

	/** url to send the browser to, the api handles the beatkhana redirect and sets its cookies */
	getLoginUrl(returnTo = '/', mode: LoginMode = 'redirect'): string {
		return this.http.url('/oauth/login', { returnTo, mode });
	}

	/** trades a refresh token for a new token pair */
	refreshToken(refreshToken: string): Promise<TokenResponse> {
		return this.http.json<TokenResponse>('/oauth/refresh', { bearer: refreshToken });
	}

	/** clears the api cookies, only useful from a browser that sends them */
	logout(): Promise<void> {
		return this.http.send('/oauth/logout', { method: 'POST' });
	}

	// users

	getSelf(): Promise<UserProfileFull> {
		return this.http.json<UserProfileFull>('/api/user/@me', { auth: true });
	}

	searchPlayers(query: string, count: number): Promise<UserProfileFull[]> {
		return this.http.json<UserProfileFull[]>('/api/search/players', { query: { query, count } });
	}

	/** returns null when the player does not exist */
	getUser(platformId: string): Promise<UserProfileFull | null> {
		return orNull(this.http.json<UserProfileFull>(`/api/user/id/${encodeURIComponent(platformId)}`));
	}

	getUserAvatarUrl(platformId: string): string {
		return this.http.url(`/api/user/id/${encodeURIComponent(platformId)}/avatar`);
	}

	async getUserAvatar(platformId: string): Promise<Blob> {
		const response = await this.http.raw(`/api/user/id/${encodeURIComponent(platformId)}/avatar`);

		return response.blob();
	}

	setUserBanned(platformId: string, banned = true): Promise<void> {
		return this.http.send(`/api/user/id/${encodeURIComponent(platformId)}/ban`, {
			method: 'PATCH',
			auth: true,
			query: { banned }
		});
	}

	setUserFlairs(platformId: string, flairGuids: string[]): Promise<void> {
		return this.http.send(`/api/user/id/${encodeURIComponent(platformId)}/flairs`, {
			method: 'PATCH',
			auth: true,
			query: { flairGuids: flairGuids.join(',') }
		});
	}

	getContributors(permissionFilter: Permission): Promise<UserProfileFull[]> {
		return this.http.json<UserProfileFull[]>('/api/contributors', { query: { permissionFilter } });
	}

	// leaderboard

	/** raw range call, start is a zero based offset and range is capped at 10 by the server */
	getLeaderboardRange(start: number, range: number, countryFilter?: string[]): Promise<UserProfile[]> {
		return this.http.json<UserProfile[]>('/api/leaderboard/range/', {
			query: {
				start,
				range,
				countryFilter: countryFilter?.length
					? countryFilter.map((country) => country.toUpperCase()).join(',')
					: undefined
			}
		});
	}

	/** page is one based, larger page sizes are fetched in chunks of 10 */
	async getLeaderboard(page = 1, pageSize = 50, countryFilter?: string[]): Promise<LeaderboardPage> {
		const safePage = Math.max(1, Math.floor(page));
		const safeSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
		const start = (safePage - 1) * safeSize;

		const requests: Promise<UserProfile[]>[] = [];

		for (let offset = 0; offset < safeSize; offset += LEADERBOARD_CHUNK) {
			const range = Math.min(LEADERBOARD_CHUNK, safeSize - offset);

			requests.push(this.getLeaderboardRange(start + offset, range, countryFilter));
		}

		const chunks = await Promise.all(requests);
		const players: UserProfile[] = [];

		// stop at the first short chunk so we never stitch in rows past the end
		for (const chunk of chunks) {
			players.push(...chunk);

			if (chunk.length < LEADERBOARD_CHUNK) {
				break;
			}
		}

		return {
			page: safePage,
			pageSize: safeSize,
			players: players.slice(0, safeSize),
			hasMore: players.length >= safeSize
		};
	}

	/** the ten or so players surrounding a user, null when the user is not ranked */
	getLeaderboardAroundUser(platformId: string): Promise<UserProfile[] | null> {
		return orNull(this.http.json<UserProfile[]>(`/api/leaderboard/aroundUser/${encodeURIComponent(platformId)}`));
	}

	// server

	getServerStatus(): Promise<ServerStatus> {
		return this.http.json<ServerStatus>('/api/server/status');
	}

	getRecentMatches(count: number): Promise<Match[]> {
		return this.http.json<Match[]>(`/api/match/recent`, {query: { count: count } });
	}

	getUserRecentMatches(platformId: string, start: number, step: number) : Promise<Match[]> {
		return this.http.json<Match[]>(`/api/user/id/${platformId}/recentMatches`, {query: { start: start, step: step } });
	}

	getUserTopMatches(platformId: string, start: number, step: number) : Promise<Match[]> {
		return this.http.json<Match[]>(`/api/user/id/${platformId}/topMatches`, {query: { start: start, step: step } });
	}

	/** not served by the current c# server, resolves to null until it is */
	getQueues(): Promise<Queue[] | null> {
		return orNull(this.http.json<Queue[]>('/api/queues'));
	}

	/** not served by the current c# server, resolves to null until it is */
	getEvents(): Promise<EventData[] | null> {
		return orNull(this.http.json<EventData[]>('/api/events/events'));
	}

	// maps

	getMapHashes(): Promise<string[]> {
		return this.http.json<string[]>('/api/maps/hashes');
	}

	getPlaylist(): Promise<Playlist> {
		return this.http.json<Playlist>('/api/maps/playlist');
	}

	forceAddMapByKey(key: string, difficulty: DifficultyName, category: MapCategoryName, poolIds: number[]): Promise<void> {
		return this.http.send('/api/maps/forceAddByKey', {
			method: 'POST',
			auth: true,
			query: { key, difficulty, category, poolIds: poolIds.join(',') }
		});
	}

	forceAddMap(options: ForceAddMapOptions): Promise<void> {
		return this.http.send('/api/maps/forceadd', {
			method: 'POST',
			auth: true,
			query: {
				hash: options.hash,
				difficulty: options.difficulty,
				category: options.category,
				maxScore: options.maxScore,
				durationSeconds: options.durationSeconds,
				poolIds: options.poolIds.join(',')
			}
		});
	}

	setPoolActive(id: number, active: boolean): Promise<void> {
		return this.http.send('/api/maps/setPoolActive', {
			method: 'PATCH',
			auth: true,
			query: { id, active }
		});
	}

	// map pooling

	getQualifiedMaps(): Promise<BeatmapDataFull[]> {
		return this.http.json<BeatmapDataFull[]>('/api/queue/qualified', { auth: true });
	}

	assignPool(mapGuid: string, poolNum: number): Promise<void> {
		return this.http.send('/api/maps/assignPool', {
			method: 'POST',
			auth: true,
			query: { guid: mapGuid, poolNum }
		});
	}

	// flairs

	getFlairs(): Promise<Flair[]> {
		return this.http.json<Flair[]>('/api/flairs', { auth: true });
	}

	createFlair(name: string, color: string, permissions: Permission[]): Promise<Flair> {
		return this.http.json<Flair>('/api/flair/create', {
			method: 'POST',
			auth: true,
			query: { name, color, permissions: permissions.join(',') }
		});
	}

	updateFlair(guid: string, update: FlairUpdate): Promise<void> {
		return this.http.send('/api/flair/update', {
			method: 'PATCH',
			auth: true,
			query: {
				guid,
				name: update.name,
				color: update.color,
				permissions: update.permissions?.join(',')
			}
		});
	}

	deleteFlair(guid: string): Promise<void> {
		return this.http.send('/api/flair/delete', {
			method: 'DELETE',
			auth: true,
			query: { guid }
		});
	}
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

/** stats for a given season, or the latest season the player has data for */
export function seasonStats(profile: UserProfileFull, season?: number): CompetitiveInfo | null {
	const data = [...profile.competetiveData].sort((a, b) => b.season - a.season);

	if (season === undefined) {
		return data[0] ?? null;
	}

	return data.find((entry) => entry.season === season) ?? null;
}
