"""Polite HTTP fetcher: robots.txt-aware, ≥2 s between requests per host, disk-cached forever.

Every URL is fetched at most once; later calls read pipeline/raw/cache/. Use refresh=True to refetch.
"""
from __future__ import annotations

import hashlib
import json
import time
import urllib.robotparser
from pathlib import Path
from urllib.parse import urlparse

import requests

USER_AGENT = "MezgebePipeline/0.1 (offline educational dictionary build)"
MIN_INTERVAL_S = 2.0
RETRIES = 4
CACHE_DIR = Path(__file__).resolve().parents[1] / "raw" / "cache"


class RobotsDisallowed(Exception):
    pass


class Fetcher:
    def __init__(self, cache_dir: Path = CACHE_DIR, min_interval: float = MIN_INTERVAL_S):
        self.cache_dir = cache_dir
        self.min_interval = max(min_interval, MIN_INTERVAL_S)
        self.session = requests.Session()
        self.session.headers["User-Agent"] = USER_AGENT
        self._robots: dict[str, urllib.robotparser.RobotFileParser] = {}
        self._last: dict[str, float] = {}

    def _paths(self, url: str) -> tuple[Path, Path]:
        h = hashlib.sha1(url.encode("utf-8")).hexdigest()
        d = self.cache_dir / h[:2]
        return d / f"{h}.body", d / f"{h}.json"

    def _wait(self, host: str) -> None:
        elapsed = time.monotonic() - self._last.get(host, 0.0)
        if elapsed < self.min_interval:
            time.sleep(self.min_interval - elapsed)
        self._last[host] = time.monotonic()

    def allowed(self, url: str) -> bool:
        p = urlparse(url)
        base = f"{p.scheme}://{p.netloc}"
        if base not in self._robots:
            rp = urllib.robotparser.RobotFileParser()
            self._wait(p.netloc)
            try:
                r = self.session.get(base + "/robots.txt", timeout=30)
                rp.parse(r.text.splitlines() if r.status_code == 200 else [])
            except requests.RequestException:
                rp.parse([])  # unreachable robots.txt: treat as no rules, but still rate-limited
            self._robots[base] = rp
            if (d := rp.crawl_delay(USER_AGENT)) and float(d) > self.min_interval:
                self.min_interval = float(d)
        return self._robots[base].can_fetch(USER_AGENT, url)

    def _get_with_retry(self, url: str, headers: dict | None, attempts: int = RETRIES) -> requests.Response:
        """Retry connection errors, timeouts and 429/5xx with growing pauses (never faster than min_interval)."""
        host = urlparse(url).netloc
        for i in range(attempts):
            self._wait(host)
            try:
                r = self.session.get(url, timeout=60, headers=headers)
                if r.status_code == 429 or r.status_code >= 500:
                    raise requests.HTTPError(f"{r.status_code} for {url}", response=r)
                r.raise_for_status()
                return r
            except (requests.ConnectionError, requests.Timeout, requests.HTTPError) as e:
                resp = getattr(e, "response", None)
                if resp is not None and resp.status_code < 500 and resp.status_code != 429:
                    raise  # 4xx other than 429: retrying won't help
                if i == attempts - 1:
                    raise
                time.sleep(5 * (i + 1))
        raise AssertionError("unreachable")

    def get(self, url: str, refresh: bool = False, headers: dict | None = None) -> bytes:
        body_p, meta_p = self._paths(url + ("|" + json.dumps(headers, sort_keys=True) if headers else ""))
        if body_p.exists() and not refresh:
            return body_p.read_bytes()
        if not self.allowed(url):
            raise RobotsDisallowed(url)
        r = self._get_with_retry(url, headers)
        body_p.parent.mkdir(parents=True, exist_ok=True)
        body_p.write_bytes(r.content)
        meta_p.write_text(json.dumps({
            "url": url, "status": r.status_code, "content_type": r.headers.get("Content-Type"),
            "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }), encoding="utf-8")
        return r.content

    def get_text(self, url: str, refresh: bool = False, headers: dict | None = None) -> str:
        return self.get(url, refresh, headers).decode("utf-8", errors="replace")
