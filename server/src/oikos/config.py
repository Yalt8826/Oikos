"""Settings, read from the environment once when the server starts."""

import os
from dataclasses import dataclass
from pathlib import Path
from zoneinfo import ZoneInfo

REPO = Path(__file__).resolve().parents[3]
INDIA = ZoneInfo("Asia/Kolkata")


@dataclass(frozen=True)
class Settings:
    client_dir: Path
    data_dir: Path
    version: str = "dev"
    zone: ZoneInfo = INDIA

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            client_dir=Path(os.environ.get("OIKOS_CLIENT_DIR", REPO / "client" / "dist")),
            data_dir=Path(os.environ.get("OIKOS_DATA_DIR", REPO / "server" / "data")),
            version=os.environ.get("OIKOS_VERSION", "dev"),
            zone=ZoneInfo(os.environ.get("OIKOS_TIMEZONE", "Asia/Kolkata")),
        )

    @property
    def database(self) -> Path:
        return self.data_dir / "oikos.db"

    def prepare(self) -> None:
        self.data_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
