"""Commands for the server's owner. On olympus: ~/oikos/current/deploy/admin <command>"""

import argparse
import sys
from contextlib import closing
from datetime import UTC, datetime
from getpass import getpass
from pathlib import Path

from . import agent_keys, auth, backups
from .config import Settings
from .db import connect, migrate


def set_password(settings: Settings, _: argparse.Namespace) -> None:
    name = input("Name to sign in with: ")
    password = getpass("New password: ")
    if getpass("Again: ") != password:
        raise ValueError("The two passwords are different.")
    with closing(connect(settings.database)) as db:
        auth.set_password(db, name, password)
    print("Saved. Every phone and browser is signed out.")


def backup(settings: Settings, _: argparse.Namespace) -> None:
    target = settings.backup_dir / f"by-hand-{datetime.now(settings.zone):%Y%m%d-%H%M%S}.db"
    backups.back_up(settings, target)
    print(f"Saved {target}")


def restore(settings: Settings, given: argparse.Namespace) -> None:
    backups.check(given.file)
    print(f"This replaces every task, habit and login with the copy in {given.file.name}.")
    if input("Type yes to go on: ") != "yes":
        raise ValueError("Stopped. Nothing was changed.")
    replaced = backups.restore(settings, given.file, datetime.now(UTC))
    print(f"Done. What was there before is in {replaced}")


def add_key(settings: Settings, given: argparse.Namespace) -> None:
    with closing(connect(settings.database)) as db:
        key = agent_keys.add_key(db, given.agent, datetime.now(UTC))
    # Alone on standard output, so it can go straight into a file without being shown.
    print(
        f"The key for {given.agent}, shown this once. An older one stops working:", file=sys.stderr
    )
    print(key)


def revoke_key(settings: Settings, given: argparse.Namespace) -> None:
    with closing(connect(settings.database)) as db:
        agent_keys.revoke_key(db, given.agent, datetime.now(UTC))
    print(f"Revoked. {given.agent} can no longer read or change anything.")


def keys(settings: Settings, _: argparse.Namespace) -> None:
    with closing(connect(settings.database)) as db:
        listed = agent_keys.keys(db)
    for key in listed:
        used = f"last used {key['last_used_at']}" if key["last_used_at"] else "never used"
        ended = f", revoked {key['revoked_at']}" if key["revoked_at"] else ""
        print(f"{key['name']:<10} made {key['created_at']}, {used}{ended}")
    if not listed:
        print("No agent has a key.")


def main(arguments: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="admin", description="OIKOS server commands")
    commands = parser.add_subparsers(required=True, metavar="command")
    for name, run, about in (
        ("set-password", set_password, "choose the name and password to sign in with"),
        ("backup", backup, "make a copy of the database now"),
        ("restore", restore, "put a copy back"),
        ("add-key", add_key, "make the key an agent signs in with"),
        ("revoke-key", revoke_key, "cut an agent off"),
        ("keys", keys, "list the agents' keys"),
    ):
        command = commands.add_parser(name, help=about, description=about)
        command.set_defaults(run=run)
        if run is restore:
            command.add_argument("file", type=Path, help="a file from ~/oikos/backups")
        if run in (add_key, revoke_key):
            command.add_argument("agent", help="its name, like noesis")
    given = parser.parse_args(arguments)

    settings = Settings.from_env()
    settings.prepare()
    with closing(connect(settings.database)) as db:
        migrate(db)
    try:
        given.run(settings, given)
    except (ValueError, EOFError, KeyboardInterrupt) as error:
        print(str(error) or "Stopped. Nothing was changed.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
