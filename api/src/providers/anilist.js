const ENDPOINT = "https://graphql.anilist.co";
const SEARCH = `query ($search: String, $page: Int) {
  Page(page: $page, perPage: 20) {
    media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
      id idMal format episodes status season seasonYear averageScore genres
      title { romaji english native }
      description(asHtml: false)
      coverImage { large extraLarge }
      bannerImage
      startDate { year month day }
      studios(isMain: true) { nodes { name } }
    }
  }
}`;

export async function searchAnime(search, page = 1) {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: SEARCH, variables: { search, page } }),
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error(`AniList returned HTTP ${response.status}`);
  const json = await response.json();
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data.Page;
}

export async function animeDetails(id) {
  const query = `query ($id: Int) {
    Media(id: $id, type: ANIME) {
      id idMal format episodes status season seasonYear averageScore genres
      title { romaji english native }
      description(asHtml: false)
      coverImage { large extraLarge }
      bannerImage
      startDate { year month day }
      studios(isMain: true) { nodes { name } }
      relations { edges { relationType node { id format episodes title { romaji english } startDate { year month } } } }
    }
  }`;
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables: { id: Number(id) } }),
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error(`AniList returned HTTP ${response.status}`);
  const json = await response.json();
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data.Media;
}
