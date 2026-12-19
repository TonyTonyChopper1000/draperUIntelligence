"""YouTube uploads via the YouTube Data API v3 (free daily quota; needs YOUTUBE_API_KEY)."""
from __future__ import annotations

import os

from .http import get_json

API = "https://www.googleapis.com/youtube/v3"


def collect(channel_id: str, max_videos: int = 25) -> list[dict]:
    key = os.environ.get("YOUTUBE_API_KEY")
    if not key:
        return []
    ch = get_json(f"{API}/channels?part=contentDetails,statistics&id={channel_id}&key={key}")["items"][0]
    uploads = ch["contentDetails"]["relatedPlaylists"]["uploads"]
    subs = int(ch["statistics"].get("subscriberCount", 0) or 0)
    items = get_json(f"{API}/playlistItems?part=contentDetails,snippet&playlistId={uploads}&maxResults={max_videos}&key={key}")["items"]
    ids = ",".join(i["contentDetails"]["videoId"] for i in items)
    stats = {v["id"]: v["statistics"] for v in get_json(f"{API}/videos?part=statistics&id={ids}&key={key}")["items"]}
    out = []
    for i in items:
        vid = i["contentDetails"]["videoId"]
        s = stats.get(vid, {})
        views = int(s.get("viewCount", 0) or 0)
        likes = int(s.get("likeCount", 0) or 0) + int(s.get("commentCount", 0) or 0)
        out.append({
            "date": i["contentDetails"].get("videoPublishedAt", i["snippet"]["publishedAt"])[:10],
            "channel": "YouTube", "type": "Product update", "text": i["snippet"]["title"],
            "substance": None,  # rated by W2 (Claude Haiku 5.5); unrated posts count as 3
            "original": True, "engagement": round(100 * likes / views, 2) if views else 0.0,
            "followers": subs, "source": "youtube-data-api",
        })
    return out
