#!/usr/bin/env python3
"""Free-asset MCP server: Poly Pizza (3D models) + Freesound (sound effects).

Stdlib only, stdio JSON-RPC (MCP protocol 2024-11-05). Talks to the official
APIs directly:
  - Poly Pizza  https://api.poly.pizza/v1.1   header  x-auth-token: <key>
  - Freesound   https://freesound.org/apiv2   header  Authorization: Token <key>

Keys come from POLY_PIZZA_API_KEY / FREESOUND_API_KEY. In a Claude Code cloud
environment whose network proxy injects the keys, any placeholder works.

Every download is recorded in assets/CREDITS.md (licence + attribution), since
most Poly Pizza and many Freesound assets are CC-BY and require credit.
"""
from __future__ import annotations

import json
import os
import re
import sys
import urllib.parse
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path

POLY_API = "https://api.poly.pizza/v1.1"
FS_API = "https://freesound.org/apiv2"
ROOT = Path(os.environ.get("ASSET_ROOT", Path(__file__).resolve().parents[2]))
ASSETS = ROOT / "assets"
CREDITS = ASSETS / "CREDITS.md"
USER_AGENT = "game-asset-mcp/1.0"


# --------------------------------------------------------------------- http --
def _get(url: str, headers: dict[str, str] | None = None) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def _poly_headers() -> dict[str, str]:
    return {"x-auth-token": os.environ.get("POLY_PIZZA_API_KEY", "proxy-injected")}


def _fs_headers() -> dict[str, str]:
    return {"Authorization": "Token " + os.environ.get("FREESOUND_API_KEY", "proxy-injected")}


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")[:60] or "asset"


def _safe_dest(subdir: str, filename: str) -> Path:
    """Resolve a destination inside assets/ only."""
    dest = (ASSETS / subdir / filename).resolve()
    if ASSETS.resolve() not in dest.parents:
        raise ValueError(f"destination escapes assets/: {subdir}/{filename}")
    dest.parent.mkdir(parents=True, exist_ok=True)
    return dest


def _credit(line: str) -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)
    if not CREDITS.exists():
        CREDITS.write_text(
            "# Third-party asset credits\n\n"
            "Auto-maintained by `tools/asset-pipeline/asset_mcp.py`. "
            "CC-BY assets require this attribution to ship.\n\n"
            "| File | Source | Author | Licence | Added |\n|---|---|---|---|---|\n",
            encoding="utf-8",
        )
    CREDITS.open("a", encoding="utf-8").write(line + "\n")


# -------------------------------------------------------------------- tools --
def poly_search(query: str, limit: int = 10, licence: str | None = None) -> list[dict]:
    """licence: None (any), 'CC0' or 'CC-BY' -- filters client-side."""
    url = f"{POLY_API}/search/{urllib.parse.quote(query)}?Limit={int(limit)}"
    data = json.loads(_get(url, _poly_headers()))
    out = []
    for r in data.get("results", []):
        if licence and not str(r.get("Licence", "")).upper().startswith(licence.upper()):
            continue
        out.append({
            "id": r["ID"], "title": r["Title"], "creator": r["Creator"]["Username"],
            "licence": r["Licence"], "tris": r.get("Tri Count"), "category": r.get("Category"),
            "thumbnail": r.get("Thumbnail"), "page": f"https://poly.pizza/m/{r['ID']}",
        })
    return out


def poly_download(model_id: str, subdir: str = "models", name: str | None = None) -> dict:
    r = json.loads(_get(f"{POLY_API}/model/{urllib.parse.quote(model_id)}", _poly_headers()))
    dest = _safe_dest(subdir, f"{_slug(name or r['Title'])}.glb")
    try:
        blob = _get(r["Download"])
    except urllib.error.HTTPError as e:
        if e.code == 403:
            raise RuntimeError(
                "static.poly.pizza refused the file (Cloudflare bot challenge; it blocks most "
                "cloud/datacenter IPs). Run this on your own machine instead: "
                "python3 tools/asset-pipeline/asset_mcp.py fetch assets/asset-manifest.json "
                f"-- or download by hand: {r['Download']}") from e
        raise
    dest.write_bytes(blob)
    rel = dest.relative_to(ROOT).as_posix()
    _credit(f"| `{rel}` | [Poly Pizza {model_id}](https://poly.pizza/m/{model_id}) | "
            f"{r['Creator']['Username']} | {r['Licence']} | {date.today()} |")
    return {"path": rel, "bytes": dest.stat().st_size, "licence": r["Licence"],
            "attribution": r.get("Attribution")}


def freesound_search(query: str, limit: int = 10, licence: str | None = None,
                     max_duration: float | None = None) -> list[dict]:
    """licence: None, 'Creative Commons 0', 'Attribution', ... (Freesound names)."""
    filt = []
    if licence:
        filt.append(f'license:"{licence}"')
    if max_duration:
        filt.append(f"duration:[0 TO {float(max_duration)}]")
    params = {
        "query": query, "page_size": int(limit), "sort": "score",
        "fields": "id,name,username,license,duration,avg_rating,num_downloads,url,previews",
    }
    if filt:
        params["filter"] = " ".join(filt)
    data = json.loads(_get(f"{FS_API}/search/text/?{urllib.parse.urlencode(params)}", _fs_headers()))
    return [{
        "id": s["id"], "name": s["name"], "user": s["username"], "licence": s["license"],
        "duration": round(s["duration"], 2), "rating": s.get("avg_rating"),
        "downloads": s.get("num_downloads"), "page": s["url"],
    } for s in data.get("results", [])]


