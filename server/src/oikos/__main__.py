"""Commands for the server's owner. On olympus: ~/oikos/current/deploy/admin <command>"""

import argparse
import sys
from getpass import getpass

from . import auth
from .config import Settings
from .db import connect, migrate


def set_password(settings: Settings) -> None:
    name = input("Name to sign in with: ")
    password = getpass("New password: ")
    if getpass("Again: ") != password:
        raise ValueError("The two passwords are different.")
    db = connect(settings.database)
    try:
        auth.set_password(db, name, password)
    finally:
        db.close()
    print("Saved. Every phone and browser is signed out.")


COMMANDS = {"set-password": set_password}


def main() -> int:
    parser = argparse.ArgumentParser(prog="oikos", description="OIKOS server commands")
    parser.add_argument("command", choices=COMMANDS)
    command = parser.parse_args().command
    settings = Settings.from_env()
    settings.prepare()
    db = connect(settings.database)
    migrate(db)
    db.close()
    try:
        COMMANDS[command](settings)
    except (ValueError, EOFError, KeyboardInterrupt) as error:
        print(error or "Stopped. Nothing was changed.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
