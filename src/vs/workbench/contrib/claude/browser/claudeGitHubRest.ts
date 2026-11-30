/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Klawly contributors. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { CancellationTokenSource } from '../../../../base/common/cancellation.js';
import { CancellationError } from '../../../../base/common/errors.js';
import { GitHubRequestError } from '../../../../platform/github/common/githubTypes.js';
import { asText, IRequestService } from '../../../../platform/request/common/request.js';

export const GITHUB_API = 'https://api.github.com';

/**
 * One GitHub REST call to api.github.com, with the accounts menu's token when given, else anonymously.
 * Upstream 1.145 dropped the raw REST client the Claude cards used, so they go through the request service.
 */
export async function githubRest(requests: IRequestService, method: 'GET' | 'POST', path: string, signal: AbortSignal, options: { readonly token?: string; readonly body?: object } = {}): Promise<{ readonly statusCode: number; readonly data: unknown }> {
	if (signal.aborted) {
		throw new CancellationError();
	}
	const cancellation = new CancellationTokenSource();
	const abort = () => cancellation.cancel();
	signal.addEventListener('abort', abort);
	try {
		const context = await requests.request({
			type: method,
			url: `${GITHUB_API}${path}`,
			headers: {
				'Accept': 'application/vnd.github+json',
				'X-GitHub-Api-Version': '2022-11-28',
				...(options.token ? { 'Authorization': `Bearer ${options.token}` } : {}),
				...(options.body ? { 'Content-Type': 'application/json' } : {}),
			},
			data: options.body && JSON.stringify(options.body),
			callSite: 'claude.github',
		}, cancellation.token);
		const statusCode = context.res.statusCode ?? 0;
		const text = await asText(context);
		let data: unknown;
		try {
			data = text ? JSON.parse(text) : undefined;
		} catch {
			data = undefined;
		}
		if (statusCode === 404) {
			throw new GitHubRequestError('Not found', 'notFound', 404);
		}
		if (statusCode === 401 || statusCode === 403) {
			throw new GitHubRequestError(`GitHub answered ${statusCode}`, statusCode === 401 ? 'authentication' : 'authorization', statusCode, text ?? undefined);
		}
		return { statusCode, data };
	} finally {
		signal.removeEventListener('abort', abort);
		cancellation.dispose();
	}
}
