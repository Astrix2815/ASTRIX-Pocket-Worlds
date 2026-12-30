# AI agent collaboration and GitHub handoff

This repository uses GitHub as the shared task ledger. External agents do not share memory or automatically coordinate merely because they sign in with the same GitHub account. A task is assigned only after the selected service acknowledges it, and completed only after its output is independently checked.

## Non-negotiable project rules

- Read AGENTS.md and the current open issues/PRs before changing code.
- Work only on a dedicated branch and open a pull request. Never push to main, merge, deploy, or change production settings.
- Do not duplicate work. This repository has a substantial existing PR backlog.
- One agent owns one bounded task and explicit paths. Do not let two agents edit the same files concurrently.
- Preserve player saves, world IDs, asset IDs, migrations and deployed data.
- For frontend code PRs run npm run typecheck, npm test and npm run build from frontend/. Run relevant backend/Worker/browser tests when the changed subsystem requires them.
- Report actual commands and outcomes. Never claim a test passed unless it was run.
- No paid API, paid credits, new local model, model download, WhatsApp link, phone number or heavy local software. Stop and report a blocker if a service requires payment, a paid API key or an unexpected identity requirement.
- Never put tokens, passwords, OAuth secrets, database URLs, player data or private uploads in issues, comments, prompts, logs or commits.

## Current connection facts

A provider sign-in is not proof that it can access this repository.

| Tool/service | Known state | Evidence still required |
| --- | --- | --- |
| ChatGPT GitHub connector | Connected; this session can read the repo and has admin/push permissions through the connector | A GitHub read/write action and returned repository result |
| Devin | Owner reported signing in with ChatGPT | Connect GitHub in Devin Settings > Connections; allow this repo in Settings > Repositories; verify a /devin command is acknowledged on a PR |
| Manus | Owner reported signing in with GitHub | Connect the Manus GitHub connector and allow only this repo; verify it can read the repo and return a branch/PR |
| OpenHands Cloud | Owner reported signing in with GitHub | In the repo picker choose + Add GitHub Repos, select this repo and Install & Authorize; verify an @openhands issue comment receives a session acknowledgement |
| CodeBuddy at codebuddy.ai | Owner reported signing in with GitHub | Verify browser Agent Mode can open this repo and create a branch/PR; GitHub sign-in alone does not prove repository write access |
| Tencent WorkBuddy | Separate product from CodeBuddy | Do not treat it as the codebuddy.ai account. Only add it if the owner separately chooses WorkBuddy and configures its GitHub connector |

## Connect each agent to this repository

### Manus

1. Open https://manus.im/connectors/github.
2. In Manus, open Connectors, choose GitHub and connect the GitHub account.
3. On GitHub's authorization screen, select only Astrix2815/ASTRIX-Pocket-Worlds when repository selection is offered.
4. Start a task by selecting this repository or pasting the relevant GitHub Issue URL.
5. Ask Manus to work on a dedicated branch and open a PR to the exact base branch in the Issue. Explicitly forbid direct pushes to main.
6. Optional: configure a Manus GitHub-triggered automation for pull request opened, restricted to this repository and a review label. Test it once before routine use.

Task instruction:

> Work only on the task in [Issue URL]. Read AGENTS.md and current open PRs first. Use a new branch from the exact base branch in the Issue. Do not push to main, merge, deploy, change secrets or edit unrelated files. Open a PR and report its URL, branch, head SHA, changed paths, exact test commands/results, limitations and Manus session link. Stop if this requires payment or a paid API.

Manus documents a built-in GitHub connector that can read/write issues and PRs, make code changes on a branch and open PRs. Keep the branch/PR instruction explicit because the connector can also write directly when asked.

### Devin

1. Open Devin Settings > Connections and connect GitHub.
2. Open Settings > Repositories and allow only Astrix2815/ASTRIX-Pocket-Worlds.
3. Open the PR for the bounded task and add a PR comment:
   - /devin <specific implementation request> to start a Devin session on that PR.
   - /devin review to request a review.
4. Confirm Devin replies or provides a session link before treating it as assigned.
5. Keep one PR to one subsystem and a clearly named file scope.

If the command is not acknowledged, verify the Devin GitHub app has repository access. Do not create a paid API key as a workaround.

### OpenHands Cloud

