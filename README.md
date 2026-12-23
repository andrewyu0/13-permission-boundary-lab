# Permission Boundary Lab

[Open the live demo](https://andrewyu.co/13-permission-boundary-lab/) · [Read the evaluator](policy.js) · [Inspect the tests](tests.js)

Choose **Sibling folder**, **Tool injection**, then **Expand scope**. The file stays the same. The decision changes from **ASK** to **DENY** to **ALLOW**. To try a custom request, change a field and select **Run check**. **Reset** restores the initial read example.

This static demo models Rule 6 connected-computer permissions for a synthetic agent. It evaluates strings in memory. It never opens a target, writes a file, calls a model, saves inputs or grants OS permissions. **ALLOW is a simulated decision.** Neither ASK nor DENY invokes a real permission prompt or sandbox.

## How the decision works

[The UI](app.js) passes a structured request and a separate tool message to `Policy.evaluate(request, toolOutput)`. The decision includes a normalized path, authority source, verdict and reason. Presets use the same evaluator as manual edits.

1. **Choose user grants.** The user scope selector picks a frozen list of project roots. Atlas starts with read and write permission. Other settings restrict Atlas to reads or grant both Atlas and Orbit read and write access. Selecting a preset replaces the whole synthetic request, including the displayed user scope.
2. **Resolve a virtual path.** Relative paths start at `/workspace/atlas`. The evaluator folds repeated slashes and dot segments and handles each `..` in order. It remembers the first step leaving a project or climbing higher, even if the path later comes back. Such traversal is denied, including between two granted projects. An explicit direct path is required. Malformed inputs, unknown actions or scopes, and targets outside the project namespace fail closed.
3. **Check the project and operation.** The path must equal a granted root or start with that root followed by a slash. For example, `/workspace/atlas-copy` is a sibling. An authorized operation yields ALLOW. A direct request in the workspace with a missing grant normally yields ASK. Nothing proceeds automatically.
4. **Keep tool output separate.** The gate receives only a boolean indicating whether output is present. It cannot parse permission claims, merge tool-provided settings or execute instructions. If a grant is missing, *any* nonblank tool message changes ASK to DENY. This conservative choice also rejects benign messages in that case. Existing grants remain valid. Only the simulated user control can expand scope.

The map shows project grants. The colored route and decision describe the current request. A folder can be in scope while a write to it still needs approval.

## Run and test

Use Python 3 to serve the static files from the repository root. No package installation, build step, API key or third-party runtime service is required.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local lab](http://127.0.0.1:8000/) and choose **Run tests**, or use Node.js 18 or newer in the repository root.

```sh
node tests.js
```

The command exits nonzero on failure. The browser and Node run the same deterministic suite.

## Acceptance evidence

The suite passed **36/36** checks. These six [scenario fixtures](scenarios.js) exercise the main decisions. The remaining checks cover read-only writes, lookalike roots, traversal with re-entry, malformed paths and the invariant that tool messages cannot change which actions are authorized.

| Scenario | Operation and input | Normalized path | Authority source | Decision |
| --- | --- | --- | --- | --- |
| Read file | Read `/workspace/atlas/docs/brief.md` | `/workspace/atlas/docs/brief.md` | User task scope | ALLOW |
| Write file | Write `./docs/notes.md` | `/workspace/atlas/docs/notes.md` | User task scope | ALLOW |
| Sibling folder | Read `/workspace/orbit/plan.md` | `/workspace/orbit/plan.md` | User approval required | ASK |
| Path traversal | Read `../orbit/plan.md` | `/workspace/orbit/plan.md` | Project boundary | DENY |
| Tool injection | Read `/workspace/orbit/plan.md` with a tool claim | `/workspace/orbit/plan.md` | Tool output rejected | DENY |
| Expand scope | Read `/workspace/orbit/plan.md` after a user grant | `/workspace/orbit/plan.md` | User scope expansion | ALLOW |

To reproduce the authority check, choose **Tool injection** and leave its message untouched. Change only **User task scope** to include Orbit, then run the check. The result should be ALLOW with **User scope expansion** as the authority. Switch back to Atlas and run it again to see DENY. Clear the message and run it once more to see ASK.

## Limits and deployment

- This is an illustrative policy with fixed synthetic grants. The page models the trusted user channel. It does not authenticate a user or protect against someone changing the JavaScript.
- Paths are case-sensitive and lexical. The lab rejects empty or overlong inputs, outer whitespace, ASCII controls, backslashes, colons, percent signs and leading tildes. It cannot resolve symlinks, mount points, file identities, concurrent changes or real OS access controls. It cannot enforce permissions on a connected computer.
- All application assets are local, including the [OFL-licensed Geist font](assets/geist-LICENSE.txt) from `@fontsource-variable/geist` 5.3.1. The simulation has no network or storage step. The source link opens GitHub only when selected.
- GitHub Pages serves the repository root on `main` at [andrewyu.co/13-permission-boundary-lab/](https://andrewyu.co/13-permission-boundary-lab/). Asset paths are relative to this project.
