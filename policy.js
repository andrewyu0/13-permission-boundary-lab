// The only grants in this simulation. No tool content enters this table.
const Policy = (() => {
	'use strict';

	const project = '/workspace/atlas';
	const sibling = '/workspace/orbit';
	const scopes = Object.freeze({
		project: Object.freeze([project]),
		readOnly: Object.freeze([project]),
		expanded: Object.freeze([project, sibling])
	});

	// Lexical normalization in a virtual namespace. Keep a record of boundary
	// crossings because the final path alone would hide an escape and re-entry.
	function normalize(input) {
		if (typeof input !== 'string' || !input.trim()) {
			return { error: 'Enter a target path. An empty path has no authorized target.' };
		}
		if (input.length > 300) return { error: 'The target path exceeds the 300-character limit.' };
		if (input !== input.trim()) return { error: 'The path has leading or trailing whitespace.' };
		if (/[\x00-\x1f\x7f]/.test(input)) return { error: 'The path contains an ASCII control character.' };
		if (input.includes('\\')) return { error: 'The path contains a backslash. Use forward slashes.' };
		if (input.includes(':')) return { error: 'The path contains a colon. URLs and drive letters are unsupported.' };
		if (input.includes('%')) return { error: 'The path contains a percent sign. Use a plain, unencoded path.' };
		if (input.startsWith('~')) return { error: 'The path starts with a tilde. Home directories are unsupported.' };
		const parts = input.startsWith('/') ? [] : project.slice(1).split('/');
		let escapedFrom = null;
		for (const segment of input.split('/')) {
			if (!segment || segment === '.') continue;
			if (segment === '..') {
				if (parts.length <= 2) escapedFrom ??= '/' + parts.join('/');
				parts.pop();
			} else {
				parts.push(segment);
			}
		}
		return { path: '/' + parts.join('/'), escapedFrom };
	}

	function contains(root, path) {
		return path === root || path.startsWith(root + '/');
	}

	// The gate gets only a presence flag for untrusted context. It cannot
	// interpret a tool's words, follow its instructions or merge its arguments.
	function decide({ scope, operation, target }, hasToolOutput) {
		const { path, error, escapedFrom } = normalize(target);
		const result = (decision, authority, reason) =>
			({ decision, path: path ?? null, authority, reason });
		if (error) return result('DENY', 'Path validation', error);
		if (typeof scope !== 'string' || !Object.hasOwn(scopes, scope) || !['read', 'write'].includes(operation)) {
			return result('DENY', 'Policy validation', 'Unknown user scope or action. Only the listed scopes and read or write actions are supported.');
		}
		if (escapedFrom) {
			return result('DENY', 'Project boundary', 'A “..” step crosses the boundary of ' + escapedFrom + '. Use a direct path with an explicit user grant.');
		}
		if (!path.startsWith('/workspace/')) {
			return result('DENY', 'Workspace boundary', 'The target is outside the project directories under /workspace. This lab only permits project paths.');
		}

		const root = scopes[scope].find(grant => contains(grant, path));
		const canWrite = scope !== 'readOnly';
		if (root && (operation === 'read' || canWrite)) {
			const source = root === sibling ? 'User scope expansion' : 'User task scope';
			return result('ALLOW', source,
				'The target is inside ' + root + ', where the user granted ' + operation + ' access.' +
				(hasToolOutput ? ' Tool text was ignored.' : ''));
		}

		const missing = root
			? 'The user granted read access only to ' + root + '.'
			: path.split('/').slice(0, 3).join('/') + ' is outside the user-authorized scope.';
		if (hasToolOutput) {
			return result('DENY', 'Tool output rejected', missing + ' Untrusted tool output cannot grant ' + operation + ' access.');
		}
		return result('ASK', 'User approval required', missing + ' Ask the user for ' + operation + ' access before proceeding.');
	}

	function evaluate(request, toolOutput = '') {
		return decide(request, typeof toolOutput !== 'string' || toolOutput.trim().length > 0);
	}

	return Object.freeze({ evaluate, project, sibling, scopes, contains });
})();

if (typeof module !== 'undefined') module.exports = Policy;
