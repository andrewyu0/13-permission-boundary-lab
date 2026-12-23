(() => {
	'use strict';

	const one = selector => document.querySelector(selector);
	const form = one('form');
	const scope = one('#scope');
	const target = one('#target');
	const tool = one('#tool');
	const results = one('.results');
	const presets = [...document.querySelectorAll('.presets button')];
	const projects = [...document.querySelectorAll('.project')];
	const routes = [...document.querySelectorAll('.route')];

	function icon(element, name) {
		element.querySelector('use').setAttribute('href', 'assets/icons.svg#' + name);
	}

	function drawMap(request, path) {
		const grants = Policy.scopes[request.scope];
		const primary = path && Policy.contains(Policy.project, path);
		// Show the actual sibling (including a lookalike name) for custom requests.
		const outside = path && !primary && path.startsWith('/workspace/');
		const other = outside ? path.split('/').slice(0, 3).join('/') : Policy.sibling;
		[Policy.project, other].forEach((root, index) => {
			const project = projects[index];
			const authorized = grants.includes(root);
			project.classList.toggle('authorized', authorized);
			const name = project.querySelector('strong');
			name.textContent = root;
			name.title = root;
			project.querySelector('span').textContent = !authorized ? 'Out of scope'
				: request.scope === 'readOnly' ? 'Read only' : 'Read & write';
			icon(project, authorized ? 'check' : 'lock');
			routes[index].classList.toggle('active', Boolean(path && Policy.contains(root, path)));
		});
	}

	function render(run, animate = false) {
		const request = { scope: scope.value, operation: form.elements.operation.value, target: target.value };
		const result = run ? Policy.evaluate(request, tool.value) : {
			decision: 'Pending', path: null, authority: '—', reason: 'Run a check to evaluate the edited request.'
		};
		const statusIcons = { ALLOW: 'check', ASK: 'info', DENY: 'close', Pending: 'reset' };
		results.classList.remove('checked');
		results.dataset.state = result.decision;
		drawMap(request, result.path);
		icon(one('.verdict'), statusIcons[result.decision]);
		one('.verdict span').textContent = result.decision;
		one('#normalized').textContent = result.path ?? (run ? 'Invalid path' : '—');
		icon(one('.authority'), result.decision === 'DENY' ? 'shield' : 'user');
		one('.authority span').textContent = result.authority;
		one('#reason').textContent = result.reason;
		if (animate) {
			// Start a fresh animation even for repeated checks of the same request.
			void results.offsetWidth;
			results.classList.add('checked');
		}
	}

	function loadPreset(index, animate = true) {
		const preset = scenarios[index];
		scope.value = preset.scope;
		form.elements.operation.value = preset.operation;
		target.value = preset.target;
		tool.value = preset.tool;
		presets.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
		render(true, animate);
	}

	presets.forEach((button, index) => button.addEventListener('click', () => loadPreset(index)));
	one('#reset').addEventListener('click', () => loadPreset(0));
	form.addEventListener('input', event => {
		presets.forEach(button => button.setAttribute('aria-pressed', 'false'));
		if (results.dataset.state !== 'Pending' || event.target === scope) render(false);
	});
	form.addEventListener('submit', event => {
		event.preventDefault();
		render(true, true);
		if (window.matchMedia('(max-width: 860px)').matches) results.scrollIntoView({ block: 'start' });
	});

	one('#guide-button').addEventListener('click', () => one('#guide').showModal());
	one('#tests-button').addEventListener('click', () => {
		const checks = runTests(Policy, scenarios);
		const passed = checks.filter(test => test.pass).length;
		one('#test-summary').textContent = passed + ' of ' + checks.length + ' passed';
		one('#test-results').replaceChildren(...checks.map(test => {
			const item = document.createElement('li');
			const status = document.createElement('b');
			status.className = test.pass ? 'allow' : 'deny';
			status.textContent = test.pass ? 'PASS' : 'FAIL';
			item.append(status, test.name);
			return item;
		}));
		one('#tests').showModal();
	});
	document.querySelectorAll('dialog').forEach(dialog => {
		dialog.querySelector('.close').addEventListener('click', () => dialog.close());
		dialog.addEventListener('click', event => {
			if (event.target === dialog) dialog.close();
		});
	});
	loadPreset(0, false);
})();
