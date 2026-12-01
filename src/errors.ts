export class CompCubeError extends Error {
	readonly status: number;
	readonly url: string;
	readonly body: unknown;

	constructor(status: number, url: string, body: unknown, message?: string) {
		super(message ?? `CompCube request failed with status ${status}`);

		this.name = 'CompCubeError';
		this.status = status;
		this.url = url;
		this.body = body;
	}

	get isNotFound(): boolean {
		return this.status === 404;
	}

	get isUnauthorized(): boolean {
		return this.status === 401;
	}

	get isForbidden(): boolean {
		return this.status === 403;
	}
}

/** thrown when the api could not be reached at all */
export class CompCubeNetworkError extends Error {
	readonly url: string;

	constructor(url: string, cause: unknown) {
		super(`Could not reach the CompCube API at ${url}`, { cause });

		this.name = 'CompCubeNetworkError';
		this.url = url;
	}
}

export function isNotFound(error: unknown): boolean {
	return error instanceof CompCubeError && error.isNotFound;
}
