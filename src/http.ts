import { CompCubeError, CompCubeNetworkError } from './errors.js';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | null | undefined;

export interface HttpOptions {
	baseUrl: string;
	token?: string | null;
	fetch?: FetchLike;
	headers?: Record<string, string>;
	timeoutMs?: number;
}

export interface RequestOptions {
	method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
	query?: Record<string, QueryValue>;
	auth?: boolean;
	bearer?: string;
	signal?: AbortSignal;
}

export class HttpClient {
	readonly baseUrl: string;
	readonly token: string | null;

	private readonly fetcher: FetchLike;
	private readonly headers: Record<string, string>;
	private readonly timeoutMs: number;

	constructor(options: HttpOptions) {
		this.baseUrl = options.baseUrl.replace(/\/+$/, '');
		this.token = options.token ?? null;
		this.fetcher = options.fetch ?? ((input, init) => fetch(input, init));
		this.headers = options.headers ?? {};
		this.timeoutMs = options.timeoutMs ?? 10_000;
	}

	url(path: string, query?: Record<string, QueryValue>): string {
		const url = new URL(this.baseUrl + path);

		for (const [key, value] of Object.entries(query ?? {})) {
			if (value !== undefined && value !== null) {
				url.searchParams.set(key, String(value));
			}
		}

		return url.toString();
	}

	/** sends a request and returns the raw response, throws on non 2xx */
	async raw(path: string, options: RequestOptions = {}): Promise<Response> {
		const url = this.url(path, options.query);
		const headers: Record<string, string> = { accept: '*/*', ...this.headers };

		const bearer = options.bearer ?? (options.auth ? this.token : null);

		if (options.auth && !bearer) {
			throw new CompCubeError(401, url, null, 'This request needs a CompCube access token');
		}

		if (bearer) {
			headers.authorization = `Bearer ${bearer}`;
		}

		const timeout = AbortSignal.timeout(this.timeoutMs);
		const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;

		let response: Response;

		try {
			response = await this.fetcher(url, {
				method: options.method ?? 'GET',
				headers,
				signal
			});
		} catch (error) {
			throw new CompCubeNetworkError(url, error);
		}

		if (!response.ok) {
			throw new CompCubeError(response.status, url, await readBody(response));
		}

		return response;
	}

	async json<T>(path: string, options: RequestOptions = {}): Promise<T> {
		const response = await this.raw(path, options);

		return (await readBody(response)) as T;
	}

	async send(path: string, options: RequestOptions = {}): Promise<void> {
		await this.raw(path, options);
	}
}

/**
 * reads a body as json when possible.
 * some routes return a pre serialised json string, which the server can wrap
 * in quotes again depending on content negotiation, so that case is unwrapped too
 */
export async function readBody(response: Response): Promise<unknown> {
	const text = await response.text();

	if (!text) {
		return null;
	}

	let value: unknown;

	try {
		value = JSON.parse(text);
	} catch {
		return text;
	}

	if (typeof value === 'string') {
		const trimmed = value.trim();

		if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
			try {
				return JSON.parse(trimmed);
			} catch {
				return value;
			}
		}
	}

	return value;
}
