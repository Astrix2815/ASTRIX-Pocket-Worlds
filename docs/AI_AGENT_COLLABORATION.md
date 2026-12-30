# External AI agents: connection, dispatch and verification

GitHub is the shared task ledger for ASTRIX Pocket Worlds. The owner has confirmed that Manus, OpenHands Cloud, and the Tencent WorkBuddy/CodeBuddy account have been granted the relevant GitHub permissions. Devin is excluded from the ChatGPT-linked workflow because that connection could not be completed. This owner confirmation is accepted; it is separate from proof that a particular agent session has started.

## Project guardrails

- Read AGENTS.md and inspect open issues/PRs before changing code. The repository has a large PR backlog; do not create duplicate work.
- One agent owns one bounded task and explicit paths. Do not let two agents edit the same paths concurrently.
- Work on a dedicated branch and open a PR. Never push to main, merge, deploy, or change production settings.
- Preserve player saves, world IDs, asset IDs, migrations and deployed data.
- For frontend code PRs run npm run typecheck, npm test and npm run build from frontend/. Run relevant backend/Worker/browser tests when needed.
- Report only tests actually executed. A green CI run does not replace visual review, live-account tests or data-safety checks.
- No paid API, paid credits, new local model, model download, WhatsApp, phone verification or heavy local software. Stop if a service requires any of these.
- Never put tokens, passwords, OAuth secrets, database URLs, player data or private uploads in issues, comments, prompts, logs or commits.

## Current state: authorization versus actual task activity

| Service | Owner-reported connection | GitHub activity checked in this repository |
| --- | --- | --- |
| ChatGPT GitHub connector | Connected | Repository access is verified for this ChatGPT session |
| Manus | GitHub access granted | No Manus task/session, branch, commit or review has been observed. A GitHub Issue comment is not a Manus dispatch command |
| OpenHands Cloud | GitHub access granted | The @openhands test comment exists on Issue #184, but no OpenHands acknowledgement/session, agent branch or PR has been observed |
| Tencent WorkBuddy / CodeBuddy | GitHub access granted | No WorkBuddy/CodeBuddy session, agent commit or PR has been observed. GitHub OAuth login is not a ChatGPT connector |
| Devin | Not connected to ChatGPT in the owner's current setup | A /devin review probe was posted, but no Devin acknowledgement/session was observed. Do not count Devin as available |

The GitHub connector's list_installations response lists the ChatGPT connector's own GitHub App installations; it does not enumerate Manus, OpenHands or Tencent app installations. It cannot be used to disprove the owner's separate authorization of those apps.

## Manus — dispatch from Manus, not from an Issue comment

Manus uses its own built-in GitHub Connector. It does not document @manus Issue-comment dispatch. A task must be started inside Manus, with the repository selected in the GitHub/repository picker.

