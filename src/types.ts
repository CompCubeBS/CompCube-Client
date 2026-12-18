// wire types, named after the models in CompCube-Models
// property names follow what the c# server actually serialises

/** an iso 8601 timestamp as sent by the server */
export type IsoDate = string;

export const ServerState = {
	Online: 0,
	Maintenance: 1
} as const;

export type ServerState = (typeof ServerState)[keyof typeof ServerState];

export const Difficulty = {
	Easy: 0,
	Normal: 1,
	Hard: 2,
	Expert: 3,
	ExpertPlus: 4
} as const;

export type Difficulty = (typeof Difficulty)[keyof typeof Difficulty];
export type DifficultyName = keyof typeof Difficulty;

export const MapCategory = {
	Accuracy: 0,
	MidSpeed: 1,
	Tech: 2,
	Speed: 3,
	Extreme: 4,
	Special: 5
} as const;

export type MapCategory = (typeof MapCategory)[keyof typeof MapCategory];
export type MapCategoryName = keyof typeof MapCategory;

export const DIFFICULTY_NAMES = Object.keys(Difficulty) as DifficultyName[];
export const MAP_CATEGORY_NAMES = Object.keys(MapCategory) as MapCategoryName[];

/** the server sends enums as numbers, this turns them back into names */
export function difficultyName(value: Difficulty): DifficultyName {
	return DIFFICULTY_NAMES[value] ?? 'ExpertPlus';
}

export function mapCategoryName(value: MapCategory): MapCategoryName {
	return MAP_CATEGORY_NAMES[value] ?? 'Special';
}

export type Permission = 'role:admin' | 'role:dev' | 'role:pooler' | 'role:moderator' | (string & {});

export interface Flair {
	guid: string;
	badgeName: string;
	badgeColor: string;
	permissions: Permission[];
}

export interface CompetitiveInfo {
	season: number;
	elo: number;
	rank: number;
	countryRank: number;
	wins: number;
	totalGames: number;
	winstreak: number;
	highestWinstreak: number;
}

/** short profile, used by the leaderboard endpoints */
export interface UserProfile {
	guid: string;
	country: string;
	username: string;
	platformId: string;
	avatarUrl: string;
	banned: boolean;
	flairs: Flair[];
	competitiveStats: CompetitiveInfo;
}

/** full profile, used by the user endpoints */
export interface UserProfileFull {
	username: string;
	platformId: string;
	country: string;
	beatKhanaId: string | null;
	avatarUrl: string;
	flair: Flair[];
	permissions: string[];
	banned: boolean;
	competetiveData: CompetitiveInfo[];
	lastPlayed: IsoDate | null;
	lastUpdated: IsoDate;
	joinDate: IsoDate;
}

export interface ServerStatus {
	allowedModVersions: string[];
	state: ServerState;
}

export interface Match {
	guid: string;
	redUserProfile: UserProfileFull;
	blueUserProfile: UserProfileFull;
	unfinished: boolean;
	eloTransfer: number;
	startTime: IsoDate;
	rounds: MatchRound[];
}

export interface MatchRound {
	roundNumber: number;
	isRedPick: boolean;
	beatmap: BeatmapDataFull;
	isReplay: boolean;
	damageMultiplier: number;
	redScore: Score;
	blueScore: Score;
	redHealthPostRound: number;
	blueHealthPostRound: number;
}

export interface Score {
	points: number;
	relativeScore: number;
	proMode: boolean;
	misses: number;
	fullCombo: boolean;
}

export interface BeatmapData {
	guid: string;
	hash: string;
	difficulty: Difficulty;
	category: MapCategory;
	maxScore: number;
	timeSeconds: number;
}

export interface BeatmapDataFull extends BeatmapData {
	songTitle: string | null;
	songArtist: string | null;
	mapper: string | null;
	coverUrl: string | null;
}

export interface PlaylistSong {
	hash: string;
	difficulties: { characteristic: 'Standard'; name: DifficultyName }[];
}

export interface Playlist {
	playlistTitle: string;
	playlistAuthor: string;
	songs: PlaylistSong[];
}

export interface Queue {
	guid: string;
	slug: string;
	name: string;
	poolGuid: string;
	competitive: boolean;
	enabled: boolean;
}

export interface EventData {
	eventName: string;
	displayName: string;
	description: string;
	eventOwner: string;
	eventOwnerId: number;
	availableToJoin: boolean;
}

/** beatkhana oauth tokens, passed through by /oauth/refresh and /oauth/callback */
export interface TokenResponse {
	access_token: string;
	token_type: string;
	expires_in: number;
	refresh_token: string;
	scope: string;
}

/** body of /oauth/callback when login was started with mode=json */
export interface OAuthJsonResult {
	token: TokenResponse;
	account: UserProfile;
}

export type LoginMode = 'redirect' | 'json';

export interface ForceAddMapOptions {
	hash: string;
	difficulty: DifficultyName;
	category: MapCategoryName;
	maxScore: number;
	durationSeconds: number;
	poolIds: number[];
}

export interface FlairUpdate {
	name?: string;
	color?: string;
	permissions?: Permission[];
}
