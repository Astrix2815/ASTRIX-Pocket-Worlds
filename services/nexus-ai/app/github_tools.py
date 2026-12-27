import base64
import re
from collections.abc import Awaitable, Callable
from contextvars import ContextVar
from urllib.parse import quote

import httpx
from agents import function_tool

from .config import Settings

GITHUB_API = "https://api.github.com"
ALLOWED_REPOSITORY = "Astrix2815/ASTRIX-Pocket-Worlds"
BRANCH_PATTERN = re.compile(r"^ai/[a-z0-9][a-z0-9._/-]{1,70}$")
BASE_BRANCH_PATTERN = re.compile(r"^(?:main|feat/[a-z0-9][a-z0-9._/-]{0,89})$")
WRITE_ROOTS = (
    "frontend/src/",
    "server/cloudflare/",
    "server/voice/",
    "backend/neon-function/",
    "services/nexus-ai/app/",
    "services/nexus-ai/tests/",
    "docs/",
)
PROTECTED_FILENAMES = {
    "dockerfile",
    "package.json",
    "package-lock.json",
    "pnpm-lock.yaml",
    "yarn.lock",
    "wrangler.toml",
    "wrangler.json",
    "wrangler.jsonc",
    "railway.json",
    "railway.toml",
    ".nvmrc",
}
PROTECTED_SUFFIXES = {".sql", ".yml", ".yaml", ".toml"}

# The worker sets a fresh list per task. Tool calls run in asyncio tasks that copy
# the context but share the list, so it sees every write that may have landed.
github_write_log: ContextVar[list[str] | None] = ContextVar(
    "nexus_github_write_log", default=None
)
github_write_checkpoint: ContextVar[Callable[[str], Awaitable[None]] | None] = ContextVar(
    "nexus_github_write_checkpoint", default=None
)


async def record_github_write(operation: str) -> None:
    """Durably checkpoint a write before sending it; the request may apply without a response."""
    checkpoint = github_write_checkpoint.get()
    if checkpoint is not None:
        await checkpoint(operation)
    log = github_write_log.get()
    if log is not None:
        log.append(operation)


def valid_ai_branch(branch_name: str) -> bool:
    return (
        bool(BRANCH_PATTERN.fullmatch(branch_name))
        and ".." not in branch_name
        and not branch_name.endswith(("/", ".", "-"))
        and "//" not in branch_name
    )


def valid_base_branch(branch_name: str) -> bool:
    """Allow main or a feature branch; never base AI work on another AI branch."""
    return (
        bool(BASE_BRANCH_PATTERN.fullmatch(branch_name))
        and ".." not in branch_name
        and "//" not in branch_name
        and not branch_name.endswith(("/", ".", "-"))
    )


def valid_write_path(path: str) -> bool:
    normalized = path.strip("/")
    if not normalized or "\\" in normalized or ".." in normalized.split("/"):
        return False
    if normalized.startswith(".") or "/." in normalized:
        return False
    parts = normalized.lower().split("/")
    filename = parts[-1]
    if filename in PROTECTED_FILENAMES or filename.startswith(".env"):
        return False
    if any(part in {"migrations", ".github", "secrets"} for part in parts):
        return False
    if any(filename.endswith(suffix) for suffix in PROTECTED_SUFFIXES):
        return False
    return any(normalized.startswith(root) for root in WRITE_ROOTS)


