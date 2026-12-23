"""Hermes runs this before the scheduled job, from the scripts folder of Hygeia's profile. When no
meal waits, its last line says not to start the agent: looking every few minutes costs nothing."""

import os
import subprocess
import sys
from pathlib import Path

PROFILE = Path(__file__).resolve().parents[1]
COMMAND = PROFILE / "skills" / "productivity" / "oikos" / "scripts" / "oikos.py"
NOTHING = '{"wakeAgent": false}'


def keys() -> dict[str, str]:
    """Hermes keeps keys out of a script's environment, so these two are read from their file."""
    lines = (PROFILE / ".env").read_text().splitlines()
    pairs = (line.split("=", 1) for line in lines if line.startswith(("OIKOS_URL=", "OIKOS_KEY=")))
    return {name: value.strip().strip("\"'") for name, value in pairs}


def main() -> int:
    try:
        found = subprocess.run(  # noqa: S603  (our own command)
            [sys.executable, "-I", str(COMMAND), "waiting"],
            env={**os.environ, **keys()},
            capture_output=True,
            text=True,
            timeout=90,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        print(error, file=sys.stderr)
        print(NOTHING)
        return 0
    # OIKOS being away is no reason to wake anyone: the app says for itself when a meal is late.
    print(found.stderr, file=sys.stderr, end="")
    print(found.stdout if found.returncode == 0 else NOTHING, end="")
    return 0


if __name__ == "__main__":
    sys.exit(main())
