import { BeatSaverApi } from './beatsaver.js';
import { HttpClient, type FetchLike } from './http.js';
import { RestApi } from './rest.js';

export interface CompCubeClientOptions {
	/** api origin, for example https://api.compcube.net */
	baseUrl: string;
	/** beatkhana access token, sent as a bearer header on authenticated routes */
	token?: string | null;
	/** custom fetch, for example sveltekit's event.fetch */
	fetch?: FetchLike;
	headers?: Record<string, string>;
	timeoutMs?: number;
	/** beatsaver api origin, used for map metadata */
	beatSaverUrl?: string;
}

export class CompCubeClient {
	readonly rest: RestApi;
	readonly beatsaver: BeatSaverApi;

	private readonly options: CompCubeClientOptions;

	constructor(options: CompCubeClientOptions) {
		this.options = options;
		this.rest = new RestApi(new HttpClient(options));

		// never send the compcube token to beatsaver
		this.beatsaver = new BeatSaverApi(
			new HttpClient({
				baseUrl: options.beatSaverUrl ?? 'https://api.beatsaver.com',
				fetch: options.fetch,
				timeoutMs: options.timeoutMs
			})
		);
	}

	get baseUrl(): string {
		return this.options.baseUrl.replace(/\/+$/, '');
	}

	get authenticated(): boolean {
		return Boolean(this.options.token);
	}

	/** a copy of this client that sends the given token */
	withToken(token: string | null): CompCubeClient {
		return new CompCubeClient({ ...this.options, token });
	}

	/** a copy of this client using another fetch implementation */
	withFetch(fetch: FetchLike): CompCubeClient {
		return new CompCubeClient({ ...this.options, fetch });
	}
}
