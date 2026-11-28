"""Common interface for source extractors. Each extractor writes out/<source_id>.json."""
from __future__ import annotations

import time
from abc import ABC, abstractmethod
from pathlib import Path

from mezgebe import records
from mezgebe.fetch import Fetcher

OUT = Path(__file__).resolve().parents[1] / "out"


class Extractor(ABC):
    source_id: str

    def __init__(self, fetcher: Fetcher | None = None):
        self.fetcher = fetcher or Fetcher()

    @abstractmethod
    def extract(self) -> records.SourceFile:
        """Return records copied from the source. Never invent content."""

    def run(self) -> Path:
        sf = self.extract()
        sf.fetched_at = sf.fetched_at or time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        path = OUT / f"{self.source_id}.json"
        records.save(sf, path)
        records.load(path)  # validate what we wrote
        return path
