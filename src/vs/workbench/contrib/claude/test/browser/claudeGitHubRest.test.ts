/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Klawly contributors. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { bufferToStream, VSBuffer } from '../../../../../base/common/buffer.js';
import { CancellationError } from '../../../../../base/common/errors.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { IRequestService } from '../../../../../platform/request/common/request.js';
import { githubRest } from '../../browser/claudeGitHubRest.js';

suite('Klawly GitHub REST over the request service', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	function setup(statusCode: number, body: string) {
		const sent: Array<Record<string, string> | undefined> = [];
		const requests = {
			request: async (options: { headers?: Record<string, string> }) => {
				sent.push(options.headers);
				return { res: { headers: {}, statusCode }, stream: bufferToStream(VSBuffer.fromString(body)) };
			},
		} as unknown as IRequestService;
		return { sent, requests };
	}

	test('sends Authorization only with a token', async () => {
		const { sent, requests } = setup(200, '{}');
		await githubRest(requests, 'GET', '/a', new AbortController().signal);
		await githubRest(requests, 'GET', '/a', new AbortController().signal, { token: 't' });
		assert.deepStrictEqual(sent.map(headers => headers?.['Authorization']), [undefined, 'Bearer t']);
	});

	test('maps 401, 403 and 404 to request errors', async () => {
		const kinds: Array<string | undefined> = [];
		for (const statusCode of [401, 403, 404]) {
			await githubRest(setup(statusCode, 'no').requests, 'GET', '/a', new AbortController().signal).catch(error => kinds.push(`${error.kind} ${error.statusCode}`));
		}
		assert.deepStrictEqual(kinds, ['authentication 401', 'authorization 403', 'notFound 404']);
	});

	test('a body that is not JSON reads as no data', async () => {
		assert.deepStrictEqual(await githubRest(setup(200, 'not json').requests, 'GET', '/a', new AbortController().signal), { statusCode: 200, data: undefined });
	});

	test('an already aborted signal sends nothing', async () => {
		const { sent, requests } = setup(200, '{}');
		await assert.rejects(githubRest(requests, 'GET', '/a', AbortSignal.abort()), CancellationError);
		assert.deepStrictEqual(sent, []);
	});
});
