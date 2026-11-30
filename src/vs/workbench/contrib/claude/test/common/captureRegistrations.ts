/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Klawly contributors. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { DisposableStore, IDisposable } from '../../../../../base/common/lifecycle.js';
import { MenuRegistry } from '../../../../../platform/actions/common/actions.js';
import { CommandsRegistry } from '../../../../../platform/commands/common/commands.js';
import { KeybindingsRegistry } from '../../../../../platform/keybinding/common/keybindingsRegistry.js';
import { Registry } from '../../../../../platform/registry/common/platform.js';
import { IEditorPaneRegistry } from '../../../../browser/editor.js';
import { EditorExtensions, IEditorFactoryRegistry } from '../../../../common/editor.js';

/**
 * Runs `register` and returns a disposable that removes every command, menu item and keybinding it
 * registered, for `register*` functions that do not return one. The registry leak check needs a suite
 * to leave the shared registries as it found them.
 */
export function captureRegistrations(register: () => void): IDisposable {
	const store = new DisposableStore();
	const registries = [CommandsRegistry, MenuRegistry, KeybindingsRegistry, Registry.as<IEditorFactoryRegistry>(EditorExtensions.EditorFactory), Registry.as<IEditorPaneRegistry>(EditorExtensions.EditorPane)] as unknown as Record<string, (...args: unknown[]) => IDisposable>[];
	const methods: [Record<string, (...args: unknown[]) => IDisposable>, string][] = [
		[registries[0], 'registerCommand'],
		[registries[1], 'appendMenuItem'],
		[registries[1], 'addCommand'],
		[registries[2], 'registerKeybindingRule'],
		[registries[3], 'registerEditorSerializer'],
		[registries[4], 'registerEditorPane'],
	];
	const originals = methods.map(([target, name]) => target[name]);
	methods.forEach(([target, name], index) => {
		target[name] = function (this: unknown, ...args: unknown[]) {
			const disposable = originals[index].apply(target, args);
			store.add(disposable);
			return disposable;
		};
	});
	try {
		register();
	} finally {
		methods.forEach(([target, name], index) => {
			target[name] = originals[index];
		});
	}
	return store;
}
