"""Settings, read from the environment once when the server starts."""

import os
from dataclasses import dataclass
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]


@dataclass(frozen=True)
class Settings:
    client_dir: Path
    version: str

    @classmethod
    def from_env(cls) -> "Settings":
        client_dir = Path(os.environ.get("OIKOS_CLIENT_DIR", REPO / "client" / "dist"))
        return cls(client_dir=client_dir, version=os.environ.get("OIKOS_VERSION", "dev"))
