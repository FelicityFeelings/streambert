const sources = [
  {
    id: "vidfast",
    name: "VidFast",
    mediaTypes: ["movie", "tv"],
    idType: "tmdb",
    build: ({ mediaType, id, season, episode }) =>
      mediaType === "movie"
        ? `https://player.vidfast.vc/movie/${encodeURIComponent(id)}`
        : `https://player.vidfast.vc/tv/${encodeURIComponent(id)}/${season}/${episode}`
  },
  {
    id: "vidrift",
    name: "VidRift",
    mediaTypes: ["movie", "tv", "anime"],
    idType: "tmdb-or-anilist",
    build: ({ mediaType, id, season, episode, language }) => {
      if (mediaType === "movie") return `https://embed.vidrift.net/embed/movie/${encodeURIComponent(id)}`;
      if (mediaType === "tv") return `https://embed.vidrift.net/embed/tv/${encodeURIComponent(id)}/${season}/${episode}`;
      const url = new URL(`https://embed.vidrift.net/embed/anilist/${encodeURIComponent(id)}/${episode}`);
      if (language === "dub") url.searchParams.set("dub", "1");
      return url.toString();
    }
  },
  {
    id: "vidnest",
    name: "VidNest",
    mediaTypes: ["movie", "tv", "anime"],
    idType: "tmdb-or-anilist",
    build: ({ mediaType, id, season, episode, language }) => {
      if (mediaType === "movie") return `https://vidnest.fun/movie/${encodeURIComponent(id)}`;
      if (mediaType === "tv") return `https://vidnest.fun/tv/${encodeURIComponent(id)}/${season}/${episode}`;
      return `https://vidnest.fun/anime/${encodeURIComponent(id)}/${episode}/${language}`;
    }
  },
  {
    id: "vidsrc",
    name: "VidSrc (VSEmbed)",
    mediaTypes: ["movie", "tv"],
    idType: "tmdb",
    build: ({ mediaType, id, season, episode }) =>
      mediaType === "movie"
        ? `https://vsembed.su/embed/movie/${encodeURIComponent(id)}`
        : `https://vsembed.su/embed/tv/${encodeURIComponent(id)}/${season}/${episode}`
  },
  {
    id: "hianime",
    name: "HiAnime",
    mediaTypes: ["anime"],
    idType: "search",
    searchOnly: true,
    build: () => "https://hianime.at"
  }
];

export function listSources() {
  return sources.map(({ id, name, mediaTypes, idType, searchOnly = false }) => ({
    id, name, mediaTypes, idType, searchOnly, mode: "iframe"
  }));
}

export function resolveSource(input) {
  const source = sources.find(item => item.id === input.sourceId);
  if (!source || !source.mediaTypes.includes(input.mediaType)) return null;
  if (source.searchOnly) {
    return {
      source: source.id,
      name: source.name,
      url: source.build(input),
      mode: "search",
      requiresSearch: true,
      message: "HiAnime is a search-driven anime site; this endpoint opens its site rather than resolving an episode stream."
    };
  }
  if (input.mediaType === "tv" && (!input.season || !input.episode)) {
    const error = new Error("season and episode are required for TV sources");
    error.status = 400;
    throw error;
  }
  if (input.mediaType === "anime" && (!input.episode || !["sub", "dub"].includes(input.language))) {
    const error = new Error("anime sources require episode and language ('sub' or 'dub')");
    error.status = 400;
    throw error;
  }
  const url = source.build(input);
  return {
    source: source.id,
    name: source.name,
    url,
    mode: "iframe",
    rightsNotice: "Provider embed URL only. Playback, availability, ads, and provider terms are controlled by the provider."
  };
}