class GitHubClient:
    def __init__(self, settings: Settings):
        if not settings.github_token:
            raise RuntimeError("GitHub integration is not configured.")
        if settings.github_repository != ALLOWED_REPOSITORY:
            raise RuntimeError("GitHub repository is outside the configured allowlist.")
        self.settings = settings

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.settings.github_token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "ASTRIX-Nexus-AI",
        }

    async def request(self, method: str, path: str, **kwargs):
        async with httpx.AsyncClient(timeout=httpx.Timeout(25.0)) as client:
            response = await client.request(
                method, f"{GITHUB_API}{path}", headers=self._headers(), **kwargs
            )
        if response.status_code >= 400:
            detail = response.text[:500]
            raise RuntimeError(
                f"GitHub API returned HTTP {response.status_code}: {detail}"
            )
        return response.json() if response.content else {}

    async def search_code(self, query: str) -> str:
        query = query.strip()
        if not query or len(query) > 200:
            raise ValueError("Search query must contain 1-200 characters.")
        data = await self.request(
            "GET",
            "/search/code",
            params={"q": f"{query} repo:{ALLOWED_REPOSITORY}", "per_page": 10},
        )
        items = [
            {"path": item.get("path"), "url": item.get("html_url")}
            for item in data.get("items", [])
        ]
        return str({"total": data.get("total_count", 0), "files": items})

    async def list_directory(self, path: str = "", ref: str | None = None) -> str:
        if path:
            encoded = quote(path.strip("/"), safe="/")
            suffix = f"?ref={quote(ref or self.settings.github_base_branch, safe='')}"
            data = await self.request("GET", f"/repos/{ALLOWED_REPOSITORY}/contents/{encoded}{suffix}")
        else:
            suffix = f"?ref={quote(ref or self.settings.github_base_branch, safe='')}"
            data = await self.request("GET", f"/repos/{ALLOWED_REPOSITORY}/contents{suffix}")
        if not isinstance(data, list):
            return str({"type": data.get("type"), "path": data.get("path")})
        return str([
            {"name": item.get("name"), "type": item.get("type"), "path": item.get("path")}
            for item in data[:100]
        ])

    async def read_file(self, path: str, ref: str | None = None) -> str:
        if not path or len(path) > 300:
            raise ValueError("A valid repository file path is required.")
        encoded = quote(path, safe="/")
        data = await self.request(
            "GET",
            f"/repos/{ALLOWED_REPOSITORY}/contents/{encoded}",
            params={"ref": ref or self.settings.github_base_branch},
        )
        if data.get("type") != "file" or data.get("encoding") != "base64":
            raise ValueError("The requested path is not a readable text file.")
        try:
            content = base64.b64decode(data.get("content", ""), validate=False).decode("utf-8")
        except (ValueError, UnicodeDecodeError) as exc:
            raise ValueError("The repository file is not UTF-8 text.") from exc
        return content[:90000]

    async def create_branch(self, branch_name: str, base_branch: str | None = None) -> str:
        if not self.settings.github_write_enabled:
            raise RuntimeError("GitHub write tools are disabled.")
        if not valid_ai_branch(branch_name):
            raise ValueError("Branch names must use the ai/<short-description> format.")
        selected_base = (base_branch or self.settings.github_base_branch).strip()
        if not valid_base_branch(selected_base):
            raise ValueError("Base branch must be main or an existing feat/* branch.")
        base = await self.request(
            "GET",
            f"/repos/{ALLOWED_REPOSITORY}/git/ref/heads/{quote(selected_base, safe='/')}",
        )
        await record_github_write("create_branch")
        created = await self.request(
            "POST",
            f"/repos/{ALLOWED_REPOSITORY}/git/refs",
            json={
                "ref": f"refs/heads/{branch_name}",
                "sha": base["object"]["sha"],
            },
        )
        return str({
            "branch": branch_name,
            "base": selected_base,
            "commit": created["object"]["sha"],
        })

    async def commit_file(
        self, branch_name: str, path: str, content: str, message: str
    ) -> str:
        if not self.settings.github_write_enabled:
            raise RuntimeError("GitHub write tools are disabled.")
        if not valid_ai_branch(branch_name):
            raise ValueError("Writes are allowed only on ai/* branches.")
        if not valid_write_path(path):
            raise ValueError(
                "This path is protected. Writes are limited to frontend/src, server, "
                "approved frontend/server/backend source and tests, services/nexus-ai/app, "
                "services/nexus-ai/tests, and docs. Infrastructure manifests, workflows, "
                "environment files, and SQL migrations are protected."
            )
        if len(content.encode("utf-8")) > 90_000:
            raise ValueError("File content exceeds the 90 KB tool limit.")
        if not message.strip() or len(message) > 120:
            raise ValueError("Commit message must contain 1-120 characters.")

        encoded = quote(path, safe="/")
        current = None
        try:
            current = await self.request(
                "GET",
                f"/repos/{ALLOWED_REPOSITORY}/contents/{encoded}",
                params={"ref": branch_name},
            )
        except RuntimeError as exc:
            if "HTTP 404" not in str(exc):
                raise

        payload = {
            "message": message,
            "content": base64.b64encode(content.encode("utf-8")).decode("ascii"),
            "branch": branch_name,
        }
        if current and current.get("sha"):
            payload["sha"] = current["sha"]
        await record_github_write("commit_file")
        response = await self.request(
            "PUT",
            f"/repos/{ALLOWED_REPOSITORY}/contents/{encoded}",
            json=payload,
        )
        commit = response.get("commit", {})
        return str({
            "path": path,
            "branch": branch_name,
            "commit": commit.get("sha"),
            "url": commit.get("html_url"),
        })

    async def open_pull_request(self, branch_name: str, title: str, body: str, base_branch: str | None = None) -> str:
        if not self.settings.github_write_enabled:
            raise RuntimeError("GitHub write tools are disabled.")
        if not valid_ai_branch(branch_name):
            raise ValueError("Pull requests may be opened only from ai/* branches.")
        if not title.strip() or len(title) > 200:
            raise ValueError("PR title must contain 1-200 characters.")
        if not body.strip() or len(body) > 12000:
            raise ValueError("PR body must contain 1-12000 characters.")
        selected_base = (base_branch or self.settings.github_base_branch).strip()
        if not valid_base_branch(selected_base):
            raise ValueError("PR base must be main or an existing feat/* branch.")
        await record_github_write("open_pull_request")
        response = await self.request(
            "POST",
            f"/repos/{ALLOWED_REPOSITORY}/pulls",
            json={
                "title": title,
                "head": branch_name,
                "base": selected_base,
                "body": body,
                "draft": True,
                "maintainer_can_modify": True,
            },
        )
        return str({
            "number": response.get("number"),
            "url": response.get("html_url"),
            "state": response.get("state"),
            "draft": response.get("draft"),
        })

    async def pull_request_status(self, number: int) -> str:
        if number < 1:
            raise ValueError("A valid PR number is required.")
        response = await self.request(
            "GET", f"/repos/{ALLOWED_REPOSITORY}/pulls/{number}"
        )
        sha = response.get("head", {}).get("sha")
        checks = await self.request(
            "GET",
            f"/repos/{ALLOWED_REPOSITORY}/commits/{sha}/check-runs",
            params={"per_page": 50},
        ) if sha else {"check_runs": []}
        return str({
            "number": response.get("number"),
            "url": response.get("html_url"),
            "state": response.get("state"),
            "draft": response.get("draft"),
            "head": response.get("head", {}).get("ref"),
            "head_sha": sha,
            "base": response.get("base", {}).get("ref"),
            "checks": [
                {"name": check.get("name"), "status": check.get("status"), "conclusion": check.get("conclusion")}
                for check in checks.get("check_runs", [])
            ],
        })


