# Asset pipeline — `game-assets` MCP server

`asset_mcp.py` is a stdlib-only MCP server (registered in `/.mcp.json`) that
calls the official APIs directly:

| Tool | Source | What it does |
|---|---|---|
| `poly_search` / `poly_download` | Poly Pizza API v1.1 | Low-poly 3D models (`.glb`) → `assets/models/...` |
| `freesound_search` / `freesound_download` | Freesound APIv2 | Real recorded SFX (HQ preview `.ogg`) → `assets/audio/...` |

Every download is appended to `assets/CREDITS.md`. CC-BY assets **must** keep
that credit in the shipped game. Avoid `NonCommercial` and `Sampling+` licences.

## Keys

- `POLY_PIZZA_API_KEY` — https://poly.pizza/settings/api
- `FREESOUND_API_KEY` — https://freesound.org/apiv2/apply

In the Claude Code cloud environment "Game Studios (asset APIs)" both keys are
saved as network secrets and injected by the proxy, so no variable is needed.
On your own machine, export both before starting Claude Code.

## Batch download

```bash
python3 tools/asset-pipeline/asset_mcp.py fetch assets/asset-manifest.json
```

Downloads every model/sound listed in `assets/asset-manifest.json` that is not
on disk yet.

**Known limit:** `static.poly.pizza` (where the `.glb` files live) sits behind a
Cloudflare bot challenge that refuses cloud/datacenter IPs. Search works from
the cloud, but model files must be fetched from your own machine with the
command above.
