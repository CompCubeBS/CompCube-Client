import { describe, expect, it } from 'vitest';

import { CompCubeClient, CompCubeError, divisionFromMmr, type UserProfile } from '../src/index.js';

function player(rank: number): UserProfile {
	return {
		guid: `guid-${rank}`,
		userName: `player ${rank}`,
		platformId: String(76561198000000000 + rank),
		avatarUrl: '',
		banned: false,
		flairs: [],
		competitiveStats: { season: 0, elo: 2000 - rank, rank, wins: 1, totalGames: 2, winstreak: 0, highestWinstreak: 1 }
	};
}

// fake api with 23 ranked players that honours the server's cap of 10 rows
function fakeFetch(total = 23) {
	const calls: string[] = [];

	const fetch = async (input: string, init?: RequestInit) => {
		calls.push(input);
		const url = new URL(input);

		if (url.pathname === '/api/leaderboard/range/') {
			const start = Number(url.searchParams.get('start'));
			const range = Math.min(10, Number(url.searchParams.get('range')));
			const rows = Array.from({ length: Math.max(0, Math.min(range, total - start)) }, (_, i) => player(start + i + 1));

			return new Response(JSON.stringify(rows), { status: 200 });
		}

		if (url.pathname === '/api/server/status') {
			// the server returns a pre serialised string, sometimes quoted again
			return new Response(JSON.stringify(JSON.stringify({ allowedModVersions: ['0.3.2'], state: 0 })), { status: 200 });
		}

		if (url.pathname === '/api/user/@me') {
			const auth = new Headers(init?.headers).get('authorization');

			return auth === 'Bearer good'
				? new Response(JSON.stringify({ username: 'me' }), { status: 200 })
				: new Response('', { status: 401 });
		}

		return new Response('', { status: 404 });
	};

	return { fetch, calls };
}

describe('rest', () => {
	it('splits big leaderboard pages into chunks of ten', async () => {
		const { fetch, calls } = fakeFetch();
		const client = new CompCubeClient({ baseUrl: 'https://api.test/', fetch });

		const page = await client.rest.getLeaderboard(1, 25);

		expect(calls).toHaveLength(3);
		expect(page.players.map((p) => p.competitiveStats.rank)).toEqual(Array.from({ length: 23 }, (_, i) => i + 1));
		expect(page.hasMore).toBe(false);
	});

	it('uses one based pages', async () => {
		const { fetch } = fakeFetch();
		const client = new CompCubeClient({ baseUrl: 'https://api.test', fetch });

		const page = await client.rest.getLeaderboard(2, 10);

		expect(page.players[0]?.competitiveStats.rank).toBe(11);
		expect(page.hasMore).toBe(true);
	});

	it('unwraps double encoded json', async () => {
		const { fetch } = fakeFetch();
		const client = new CompCubeClient({ baseUrl: 'https://api.test', fetch });

		expect(await client.rest.getServerStatus()).toEqual({ allowedModVersions: ['0.3.2'], state: 0 });
	});

	it('returns null for unknown users', async () => {
		const { fetch } = fakeFetch();
		const client = new CompCubeClient({ baseUrl: 'https://api.test', fetch });

		expect(await client.rest.getUser('123')).toBeNull();
	});

	it('sends the bearer token and refuses without one', async () => {
		const { fetch } = fakeFetch();
		const client = new CompCubeClient({ baseUrl: 'https://api.test', fetch });

		await expect(client.rest.getSelf()).rejects.toBeInstanceOf(CompCubeError);
		expect(await client.withToken('good').rest.getSelf()).toEqual({ username: 'me' });
	});
});

describe('divisions', () => {
	it('matches the server ranges', () => {
		expect(divisionFromMmr(1000)).toMatchObject({ division: 'Bronze', subDivision: 1 });
		expect(divisionFromMmr(1750)).toMatchObject({ division: 'Bronze', subDivision: 4 });
		expect(divisionFromMmr(12000)).toMatchObject({ division: 'Superluminal', glow: true });
	});
});

describe('beatsaver', () => {
	it('looks up hashes in batches of 50 and keys them by hash', async () => {
		const calls: string[] = [];

		const fetch = async (input: string) => {
			calls.push(input);
			const hashes = new URL(input).pathname.replace('/maps/hash/', '').split(',');
			const map = (hash: string) => ({ id: hash.slice(0, 4), versions: [{ hash }] });

			return new Response(JSON.stringify(hashes.length > 1 ? Object.fromEntries(hashes.map((hash) => [hash, map(hash)])) : map(hashes[0]!)));
		};

		const client = new CompCubeClient({ baseUrl: 'https://api.test', fetch });
		const hashes = Array.from({ length: 51 }, (_, i) => i.toString(16).padStart(40, '0'));

		const maps = await client.beatsaver.getMapsByHashes([...hashes, hashes[0]!.toUpperCase()]);

		expect(calls).toHaveLength(2);
		expect(calls.every((call) => call.startsWith('https://api.beatsaver.com/maps/hash/'))).toBe(true);
		expect(maps.size).toBe(51);
	});
});