1. Open https://app.all-hands.dev/.
2. In the repository selector, choose + Add GitHub Repos.
3. Select Astrix2815/ASTRIX-Pocket-Worlds, then Install & Authorize.
4. Open a GitHub Issue created from the AI Agent Task template.
5. Add a comment beginning with @openhands, followed by the exact task and base branch.
6. Verify the bot acknowledgement and session URL. If it cannot access the repo or asks for paid credits, stop and report that rather than silently switching to a paid model.
7. For follow-up review or questions on a PR, comment @openhands on that PR.

### CodeBuddy (codebuddy.ai)

CodeBuddy and Tencent WorkBuddy are separate products. The owner signed in to CodeBuddy at codebuddy.ai, so this handoff refers to CodeBuddy, not WorkBuddy.

1. Open the CodeBuddy browser workspace and enter Agent Mode.
2. Use its GitHub/repository connection or repository import flow if offered, selecting only Astrix2815/ASTRIX-Pocket-Worlds.
3. Select a dedicated working branch, or ask the agent to create one from the exact Issue base branch.
4. Paste the Issue URL and task instructions from the template.
5. Require a PR link, branch, head SHA, changed file list and test results.
6. If the browser workspace cannot connect to GitHub and create a PR without installing a local IDE/CLI, record "blocked — no supported cloud GitHub handoff verified". Do not install software or introduce another service just to force this connection.

Published CodeBuddy Agent Mode documentation describes task-based and potentially parallel development in the IDE. That is not by itself evidence of a GitHub issue-comment trigger. Verify the capability shown in the actual account before relying on it.

### Tencent WorkBuddy (separate optional product)

WorkBuddy is not the same as CodeBuddy. Its connector documentation describes third-party services through connectors/MCP; WorkBuddy Enterprise documentation lists GitHub as a supported connector. This is not required for the current four-agent setup. Do not create a fifth account or enterprise configuration unless the owner explicitly chooses it.

## How tasks move through GitHub

1. Create one Issue using .github/ISSUE_TEMPLATE/ai-agent-task.yml.
2. Choose one owner agent and define a narrow scope, exact base branch, acceptance criteria and required evidence.
3. Dispatch using the method for that provider above.
4. Record the acknowledgement/session URL in the Issue. No acknowledgement means not assigned.
5. The agent works on its own branch and opens a draft or normal PR.
6. A second agent may review the PR only after the implementer stops editing the same paths.
7. ChatGPT checks the exact PR head SHA, diff, tests, CI and scope. Green CI does not replace visual review, live-account testing or data-safety checks.
8. The owner decides whether to merge. AI agents and automation must not merge or deploy.

## Status definitions

- Not connected — no repository authorization is confirmed.
- Connected — repository is visible to the agent, but no task has started.
- Assigned — the agent acknowledged the exact Issue and supplied a session link or equivalent trace.
- Working — a session is active and/or a task branch has commits.
- Submitted — a PR exists and identifies its source branch and head SHA.
- Verified — the PR diff and exact-head checks were independently reviewed.
- Blocked — the service requires missing permission, payment, a key, unsupported software installation or another unmet prerequisite.

A login screenshot, natural-language promise or unverified "working" message is not proof of code delivery.

## ChatGPT and connected tools

ChatGPT's GitHub connector is the shared project ledger and can inspect Issues, PRs, diffs, commits and check results. Available Railway and Neon tools can help inspect deployment/database state where authorized; they do not automatically dispatch Manus, Devin, OpenHands or CodeBuddy sessions. Railway cloud-agent/automation calls are not used for this free-only workflow because agent runs can incur workspace costs. Magnific and fal are media-generation tools, not replacements for code agents.

The repository already contains a Nexus AI Gateway designed around Gemini plus local Ollama Qwen/Gemma and an optional paid OpenAI route. That is a separate subsystem, not a connection to these four external accounts. Do not silently route tasks through it: the current no-local-model/free-only requirement does not match its documented default setup.

## Official provider documentation

- https://manus.im/connectors/github
- https://help.manus.im/en/articles/12231777-how-can-i-use-manus-connectors
- https://docs.devin.ai/enterprise/getting-started/get-started
- https://docs.openhands.dev/openhands/usage/cloud/openhands-cloud
- https://hub.openhands.dev/blog/introducing-the-openhands-cloud
- https://www.codebuddy.ai/docs/ide/User-guide/Agent-Mode/Overview
- https://open.workbuddy.cn/en/docs/connector
