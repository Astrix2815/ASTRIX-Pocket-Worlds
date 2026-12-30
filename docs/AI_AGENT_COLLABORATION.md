# AI agent collaboration and GitHub handoff

GitHub is the shared task ledger for ASTRIX Pocket Worlds. Signing in to an AI service with GitHub or ChatGPT does not by itself authorize that service to read this repository, dispatch a coding session, or open a PR. Treat a service as connected only after its own repository permission flow succeeds; treat a task as assigned only after an acknowledgement/session exists.

## Project guardrails

- Read \`AGENTS.md\` and the current open issues/PRs before changing code. This repository has a large existing PR backlog; do not create duplicate feature work.
- One agent owns one bounded task and explicit paths. Never let two agents edit the same paths concurrently.
- Work on a dedicated branch and open a PR. Never push to \`main\`, merge, deploy, or change production settings.
- Preserve player saves, world IDs, asset IDs, migrations and deployed data.
- For frontend code PRs run \`npm run typecheck\`, \`npm test\` and \`npm run build\` from \`frontend/\`; run relevant backend/Worker/browser tests when needed.
- Report only tests actually executed. A green CI run does not replace visual review, live-account tests or data-safety checks.
- No paid API, paid credits, new local model, model download, WhatsApp, phone verification or heavy local software. Stop if a service requires any of these.
- Never put tokens, passwords, OAuth secrets, database URLs, player data or private uploads in issues, comments, prompts, logs or commits.

## Connection status as last checked

| Service | Known state | What remains unverified |
| --- | --- | --- |
| ChatGPT GitHub connector | Connected to this repo; this session verified repository read/write/admin permission | External services are not automatically connected through this connector |
| Devin | Owner reported logging in through ChatGPT. A \`/devin review\` test comment was posted on PR #183 | No Devin bot acknowledgement/session was visible at last check. GitHub PR comment triggers are documented in the Devin Enterprise guide; do not assume they are available on a self-serve account |
| Manus | Owner reported signing in with GitHub | GitHub Connector must be enabled in Manus and this repository explicitly allowed in GitHub App authorization. No Manus session/branch/PR has yet been verified |
| OpenHands Cloud | Owner reported signing in with GitHub. An \`@openhands\` test comment was posted on Issue #184 | No OpenHands acknowledgement/session was visible at last check. Confirm the OpenHands GitHub App is installed for this repository |
| CodeBuddy (\`codebuddy.ai\`) | Owner reported signing in with GitHub | Official Agent Mode quickstart requires CodeBuddy IDE installed and a local project opened. Because this project uses a no-new-software rule, CodeBuddy is currently blocked for coding work unless the user's actual browser app offers a separate documented browser-only repository agent. No such capability is verified |
| Tencent WorkBuddy | Separate product from CodeBuddy | Not part of the four accounts confirmed by the owner; do not conflate it with CodeBuddy or add it without explicit choice |

## Manus — cloud GitHub connector

Manus is the best candidate here for browser-only GitHub task work, subject to repository authorization and the account's available plan/quota.

1. Open https://manus.im/connectors/github.
2. In Manus, open **Connectors** → **GitHub** → **Connect**.
3. On GitHub's authorization screen, allow only \`Astrix2815/ASTRIX-Pocket-Worlds\` if repository-level selection is offered. If the app already has broad access, use **Configure** to restrict it.
4. Start a Manus task, select the repository from the GitHub menu, and paste the GitHub Issue URL.
5. Use the task prompt below. Ask for a dedicated branch and PR; Manus has write access and could push directly if instructed to.
6. Verify a Manus session and its resulting branch/PR in GitHub. A sign-in or connector badge alone is not proof of a task being dispatched.

Task prompt:

> Work only on GitHub Issue [ISSUE URL] in Astrix2815/ASTRIX-Pocket-Worlds. First read AGENTS.md and inspect open issues and PRs for overlap. Use a new branch from the exact base branch stated in the Issue. Never push to main, merge, deploy, alter secrets, change production data, or edit paths outside the Issue scope. Open a draft PR. Report the Manus session URL, branch, head SHA, changed paths, exact tests run and their results, plus any remaining limitations. Stop if the task requires a paid upgrade, paid credits or a paid API.

Manus documents a built-in GitHub connector that can read/write code, issues and PRs, work on a branch, and open PRs. It also documents an optional PR-open/ready-for-review automation. Such an automation runs a Manus task, not a GitHub Actions model job. Keep it disabled until a one-off manual test succeeds.

## OpenHands Cloud — GitHub issue/PR handoff

1. Open https://app.all-hands.dev/.
2. Check the repository selector. If the repo is absent, choose **+ Add GitHub Repos** (or the equivalent repository installation control), select \`Astrix2815/ASTRIX-Pocket-Worlds\`, and authorize the OpenHands GitHub App for that repository.
3. Create an Issue from \`.github/ISSUE_TEMPLATE/ai-agent-task.yml\`.
4. Mention \`@openhands\` in the Issue or PR comment with the exact task and base branch. OpenHands documents this comment/label workflow for Cloud.
5. Wait for an OpenHands acknowledgement/session link. If no response appears, inspect the app's repository selection and GitHub App installation; do not mark the task assigned.
6. Require a dedicated branch and PR. If free usage is exhausted or a paid credit prompt appears, stop rather than enabling paid usage.

The verification test is Issue #184, which asks OpenHands to review Draft PR #183 without touching runtime code, secrets, migrations, player data or production settings.

## Devin — verify account and repository capability first

1. Open https://app.devin.ai/ using the account you already signed into.
2. Check whether your account exposes **Settings → Connections → GitHub** and a repository allowlist/selection. Connect only this repository if the option is available.
3. Confirm the repository is actually visible in the Devin workspace/environment; repository indexing alone is not the same as a configured coding environment.
4. The \`/devin <prompt>\` and \`/devin review\` PR-comment commands are described in Devin's **Enterprise** getting-started documentation. They may not be enabled for an individual/self-serve account. We posted a \`/devin review\` probe on PR #183, but there was no bot acknowledgement/session at the last check. Do not treat that comment as a successful dispatch.
5. If your account has no cloud session or repository connection path without installing Devin Desktop or paying, record Devin as blocked for this workflow. Do not install extra software or buy a key to work around it.

For any available Devin web task, use the same Issue URL, exact base branch, branch-only, no-merge and no-deploy restrictions above. Require a session link and PR before counting work as started/completed.

## CodeBuddy at codebuddy.ai — currently blocked by no-install rule

CodeBuddy and Tencent WorkBuddy are separate products. The account the owner mentioned is CodeBuddy at \`codebuddy.ai\`.

The official CodeBuddy Agent Mode quickstart says CodeBuddy IDE must be installed and a local project opened in the IDE. It describes Agent Mode tasks and parallel tasks in that IDE. It does not establish a browser-only cloud agent that can be dispatched by GitHub Issue or \`@mention\`.

Because the owner does not want additional software installed, do not install CodeBuddy IDE or a CLI. CodeBuddy can join this workflow only if the signed-in website itself presents a documented browser-only GitHub repository connection and branch/PR workflow. Verify that in the account first; otherwise keep it marked **Blocked — local IDE required by published workflow**.

## Tencent WorkBuddy is not CodeBuddy

WorkBuddy is a separate Tencent product with its own connector ecosystem. The owner has not confirmed a WorkBuddy login. Do not replace the CodeBuddy slot with WorkBuddy or ask the owner to create another account unless they explicitly choose to.

## How tasks are assigned and verified

1. Create one bounded Issue using \`.github/ISSUE_TEMPLATE/ai-agent-task.yml\`.
2. Choose exactly one implementation owner and set the exact base branch plus allowed paths.
3. Send the Issue URL through that service's own integration (Manus task UI, OpenHands Issue comment, or a verified Devin mechanism).
4. Record the service acknowledgement and session URL in the Issue. No acknowledgement means **not assigned**.
5. The agent creates a dedicated branch and opens a PR. A second agent may review only after implementation has stopped editing the same paths.
6. ChatGPT checks the exact head SHA, diff, allowed paths, tests and CI. The owner decides whether to merge.
7. No agent or automation may merge or deploy.

Status definitions:

- **Not connected** — no repository authorization confirmed.
- **Connected** — repository is visible in the provider, but no task has started.
- **Assigned** — the provider acknowledges the exact task and exposes a session or trace.
- **Working** — session is active and/or the agent's task branch has commits.
- **Submitted** — PR exists and has a source branch and head SHA.
- **Verified** — exact PR head, diff, tests and scope have been independently checked.
- **Blocked** — missing permission, paid requirement, unsupported install requirement or another unmet prerequisite.

A login, a comment written by the repository owner, or an unverified "working" message is not proof of external agent activity.

## Existing Nexus AI Gateway is separate

The repository already contains a Nexus AI Gateway and durable task queue, but its documented default setup uses Gemini plus local Ollama Qwen/Gemma; it also includes an optional paid OpenAI route. This is **not** a bridge to the four external SaaS accounts and does not satisfy the owner's current no-local-model/free-only requirements. Do not route external-agent tasks through it or activate Railway agent automations (which may incur workspace costs) without explicit approval.

The ChatGPT GitHub connector can inspect and manage GitHub Issues, branches and PRs. Railway and Neon connectors may be used for authorized read-only deployment/database checks. None of these tools automatically launches Manus, Devin, OpenHands or CodeBuddy sessions.

## Official provider documentation

- Manus GitHub connector: https://manus.im/connectors/github
- OpenHands Cloud getting started: https://docs.openhands.dev/openhands/usage/cloud/openhands-cloud
- OpenHands Cloud GitHub integration: https://hub.openhands.dev/blog/introducing-the-openhands-cloud
- Devin Enterprise GitHub integration: https://docs.devin.ai/enterprise/getting-started/get-started
- Devin Cloud availability/plan notes: https://docs.devin.ai/desktop/devin
- CodeBuddy Agent Mode quickstart: https://www.codebuddy.ai/docs/ide/User-guide/Agent-Mode/Quickstart
- Tencent WorkBuddy connector guide: https://open.workbuddy.cn/en/docs/connector