def freesound_download(sound_id: int, subdir: str = "audio/sfx", name: str | None = None,
                       fmt: str = "ogg") -> dict:
    """Downloads the HQ preview (ogg ~192k / mp3 ~128k). Originals need OAuth2."""
    s = json.loads(_get(f"{FS_API}/sounds/{int(sound_id)}/?fields=id,name,username,license,url,previews",
                        _fs_headers()))
    fmt = "mp3" if fmt == "mp3" else "ogg"
    dest = _safe_dest(subdir, f"{_slug(name or s['name'])}.{fmt}")
    dest.write_bytes(_get(s["previews"][f"preview-hq-{fmt}"]))
    rel = dest.relative_to(ROOT).as_posix()
    _credit(f"| `{rel}` | [Freesound {sound_id}]({s['url']}) | {s['username']} | {s['license']} | {date.today()} |")
    return {"path": rel, "bytes": dest.stat().st_size, "licence": s["license"],
            "attribution": f"\"{s['name']}\" by {s['username']} ({s['url']}), {s['license']}"}


TOOLS = {
    "poly_search": (poly_search, "Search Poly Pizza for free low-poly 3D models (GLB).", {
        "query": {"type": "string"}, "limit": {"type": "integer", "default": 10},
        "licence": {"type": "string", "description": "Optional filter: CC0 or CC-BY"}}, ["query"]),
    "poly_download": (poly_download, "Download a Poly Pizza model (.glb) into assets/<subdir> and record credits.", {
        "model_id": {"type": "string"}, "subdir": {"type": "string", "default": "models"},
        "name": {"type": "string", "description": "Optional file base name"}}, ["model_id"]),
    "freesound_search": (freesound_search, "Search Freesound for real recorded sound effects.", {
        "query": {"type": "string"}, "limit": {"type": "integer", "default": 10},
        "licence": {"type": "string", "description": "Optional: 'Creative Commons 0' or 'Attribution'"},
        "max_duration": {"type": "number", "description": "Max length in seconds"}}, ["query"]),
    "freesound_download": (freesound_download, "Download a Freesound HQ preview into assets/<subdir> and record credits.", {
        "sound_id": {"type": "integer"}, "subdir": {"type": "string", "default": "audio/sfx"},
        "name": {"type": "string"}, "fmt": {"type": "string", "enum": ["ogg", "mp3"], "default": "ogg"}},
        ["sound_id"]),
}


# ---------------------------------------------------------------- mcp stdio --
def _handle(msg: dict) -> dict | None:
    method, mid = msg.get("method"), msg.get("id")
    if mid is None:
        return None  # notification
    if method == "initialize":
        result = {"protocolVersion": msg.get("params", {}).get("protocolVersion", "2024-11-05"),
                  "capabilities": {"tools": {}},
                  "serverInfo": {"name": "game-assets", "version": "1.0.0"}}
    elif method == "tools/list":
        result = {"tools": [{"name": n, "description": d,
                             "inputSchema": {"type": "object", "properties": p, "required": req}}
                            for n, (_, d, p, req) in TOOLS.items()]}
    elif method == "tools/call":
        name = msg["params"]["name"]
        try:
            out = TOOLS[name][0](**msg["params"].get("arguments", {}))
            result = {"content": [{"type": "text", "text": json.dumps(out, ensure_ascii=False, indent=1)}]}
        except Exception as e:  # report to the model, keep the server alive
            result = {"isError": True, "content": [{"type": "text", "text": f"{type(e).__name__}: {e}"}]}
    elif method == "ping":
        result = {}
    else:
        return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": f"unknown method {method}"}}
    return {"jsonrpc": "2.0", "id": mid, "result": result}


def fetch_manifest(manifest: str) -> None:
    """CLI: download every entry of a manifest not yet on disk."""
    data = json.loads(Path(manifest).read_text(encoding="utf-8"))
    for m in data.get("models", []):
        target = ASSETS / m["subdir"] / f"{m['name']}.glb"
        if target.exists():
            print("skip ", target.relative_to(ROOT)); continue
        print("model", poly_download(m["id"], m["subdir"], m["name"])["path"])
    for s in data.get("sounds", []):
        target = ASSETS / s["subdir"] / f"{s['name']}.ogg"
        if target.exists():
            print("skip ", target.relative_to(ROOT)); continue
        print("sound", freesound_download(s["id"], s["subdir"], s["name"])["path"])


def main() -> None:
    if len(sys.argv) == 3 and sys.argv[1] == "fetch":
        fetch_manifest(sys.argv[2]); return
    for line in sys.stdin:
        if not line.strip():
            continue
        reply = _handle(json.loads(line))
        if reply is not None:
            sys.stdout.write(json.dumps(reply) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()
