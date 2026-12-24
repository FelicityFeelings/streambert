# Streambert API

A Node.js REST API service alongside the Streambert Electron application. It exposes metadata, anime lookup, authorized source adapters, allowlisted direct-download relay, and subtitle search/download-link operations.

## Deploy on Render

1. Create a new **Blueprint** in Render and select this repository.
2. Render detects `api/render.yaml`.
3. Set `TMDB_ACCESS_TOKEN` and `OPENSUBTITLES_API_KEY` in the service environment.
4. Keep the generated `API_KEY` secret. Clients send it as `x-api-key`.
5. Deploy. Verify `/health`.

The service listens on `0.0.0.0:$PORT`.

## Local development

```sh
cd api
cp .env.example .env
# Fill in provider credentials, then:
npm install
npm run dev
```

Node.js 22.12+ is required.

## Endpoints

All `/v1` routes require `x-api-key` when `API_KEY` is configured.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/v1/search?query=...` | TMDB movie/TV/multi search |
| GET | `/v1/trending/:type?window=week` | Trending metadata |
| GET | `/v1/movies/:id` | Movie details, cast, videos, external IDs |
| GET | `/v1/tv/:id` | TV details, cast, external IDs |
| GET | `/v1/tv/:id/seasons/:season` | Season and episode details |
| GET | `/v1/anime/search?query=...` | AniList anime search |
| GET | `/v1/anime/:id` | AniList anime details and relations |
| GET | `/v1/sources` | List built-in Streambert player adapters |
| POST | `/v1/sources/resolve` | Generate a provider iframe URL for a movie, TV episode, or anime episode |
| POST | `/v1/downloads/relay` | Relay a direct file from an allowlisted HTTPS host |
| GET | `/v1/subtitles/search?query=...` | OpenSubtitles search |
| POST | `/v1/subtitles/download-link` | Request an OpenSubtitles download link |

### Examples

```sh
curl -H "x-api-key: $API_KEY" "$BASE_URL/v1/search?query=Interstellar"
curl -H "x-api-key: $API_KEY" "$BASE_URL/v1/anime/search?query=Frieren"
curl -H "x-api-key: $API_KEY" "$BASE_URL/v1/subtitles/search?query=Interstellar&languages=en"
```

### Built-in player sources

The API includes URL adapters for the same player choices used by Streambert:

- `vidfast`: TMDB movie and TV episode embeds.
- `vidrift`: TMDB movie/TV embeds and AniList anime episode embeds.
- `vidnest`: TMDB movie/TV embeds and AniList anime episode embeds.
- `vidsrc`: VSEmbed movie and TV episode embeds.
- `hianime`: opens the anime search site; it is marked `requiresSearch: true` because it does not use the same simple TMDB/AniList iframe URL pattern.

Resolve a movie:

```sh
curl -X POST "$BASE_URL/v1/sources/resolve" \
  -H "x-api-key: $API_KEY" -H "Content-Type: application/json" \
  -d '{"sourceId":"vidrift","mediaType":"movie","id":"27205"}'
```

Resolve a TV episode:

```sh
curl -X POST "$BASE_URL/v1/sources/resolve" \
  -H "x-api-key: $API_KEY" -H "Content-Type: application/json" \
  -d '{"sourceId":"vidfast","mediaType":"tv","id":"1399","season":1,"episode":1}'
```

Resolve an anime episode (AniList ID):

```sh
curl -X POST "$BASE_URL/v1/sources/resolve" \
  -H "x-api-key: $API_KEY" -H "Content-Type: application/json" \
  -d '{"sourceId":"vidnest","mediaType":"anime","id":"16498","episode":1,"language":"sub"}'
```

These endpoints generate iframe URLs only. They do not extract raw stream manifests, bypass provider controls, or guarantee a provider will have playable content. The API does not scrape or reverse-engineer provider internals. The download relay remains restricted to HTTPS hosts explicitly listed in `DOWNLOAD_ALLOWED_HOSTS`; it is not an arbitrary URL proxy.

## Security notes

- Use a strong API key and restrict CORS to your frontend origin in production.
- Add only trusted hosts to `DOWNLOAD_ALLOWED_HOSTS`.
- The download relay rejects redirects to prevent allowlist bypass.
- Keep provider credentials in Render environment variables, never in source control.
- Respect provider terms, copyright, and local law.

## License

This API is intended to ship with the GPL-3.0 Streambert fork. Keep derivative distributions open source under the applicable license.