def build_github_tools(settings: Settings) -> list:
    if not settings.github_token or settings.github_repository != ALLOWED_REPOSITORY:
        return []

    client = GitHubClient(settings)

    @function_tool
    async def github_search_code(query: str) -> str:
        """Search code in the allowlisted ASTRIX Pocket Worlds GitHub repository."""
        return await client.search_code(query)

    @function_tool
    async def github_list_directory(path: str = "", ref: str = settings.github_base_branch) -> str:
        """List repository files or folders on a branch. Use this before reading unfamiliar areas."""
        return await client.list_directory(path, ref)

    @function_tool
    async def github_read_file(path: str, ref: str = settings.github_base_branch) -> str:
        """Read a UTF-8 source file from the allowlisted repository and selected branch."""
        return await client.read_file(path, ref)

    tools = [github_search_code, github_list_directory, github_read_file]

    if settings.github_write_enabled:
        @function_tool
        async def github_create_branch(
            branch_name: str, base_branch: str = settings.github_base_branch
        ) -> str:
            """Create an ai/<description> branch from main or an existing feat/* branch."""
            return await client.create_branch(branch_name, base_branch)

        @function_tool
        async def github_commit_file(
            branch_name: str, path: str, content: str, message: str
        ) -> str:
            """Create or update one allowed text source file on an existing ai/* branch."""
            return await client.commit_file(branch_name, path, content, message)

        @function_tool
        async def github_open_pull_request(
            branch_name: str, title: str, body: str,
            base_branch: str = settings.github_base_branch
        ) -> str:
            """Open a DRAFT PR from an ai/* branch to main or the selected feat/* branch. Never merges."""
            return await client.open_pull_request(branch_name, title, body, base_branch)

        tools.extend([
            github_create_branch,
            github_commit_file,
            github_open_pull_request,
        ])

    @function_tool
    async def github_pull_request_status(number: int) -> str:
        """Read a pull request and its GitHub Actions check status; does not merge or deploy."""
        return await client.pull_request_status(number)

    tools.append(github_pull_request_status)
    return tools
