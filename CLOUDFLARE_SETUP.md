# Cloudflare Persistent Matchmaking & TURN Setup (Step B)

`functions/api/mahjong-matchmake.ts` and `functions/api/turn-credentials.ts` work out of the box with graceful fallbacks in local development, and automatically upgrade when Cloudflare bindings/secrets are attached in production.

---

## 1. Persistent Matchmaking (Choose Option A or Option B)

### Option A (Recommended): Cloudflare Durable Objects (Strongly Consistent)
Each private room (`ROOM:<CODE>`) and quick-match queue (`QUICK:tonpuu` / `QUICK:hanchan`) is sharded to its own single-threaded Durable Object with automatic 15-minute idle cleanup.

1. Deploy the companion Durable Object worker once:
   ```sh
   npx wrangler deploy --config cloudflare/wrangler.toml
   ```
2. In your Cloudflare Pages project (**Settings → Bindings → Durable Object**), add:
   - **Variable name:** `MATCHMAKER_DO`
   - **Worker:** `mahjong-matchmaker`
   - **Class:** `MatchmakerDurableObject`

*(Or copy `wrangler.pages.example.toml` to `wrangler.toml` and uncomment the `[[durable_objects.bindings]]` block.)*

### Option B (Simplest): Cloudflare KV Namespace (Pages-only)
If you prefer zero companion workers:

1. Create a KV namespace:
   ```sh
   npx wrangler kv namespace create MATCHMAKE_KV
   ```
2. In your Cloudflare Pages project (**Settings → Bindings → KV namespace**), bind it as **`MATCHMAKE_KV`**.

---

## 2. WebRTC TURN Relay (Cloudflare Realtime TURN)

Without a TURN relay, players behind strict symmetric NATs or mobile carrier networks can fail to connect over PeerJS WebRTC.

1. In the Cloudflare Dashboard, go to **Realtime → TURN** and create a TURN Key (`TURN_KEY_ID` + `TURN_KEY_API_TOKEN`).
2. Add them to your Cloudflare Pages **Environment Variables / Secrets** (Production & Preview):
   - `TURN_KEY_ID` = `<your TURN key ID>`
   - `TURN_KEY_API_TOKEN` = `<your TURN API token>` (mark as **Encrypted / Secret**)
3. `functions/api/turn-credentials.ts` will mint 24-hour ICE/TURN credentials automatically for every PeerJS host and guest via `/api/turn-credentials`.
