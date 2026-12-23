"""Puts an agent's OIKOS address and key into its Hermes .env, or takes them out again.

    agent_env.py noesis http://127.0.0.1:8000 < key
    agent_env.py noesis --remove

The key comes on standard input, so it is in no command line, and nothing here prints it.
"""

import os
import sys
import tempfile
from pathlib import Path

OURS = ("OIKOS_URL", "OIKOS_KEY")


def write_env(profile: Path, values: dict[str, str]) -> None:
    """Replaces only our two lines. The rest of the file, and who may read it, stays the same."""
    if not profile.is_dir():
        raise SystemExit(f"There is no agent at {profile}.")
    path = profile / ".env"
    before = path.read_text(encoding="utf-8") if path.exists() else ""
    kept = [line for line in before.splitlines() if line.split("=")[0].strip() not in OURS]
    text = "\n".join([*kept, *(f"{name}={value}" for name, value in values.items())]) + "\n"
    # Written beside it and moved over it, so a crash never leaves half a file. Private from the
    # first moment: mkstemp makes it 0600.
    handle, beside = tempfile.mkstemp(dir=profile, prefix=".env-")
    with os.fdopen(handle, "w", encoding="utf-8") as file:
        file.write(text)
    Path(beside).replace(path)


def main(arguments: list[str]) -> None:
    agent, address = arguments
    if not agent.isalnum():
        raise SystemExit(f"{agent} is not an agent's name.")
    values = {}
    if address != "--remove":
        key = sys.stdin.read().strip()
        if not key.startswith("oikos_"):
            raise SystemExit("No key arrived, so nothing was changed.")
        values = dict(zip(OURS, (address, key), strict=True))
    write_env(Path.home() / ".hermes" / "profiles" / agent, values)


if __name__ == "__main__":
    main(sys.argv[1:])