1. Open Manus and open the GitHub connector in Connectors.
2. Select Astrix2815/ASTRIX-Pocket-Worlds in the repository picker.
3. Start a new Manus task and paste the Issue URL (Issue #185 is the smoke test).
4. Ask Manus to confirm it can read the repository and Issue. For a write task, explicitly require a dedicated branch and draft PR; never ask it to push to main.
5. Record the Manus session URL in the Issue and verify its output in GitHub.

Smoke-test prompt for Issue #185:

> Use the connected GitHub repository Astrix2815/ASTRIX-Pocket-Worlds. Read AGENTS.md, docs/AI_AGENT_COLLABORATION.md, and Draft PR #183. This is a read-only connection test: do not create branches, commit, push, open or edit PRs, merge or deploy. Confirm which repository and Issue you can access, explain how this connector handles tasks, and give your Manus session URL. Stop if any paid upgrade or paid credits are required.

Manus also supports a GitHub automation for pull requests opened or marked ready for review. Its documented code-review automation only runs when the base branch is main and the PR is not a draft. PR #183 is currently a Draft, so it is not expected to trigger that automation. This is not a problem with the GitHub authorization.

Official connector: https://manus.im/connectors/github

## OpenHands Cloud — GitHub Issue/PR trigger

OpenHands documents both cloud UI repository access and GitHub event triggers.

1. In OpenHands Cloud, use the repository picker to select Astrix2815/ASTRIX-Pocket-Worlds. If not listed, use + Add GitHub Repos, select the repository, and Install & Authorize.
2. A direct GitHub Issue trigger is supported: add a comment beginning with @openhands, or apply the openhands label. OpenHands should comment that it is working and provide a session link. A successful session may later open a PR.
3. The test comment was already posted on Issue #184. GitHub currently shows the owner-authored comment only; no OpenHands reply/session/branch/PR has been observed.
4. Since the owner reports that repository permission was already granted, do not simply repeat OAuth. Open the OpenHands Cloud repository picker and Settings > Integrations > Configure GitHub Repositories; confirm that the exact organization repository is present and selected. Then use Open Repository → choose the repository and branch → Launch for a direct UI smoke test.
5. If UI launch works but @openhands still receives no acknowledgement, record the GitHub event/webhook dispatch as not working and use the Cloud UI session as the verified route. Do not report the comment-trigger path as active until a bot acknowledgement appears.

OpenHands docs: https://docs.openhands.dev/openhands/usage/cloud/github-installation

## Tencent WorkBuddy / CodeBuddy — account login is not a ChatGPT connector

The Tencent family uses similar product names. The owner reports that the account has already been authorized with GitHub. That is accepted, but the public docs describe different task surfaces:

- WorkBuddy Code's Agents Window is documented as part of WorkBuddy Code IDE. A task selects a local workspace or a project reached through Remote-SSH, and then selects a Git branch. The documented quickstart does not establish a GitHub Issue @mention bot.
- WorkBuddy Open Platform publishes Cloud Task APIs, including create/query task and ACP session communication. Using those APIs from another assistant requires a registered third-party application, OAuth authorization, scopes and a bridge that calls the API. A GitHub login alone does not create that bridge.
- WorkBuddy's Connector SDK is for connecting external MCP/CLI services into WorkBuddy; it is not a prebuilt WorkBuddy connector inside ChatGPT.

Under the owner's no-new-software and free-only rules, do not ask them to install WorkBuddy Code IDE or create a paid integration. Until a browser-only WorkBuddy task endpoint can be invoked from an already-connected tool, treat its GitHub authorization as available in its own product, but not dispatchable by ChatGPT.

Official references:
- WorkBuddy Code Agents Window: https://www.workbuddy.ai/docs/ide/User-guide/Agent-Mode/Quickstart
- WorkBuddy Open API: https://open.workbuddy.cn/en/docs/openapi
- WorkBuddy Connector model: https://open.workbuddy.cn/en/docs/connector

## Devin — excluded from this integration

The owner reports that Devin could not be linked with ChatGPT. Do not count it as an available ChatGPT-dispatchable agent. Devin's documented "Sign in with ChatGPT" feature links an eligible ChatGPT subscription for model usage in Devin Desktop; it does not expose a Devin agent tool to this ChatGPT conversation. The repository's /devin review comment did not receive a bot response and is not proof of integration.

## ChatGPT-side integrations checked

The available ChatGPT plugin/connector search returned GitHub and Railway as connected apps, but no Manus, OpenHands, WorkBuddy/CodeBuddy, or Devin connector. Therefore ChatGPT can create Issues, inspect PRs, diffs, commits and CI through GitHub, but cannot directly call those external agent accounts from this chat. Their tasks must be started through their own supported dispatch surface, then verified through GitHub evidence.

The existing Nexus AI Gateway in this repository is a separate service whose documented default uses Gemini plus local Ollama Qwen/Gemma and has an optional paid OpenAI route. It does not connect these external accounts and does not satisfy the current no-local-model/free-only rules. Do not route work through it or enable Railway cloud-agent automations without explicit approval.

## Dispatch and status rules

1. Create one bounded Issue from .github/ISSUE_TEMPLATE/ai-agent-task.yml.
2. Select exactly one implementation owner, an exact base branch, allowed paths and acceptance criteria.
3. Start the task in the provider's actual task surface: Manus chat with GitHub repository selected; OpenHands @mention/label or Cloud UI Launch; WorkBuddy's own task surface only if it is already available without installation or paid setup.
4. Record the acknowledgement and session URL in the Issue. No acknowledgement means the task is not yet verified as assigned.
5. Require a dedicated branch and PR. Another agent may review only after the implementer stops editing the same files.
6. ChatGPT checks the exact head SHA, diff, allowed paths, tests and CI. The owner decides whether to merge.
7. No agent or automation may merge or deploy.

Status definitions:

- Authorized — the owner has granted the provider's repository permission.
- Dispatchable — there is a supported task-entry method available without violating the no-paid/no-install constraints.
- Assigned — the provider acknowledged the exact task and exposed a session/trace.
- Working — an active session or task-branch commits are visible.
- Submitted — a PR exists with a source branch and head SHA.
- Verified — the exact PR head, diff, tests and scope were independently checked.
- Blocked — dispatch needs unavailable permissions, paid usage, local installation or a missing bridge.

A sign-in, OAuth authorization, GitHub comment written by the repository owner, or unverified "working" message is not proof of an agent task.

## Official provider references

- Manus GitHub connector: https://manus.im/connectors/github
- OpenHands Cloud GitHub integration: https://docs.openhands.dev/openhands/usage/cloud/github-installation
- WorkBuddy Code Agents Window: https://www.workbuddy.ai/docs/ide/User-guide/Agent-Mode/Quickstart
- WorkBuddy Open API: https://open.workbuddy.cn/en/docs/openapi
- WorkBuddy Connector: https://open.workbuddy.cn/en/docs/connector
- Devin ChatGPT subscription linking: https://docs.devin.ai/desktop/changelog
