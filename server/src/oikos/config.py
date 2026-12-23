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
            data_dir=Path(os.environ.get("OIKOS_DATA_DIR", REPO / "local" / "data")),
            version=os.environ.get("OIKOS_VERSION", "dev"),
            zone=ZoneInfo(os.environ.get("OIKOS_TIMEZONE", "Asia/Kolkata")),
        )

    @property
    def database(self) -> Path:
        return self.data_dir / "oikos.db"

    @property
    def backup_dir(self) -> Path:
        return self.data_dir.parent / "backups"

    @property
    def photo_dir(self) -> Path:
        return self.data_dir.parent / "photos"

    @property
    def meal_flag(self) -> Path:
        """Made when a meal waits for an estimate. On olympus systemd starts Hygeia when it does."""
        return self.data_dir.parent / "wake" / "meal"

    @property
    def app_dir(self) -> Path:
        """The phone app to download, put here by deploy/app --publish."""
        return self.data_dir.parent / "app"

    def prepare(self) -> None:
        self.data_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
