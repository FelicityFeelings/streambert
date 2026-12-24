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
| GET | `/v1/sources` | Configured authorized source list |
| POST | `/v1/sources/resolve` | Resolve a configured authorized source |
| POST | `/v1/downloads/relay` | Relay a direct file from an allowlisted HTTPS host |
| GET | `/v1/subtitles/search?query=...` | OpenSubtitles search |
| POST | `/v1/subtitles/download-link` | Request an OpenSubtitles download link |

### Examples

```sh
curl -H "x-api-key: $API_KEY" "$BASE_URL/v1/search?query=Interstellar"
curl -H "x-api-key: $API_KEY" "$BASE_URL/v1/anime/search?query=Frieren"
curl -H "x-api-key: $API_KEY" "$BASE_URL/v1/subtitles/search?query=Interstellar&languages=en"
```

### Authorized source configuration

Set `AUTHORIZED_MEDIA_SOURCES` to a JSON array. Only configure sources for which you have permission to distribute or link to the media.

```json
[
  {
    "id": "my-licensed-catalog",
    "name": "My Licensed Catalog",
    "mediaTypes": ["movie", "tv"],
    "languages": ["en"],
    "urlTemplate": "https://media.example.com/watch/{id}?season={season}&episode={episode}"
  }
]
```

The API intentionally does not scrape or reverse-engineer third-party streaming sites. The download relay is restricted to HTTPS hostnames explicitly listed in `DOWNLOAD_ALLOWED_HOSTS`; it is not an arbitrary URL proxy.

## Security notes

- Use a strong API key and restrict CORS to your frontend origin in production.
- Add only trusted hosts to `DOWNLOAD_ALLOWED_HOSTS`.
- The download relay rejects redirects to prevent allowlist bypass.
- Keep provider credentials in Render environment variables, never in source control.
- Respect provider terms, copyright, and local law.

## License

This API is intended to ship with the GPL-3.0 Streambert fork. Keep derivative distributions open source under the applicable license.
