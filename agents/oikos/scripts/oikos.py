#!/usr/bin/env python3
"""Read and change what is in OIKOS. Needs OIKOS_URL and OIKOS_KEY; Python's own library only."""

import argparse
import calendar
import json
import os
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import UTC, date, datetime, timedelta
from email.message import Message
from pathlib import Path

WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
KINDS = {  # what /api/state calls them, their name in words, and where they are changed
    "events": ("event", "/events"),
    "activities": ("activity", "/activities"),
    "tasks": ("task", "/tasks"),
    "subtasks": ("subtask", "/subtasks"),
    "habits": ("habit", "/habits"),
    "sessions": ("session", "/sessions"),
    "notes": ("note on a task", "/task-notes"),
    "notebook": ("note", "/notes"),
    "meals": ("meal", "/meals"),
    "planned_meals": ("planned meal", "/planned-meals"),
    "quotes": ("quote", "/quotes"),
}
DID = ("watched", "played", "trained", "other")  # the kinds of activities
TRIES = 3


class Problem(Exception):
    """The message is for the agent to read."""


# --- Asking the server


class _NoRedirects(urllib.request.HTTPRedirectHandler):
    """Following one would send the key along to wherever it points."""

    def redirect_request(self, *_):
        return None


_open = urllib.request.build_opener(_NoRedirects).open


def ask(method: str, path: str, body: dict | None = None) -> tuple[object, str]:
    """The answer, and the id of the change it made."""
    answer, headers = _send(method, path, body)
    return json.loads(answer), headers.get("Oikos-Change", "")


def fetch(path: str) -> bytes:
    return _send("GET", path)[0]


def _send(method: str, path: str, body: dict | None = None) -> tuple[bytes, Message]:
    """Safe to repeat: new rows carry their own id."""
    url, key = os.environ.get("OIKOS_URL", "").rstrip("/"), os.environ.get("OIKOS_KEY", "")
    if not url or not key:
        raise Problem("OIKOS_URL and OIKOS_KEY are not set. Load the oikos skill, then try again.")
    host = urllib.parse.urlsplit(url)
    here = host.scheme == "http" and host.hostname in ("127.0.0.1", "localhost")
    if host.scheme != "https" and not here:
        raise Problem("OIKOS_URL must start with https://, or the key could be read on the way.")
    request = urllib.request.Request(  # noqa: S310  (checked just above)
        f"{url}/api{path}",
        method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "User-Agent": "oikos-agent/1",  # Cloudflare turns Python's own away
        },
    )
    for left in reversed(range(TRIES)):
        try:
            with _open(request, timeout=20) as answer:
                return answer.read(), answer.headers
        except urllib.error.HTTPError as error:
            if error.code < 500:
                raise Problem(_why(error)) from None
            trouble = f"it answered {error.code}"
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            trouble = str(getattr(error, "reason", error))
        if left:
            time.sleep(1)
    raise Problem(f"OIKOS cannot be reached ({trouble}). Nothing was saved. Tell the user.")


def _why(error: urllib.error.HTTPError) -> str:
    try:
        detail = json.load(error)["detail"]
    except (ValueError, KeyError, TypeError):
        return f"OIKOS said no ({error.code})."
    if isinstance(detail, str):
        return detail
    return "; ".join(f"{each['loc'][-1]}: {each['msg']}" for each in detail)


def change(method: str, path: str, body: dict | None = None) -> None:
    """Makes a change and says what it did, in the words the app shows."""
    _, change_id = ask(method, path, body)
    made = next((c for c in ask("GET", "/changes?most=50")[0] if c["id"] == change_id), None)
    if made is None:
        print("Nothing was changed, it is already like that.")
    else:
        print(f"{made['what']}. To take it back: undo {change_id[:12]}")


# --- Finding rows and days


class Data:
    """Everything the app has, with the short ids that are printed."""

    def __init__(self) -> None:
        self.state = ask("GET", "/state")[0]
        self.today = date.fromisoformat(self.state["day"])
        self.kind = {row["id"]: kind for kind in KINDS for row in self.state[kind]}

    def short(self, row_id: str) -> str:
        length = 8
        while any(i != row_id and i.startswith(row_id[:length]) for i in self.kind):
            length += 1
        return row_id[:length]

    def find(self, given: str, *kinds: str) -> dict:
        wanted = [i for i in self.kind if self.kind[i] in kinds and i.startswith(given)]
        exact = [i for i in wanted if i == given]
        named = " or ".join(KINDS[kind][0] for kind in kinds)
        if not wanted or len(given) < 6:
            raise Problem(f"No {named} has the id {given}. Look it up first, do not guess.")
        if len(wanted) > 1 and not exact:
            raise Problem(f"More than one {named} starts with {given}. Give the whole id.")
        row_id = (exact or wanted)[0]
        return next(row for row in self.state[self.kind[row_id]] if row["id"] == row_id)

    def subtask(self, given: str | None, task: dict) -> dict:
        """What to send for --subtask: nothing if it was left out."""
        if given is None:
            return {}
        if given == "nothing":
            return {"subtask_id": None}
        found = self.find(given, "subtasks")
        if found["task_id"] != task["id"]:
            raise Problem("That subtask belongs to another task.")
        return {"subtask_id": found["id"]}

    def step(self, row: dict) -> str:
        """The subtask a session or note was for, in words."""
        names = {each["id"]: each["name"] for each in self.state["subtasks"]}
        name = names.get(row["subtask_id"])
        return f"for {name}" if name else ""

    def day(self, given: str | None, *, coming: bool = False) -> date:
        """A day by name or date. Which one is today, the server knows."""
        text = (given or "today").lower()
        steps = {"yesterday": -1, "today": 0, "tomorrow": 1}
        if text in steps:
            return self.today + timedelta(days=steps[text])
        weekday = _weekday(text)
        if coming and weekday is not None:
            return self.today + timedelta(days=(weekday - self.today.weekday() - 1) % 7 + 1)
        try:
            return date.fromisoformat(text)
        except ValueError:
            names = "today, tomorrow, yesterday" + (", a weekday" if coming else "")
            raise Problem(f"{given} is not a day. Use {names} or 2026-12-31.") from None


def _weekday(text: str) -> int | None:
    found = [i for i, name in enumerate(WEEKDAYS) if len(text) >= 3 and name.startswith(text)]
    return found[0] if found else None


def repeat(text: str) -> str:
    """'day', 'weekdays' or 'mon,wed,fri' as the digits the server keeps, Monday 0."""
    if text.lower() in ("day", "days", "daily"):
        return "0123456"
    if text.lower() == "weekdays":
        return "01234"
    days = [_weekday(part.strip().lower()) for part in text.split(",")]
    if None in days:
        raise Problem(f"{text} is not a repeat. Use day, weekdays, or days like mon,wed,fri.")
    return "".join(str(day) for day in sorted(set(days)))


def _every(text: str) -> str:
    """An event can also come round by month or year, on the date of its first day."""
    known = {"month": "month", "monthly": "month", "year": "year", "yearly": "year"}
    return known.get(text.lower()) or repeat(text)


def _ahead(text: str) -> int | None:
    """'10', '10m', '1h' or '2d' as minutes; None for 'never'."""
    if text == "never":
        return None
    number, unit = (text, "m") if text.isdecimal() else (text[:-1], text[-1:])
    if not number.isdecimal() or unit not in "mhd":
        raise Problem(f"{text} is not a reminder. Use 10m, 1h, 1d or never.")
    return int(number) * {"m": 1, "h": 60, "d": 24 * 60}[unit]


def _born_on(text: str) -> tuple[str, int | None]:
    """The first day of a birthday, and its year: '1999-03-14', or '03-14' when nobody knows it."""
    known = len(text) > 5
    try:
        # A leap year, so 29 February is a day too.
        day = date.fromisoformat(text if known else f"2024-{text}")
    except ValueError:
        raise Problem(f"{text} is not a birthday. Use 1999-03-14, or 03-14.") from None
    return day.isoformat(), day.year if known else None


def words(given: list[str]) -> str:
    """The text as given, or from standard input for a single '-'."""
    return sys.stdin.read() if given == ["-"] else " ".join(given)


# --- Showing


def _date(day: date) -> str:
    return f"{WEEKDAYS[day.weekday()].capitalize()} {day.day} {day:%B %Y}"


def _repeats(days: str) -> str:
    if not days:
        return ""
    if days == "0123456":
        return "every day"
    if days in ("month", "year"):
        return f"every {days}"
    return "every " + ", ".join(WEEKDAYS[int(day)][:3].capitalize() for day in days)


def _planned(task: dict) -> str:
    return f"{task['starts_at']}-{task['ends_at']}" if task["starts_at"] else ""


def _falls_on(event: dict, day: date) -> bool:
    if event["repeat_days"] is None:
        return event["day"] <= str(day) <= event["last_day"]
    begun, over = event["day"] <= str(day), event["until"] and event["until"] < str(day)
    if not begun or over or str(day) in (event["skip"] or ""):
        return False
    first, repeats = date.fromisoformat(event["day"]), event["repeat_days"]
    if repeats not in ("month", "year"):
        return str(day.weekday()) in repeats
    last = calendar.monthrange(day.year, day.month)[1]
    return day.day == min(first.day, last) and (repeats == "month" or day.month == first.month)


def _event_line(data: Data, event: dict) -> str:
    hours = f"{event['starts_at']}-{event['ends_at']}" if event["starts_at"] else "all day"
    if event["kind"] == "reminder":
        hours = event["starts_at"]
    kind = "" if event["kind"] == "event" else event["kind"]
    born = f"born {event['born']}" if event["born"] else ""
    several = event["last_day"] > event["day"]
    until = f" until {event['until']}" if event["until"] else ""
    when = _repeats(event["repeat_days"]) + until if event["repeat_days"] else ""
    if several:
        when = f"{event['day']} to {event['last_day']}"
    place = f"at {event['place']}" if event["place"] else ""
    if kind == "birthday":
        when = f"every year on {event['day'][5:]}"
    notes = f"notes: {event['notes']}" if event["notes"] else ""
    about = (event["title"], kind, born, place, event["label"], when, _reminder(event), notes)
    return _line("-", hours, *about, _by(event), data.short(event["id"]))


def _reminder(event: dict) -> str:
    """'reminder 10 min before', 'reminder 1 day before 09:00' for whole days"""
    minutes, starts = event["remind"], "" if event["starts_at"] else " 09:00"
    if minutes is None or event["kind"] == "reminder":
        return ""
    if minutes == 0:
        return f"reminder at{starts or ' its start'}"
    size, one = next((n, w) for n, w in ((1440, "d"), (60, "h"), (1, "min")) if minutes % n == 0)
    return f"reminder {minutes // size} {one} before{starts}"


def _by(row: dict) -> str:
    return f"by {row['actor'].removeprefix('agent:').replace('human', 'user')}"


def _spell(minutes: int) -> str:
    return f"{minutes // 60} h {minutes % 60} min" if minutes >= 60 else f"{minutes} min"


def _clock(moment: str) -> str:
    return f"{datetime.fromisoformat(moment).astimezone():%H:%M}"


def _line(mark: str, *parts: str) -> str:
    return f"{mark} " + " | ".join(part for part in parts if part)


def _box(done: bool) -> str:
    return "[x]" if done else "[ ]"


def _session_line(data: Data, row: dict, *about: str) -> str:
    end = _clock(row["ended_at"]) if row["ended_at"] else "running"
    span = f"{_clock(row['started_at'])}-{end}"
    rounds = f"{row['rounds']} rounds" if row.get("rounds", 1) > 1 else ""
    note = f"note: {row['note']}" if row["note"] else ""
    return _line("-", span, *about, rounds, note, _by(row), data.short(row["id"]))


def _joined(rows: list[dict]) -> list[dict]:
    """The rounds of a pomodoro as the one session they are. The state has a row for each."""
    sessions: dict[str, list[dict]] = {}
    for row in rows:
        sessions.setdefault(row["first_id"] or row["id"], []).append(row)
    return [
        {
            **rounds[0],
            "id": first,
            "ended_at": None if running else max(each["ended_at"] for each in rounds),
            "note": "\n".join(each["note"] for each in rounds if each["note"]),
            "rounds": len(rounds),
        }
        for first, rounds in sessions.items()
        for running in [any(each["ended_at"] is None for each in rounds)]
    ]


def show_day(given: argparse.Namespace) -> None:
    data = Data()
    day = data.day(getattr(given, "day", None))
    found = ask("GET", f"/summary?day={day}")[0]
    print(_date(day) + (" (today)" if day == data.today else ""))
    if found.get("ended_at"):
        at = f"{datetime.fromisoformat(found['ended_at']).astimezone():%H:%M}"
        print(f"Ended by hand at {at}, when work stopped")

    if found["events"]:
        print("\nEvents")
        for event in found["events"]:
            print(_event_line(data, event))
    if found["activities"]:
        print(f"\nActivities{_in_all(found['activities'])}")
        for activity in found["activities"]:
            print(_activity_line(data, activity))
    done = sum(task["done"] for task in found["tasks"])
    print(f"\nTasks, {done} of {len(found['tasks'])} done")
    for task in found["tasks"]:
        when = " ".join(filter(None, (_repeats(task["repeat_days"] or ""), _planned(task))))
        late = f"since {task['due']}" if task["carried_over"] else ""
        about = (task["subject"], when, late, _steps(task["subtasks"]), _by(task))
        print(_line(_box(task["done"]), *about, data.short(task["id"])))
    print("\nHabits")
    for habit in found["habits"]:
        week = f"{habit['this_week']} of {habit['per_week']} this week"
        about = (habit["name"], week, _repeats(habit["repeat_days"] or ""), _by(habit))
        print(_line(_box(habit["done"]), *about, data.short(habit["id"])))
    if found["sessions"]:
        print(f"\nSessions, {_spell(sum(s['minutes'] for s in found['sessions']))}")
        for row in found["sessions"]:
            step = f"for {row['subtask']}" if row["subtask"] else ""
            print(_session_line(data, row, row["subject"], step, _spell(row["minutes"])))
    if found["meals"]:
        print(f"\nMeals, {_eaten(found['meals'])}")
        for meal in found["meals"]:
            print(_meal_line(data, meal))
    if found["planned_meals"]:
        print("\nMeals planned, not eaten yet")
        for plan in found["planned_meals"]:
            print(_plan_line(data, plan))
    if found["notes"] or found["notebook"]:
        print("\nNotes")
        for note in found["notes"]:
            step = f"for {note['subtask']}" if note["subtask"] else ""
            about = (note["subject"], step, note["text"], _by(note))
            print(_line("-", *about, data.short(note["id"])))
        for page in found["notebook"]:
            print(_line("-", *_page_parts(data, page)))


def _page_parts(data: Data, page: dict) -> tuple[str, ...]:
    photo = "has a photo" if page["photo"] else ""
    tags = f"tags: {', '.join(page['tags'])}" if page["tags"] else ""
    return page["text"], photo, tags, _by(page), data.short(page["id"])


def _eaten(meals: list[dict]) -> str:
    """'1,650 kcal and 96 g protein, 1 waiting for an estimate'"""
    waiting = sum(meal["counted_by"] is None for meal in meals)
    kcal, protein = (sum(meal[name] or 0 for meal in meals) for name in ("kcal", "protein"))
    known = f"{kcal:,} kcal and {protein} g protein"
    return known + (f", {waiting} waiting for an estimate" if waiting else "")


def _meal_line(data: Data, meal: dict) -> str:
    at = f"{datetime.fromisoformat(meal['eaten_at']).astimezone():%H:%M}"
    count = "waiting for an estimate"
    if meal["counted_by"]:
        parts = (("protein", "protein"), ("carbs", "carbs"), ("fat", "fat"))
        grams = [f"{meal[name]} g {word}" for name, word in parts if meal[name] is not None]
        how = "typed in" if meal["counted_by"] == "human" else "estimated"
        count = ", ".join([f"{how} {meal['kcal']} kcal", *grams])
    photo = "has a photo" if meal["photo"] else ""
    return _line(
        "-", at, meal["text"], photo, count, meal["basis"], _by(meal), data.short(meal["id"])
    )


def _plan_line(data: Data, plan: dict) -> str:
    return _line("-", plan["at"] or "any time", plan["text"], _by(plan), data.short(plan["id"]))


def show_plans(_: argparse.Namespace) -> None:
    data = Data()
    plans = data.state["planned_meals"]
    for day in dict.fromkeys(plan["day"] for plan in plans):
        print(_date(date.fromisoformat(day)))
        for plan in plans:
            if plan["day"] == day:
                print(_plan_line(data, plan))
    if not plans:
        print("No meals are planned.")


def show_events(given: argparse.Namespace) -> None:
    """Day by day from today on, or everything with a word in it, over or not."""
    data = Data()
    listed = data.state["events"]
    if given.find:
        word = given.find.casefold()
        about = ("title", "place", "label", "notes", "kind")
        found = [e for e in listed if any(word in e[name].casefold() for name in about)]
        for event in found:
            day = "" if event["repeat_days"] or event["last_day"] > event["day"] else event["day"]
            print(f"{_event_line(data, event)}{' | ' + day if day else ''}")
        print(f"{len(found)} of {len(listed)} events have {given.find} in them")
        return
    for n in range(given.days):
        day = data.today + timedelta(days=n)
        if on_day := [event for event in listed if _falls_on(event, day)]:
            print(_date(day) + (" (today)" if n == 0 else ""))
            for event in sorted(on_day, key=lambda event: event["starts_at"] or ""):
                print(_event_line(data, event))
    print(f"That is all for {given.days} days, today included.")


def _minutes(activity: dict) -> int:
    """How long it was. Nothing when only its day is known."""
    if not activity["starts_at"]:
        return 0
    began, ended = (datetime.strptime(activity[n], "%H:%M") for n in ("starts_at", "ends_at"))
    return (ended - began).seconds // 60  # past midnight too


def _in_all(listed: list[dict]) -> str:
    total = sum(_minutes(activity) for activity in listed)
    return f", {_spell(total)}" if total else ""


def _activity_line(data: Data, activity: dict) -> str:
    timed = activity["starts_at"]
    hours = f"{timed}-{activity['ends_at']}" if timed else "no hours"
    kind = "" if activity["kind"] == "other" else activity["kind"]
    place = f"at {activity['place']}" if activity["place"] else ""
    habits = {habit["id"]: habit["name"] for habit in data.state["habits"]}
    habit = habits.get(activity["habit_id"])
    counts = f"for the habit {habit}" if habit else ""
    about = (activity["title"], kind, _spell(_minutes(activity)) if timed else "", place, counts)
    return _line("-", hours, *about, _by(activity), data.short(activity["id"]))


def show_activities(given: argparse.Namespace) -> None:
    """The last days, or with a word in it any there ever was. The last first."""
    data = Data()
    first = "" if given.find else str(data.today - timedelta(days=given.days - 1))
    word = (given.find or "").casefold()
    found = [
        activity
        for activity in data.state["activities"]
        if activity["day"] >= first
        and given.kind in (None, activity["kind"])
        and any(word in activity[name].casefold() for name in ("title", "place"))
    ]
    for activity in found[::-1]:
        print(f"{_activity_line(data, activity)} | {activity['day']}")
    when = f"with {given.find} in them" if given.find else f"in {given.days} days"
    print(f"{len(found)} {when}{_in_all(found)}")


def show_waiting(_: argparse.Namespace) -> None:
    data = Data()
    waiting = [meal for meal in data.state["meals"] if meal["counted_by"] is None]
    for meal in waiting:
        print(_meal_line(data, meal))
    if not waiting:
        print("No meal waits for an estimate.")


def _steps(subtasks: list[dict]) -> str:
    done = sum(bool(each["done"]) for each in subtasks)
    return f"{done} of {len(subtasks)} subtasks done" if subtasks else ""


def show_tasks(_: argparse.Namespace) -> None:
    data = Data()
    finished = {row["task_id"]: row["day"] for row in data.state["done"]}
    tasks = data.state["tasks"]
    once = sorted((t for t in tasks if t["repeat_days"] is None), key=lambda t: t["due"])
    print("To do")
    for task in once:
        if task["id"] not in finished:
            print(
                _line(
                    "[ ]",
                    task["subject"],
                    f"due {task['due']} {_planned(task)}".strip(),
                    _by(task),
                    data.short(task["id"]),
                )
            )
    print("\nRepeating")
    for task in tasks:
        if task["repeat_days"] is not None:
            print(
                _line(
                    "-",
                    task["subject"],
                    f"{_repeats(task['repeat_days'])} {_planned(task)}".strip(),
                    _by(task),
                    data.short(task["id"]),
                )
            )
    print("\nFinished in the last two weeks")
    for task in once:
        if task["id"] in finished:
            day = f"done {finished[task['id']]}"
            print(_line("[x]", task["subject"], day, _by(task), data.short(task["id"])))


def show_task(given: argparse.Namespace) -> None:
    data = Data()
    task = data.find(given.task, "tasks")
    when = _repeats(task["repeat_days"]) if task["repeat_days"] else f"due {task['due']}"
    when = f"{when} {_planned(task)}".strip()
    print(_line("-", task["subject"], when, _by(task), data.short(task["id"])))
    days = [row["day"] for row in data.state["done"] if row["task_id"] == task["id"]]
    print(f"Done in the last two weeks: {', '.join(days) or 'not once'}")
    subtasks = [each for each in data.state["subtasks"] if each["task_id"] == task["id"]]
    if subtasks:
        print("\nSubtasks")
        for each in subtasks:
            day = f"done {each['done_on']}" if each["done_on"] else ""
            about = (each["name"], day, _by(each))
            print(_line(_box(bool(each["done_on"])), *about, data.short(each["id"])))
    print("\nSessions, the last first")
    own = [row for row in data.state["sessions"] if row["task_id"] == task["id"]]
    for row in reversed(_joined(own)):
        print(_session_line(data, row, row["day"], data.step(row)))
    print("\nNotes, the last first")
    for note in reversed([n for n in data.state["notes"] if n["task_id"] == task["id"]]):
        day = f"{datetime.fromisoformat(note['written_at']).astimezone():%Y-%m-%d}"
        print(_line("-", day, data.step(note), note["text"], _by(note), data.short(note["id"])))


def show_notebook(given: argparse.Namespace) -> None:
    data = Data()
    word = (given.find or "").casefold()
    tag = (given.tag or "").casefold()
    pages = [
        page
        for page in data.state["notebook"]
        if word in page["text"].casefold()
        and (not tag or tag in [each.casefold() for each in page["tags"]])
    ]
    for page in pages[::-1][: given.most]:
        at = f"{datetime.fromisoformat(page['written_at']).astimezone():%Y-%m-%d %H:%M}"
        print(_line("-", at, *_page_parts(data, page)))
    print(f"{min(given.most, len(pages))} of {len(pages)} shown, the last first")
    if used := sorted({each for page in data.state["notebook"] for each in page["tags"]}):
        print(f"Tags in use: {', '.join(used)}")


def show_quotes(_: argparse.Namespace) -> None:
    data = Data()
    for quote in data.state["quotes"]:
        print(_line("-", quote["text"], quote["author"], data.short(quote["id"])))


def show_changes(given: argparse.Namespace) -> None:
    for row in ask("GET", f"/changes?most={given.most}")[0]:
        at = f"{datetime.fromisoformat(row['at']).astimezone():%Y-%m-%d %H:%M}"
        undone = f"undone {_by({'actor': row['undone_by']})}" if row["undone_by"] else ""
        print(_line("-", at, row["what"], _by(row), undone, row["id"][:12]))


# --- Changing


def add_task(given: argparse.Namespace) -> None:
    day = Data().day(given.day, coming=True)
    body = {"id": str(uuid.uuid4()), "subject": words(given.subject), "due": day.isoformat()}
    if given.every:
        body["repeat_days"] = repeat(given.every)
    change("POST", "/tasks", body | _hours_said(given))


def edit_task(given: argparse.Namespace) -> None:
    data = Data()
    task = data.find(given.task, "tasks")
    body: dict[str, object] = {}
    if given.subject:
        body["subject"] = given.subject
    if given.day:
        body["due"] = data.day(given.day, coming=True).isoformat()
    if given.every:
        body["repeat_days"] = None if given.every == "never" else repeat(given.every)
    body |= _hours_said(given, task, none="never")
    if not body:
        raise Problem("Say what to change: --subject, --for, --every or --at.")
    change("PATCH", f"/tasks/{task['id']}", body)


def _hour(text: str) -> str:
    try:
        return f"{datetime.strptime(text, '%H:%M'):%H:%M}"
    except ValueError:
        raise Problem(f"{text} is not a time. Use one like 16:40.") from None


def _later(clock: str, minutes: int) -> str:
    return f"{datetime.strptime(clock, '%H:%M') + timedelta(minutes=minutes):%H:%M}"


def _hours_said(given: argparse.Namespace, was: dict | None = None, none: str = "") -> dict:
    """What --at and --to say. Moved to another hour, it stays as long as it was."""
    if none and given.at == none:
        return {"starts_at": None, "ends_at": None}
    has_hours = was is not None and was["starts_at"] is not None
    if given.at:
        start, long = _hour(given.at), _minutes(was) if was and has_hours else 60
        return {
            "starts_at": start,
            "ends_at": _hour(given.to) if given.to else _later(start, long),
        }
    if given.to and not has_hours:
        raise Problem("Say when it starts too, with --at.")
    return {"ends_at": _hour(given.to)} if given.to else {}


def _event_body(data: Data, given: argparse.Namespace) -> dict:
    """What was said about an event, by the names the server has for it."""
    body: dict[str, object] = {}
    if given.day:
        body["day"] = data.day(given.day, coming=True).isoformat()
    if given.last:
        body["last_day"] = data.day(given.last, coming=True).isoformat()
    if given.every:
        body["repeat_days"] = None if given.every == "never" else _every(given.every)
        if given.every == "never":
            body["until"] = None
    if given.remind:
        body["remind"] = _ahead(given.remind)
    if given.until:
        never = given.until == "never"
        body["until"] = None if never else data.day(given.until, coming=True).isoformat()
    names = {"place": given.place, "label": given.label, "notes": given.notes}
    return body | {name: text for name, text in names.items() if text is not None}


def add_event(given: argparse.Namespace) -> None:
    """With the reminder the app suggests too, unless another was asked for, or none."""
    data = Data()
    body = {"day": data.today.isoformat(), **_event_body(data, given), **_hours_said(given)}
    if given.at:
        body.setdefault("remind", 10)
    change("POST", "/events", {"id": str(uuid.uuid4()), "title": words(given.title), **body})


def add_birthday(given: argparse.Namespace) -> None:
    """Rings that morning, unless another was asked for, or none."""
    day, born = _born_on(given.on)
    body = {"id": str(uuid.uuid4()), "kind": "birthday", "title": words(given.name), "day": day}
    remind = _ahead(given.remind) if given.remind else 0
    about = {"born": born, "repeat_days": "year", "remind": remind, "notes": given.notes or ""}
    change("POST", "/events", body | about)


def add_reminder(given: argparse.Namespace) -> None:
    """It ends when it starts, and rings then."""
    data = Data()
    day, hour = data.day(given.day, coming=True).isoformat(), _hour(given.at)
    body = {"id": str(uuid.uuid4()), "kind": "reminder", "title": words(given.title), "day": day}
    body |= {"starts_at": hour, "ends_at": hour, "remind": 0, "notes": given.notes or ""}
    if given.every:
        body["repeat_days"] = _every(given.every)
    if given.until:
        body["until"] = data.day(given.until, coming=True).isoformat()
    change("POST", "/events", body)


def edit_event(given: argparse.Namespace) -> None:
    """Moved to another hour, it stays as long as it was."""
    data = Data()
    event = data.find(given.event, "events")
    body = _event_body(data, given)
    if given.title:
        body["title"] = given.title
    if given.on:
        if event["kind"] != "birthday":
            raise Problem("Only a birthday has --on. For anything else use --for.")
        body["day"], body["born"] = _born_on(given.on)
    body |= _hours_said(given, event, none="all-day")
    if not body:
        raise Problem("Say what to change, like --at 11:00 or --for friday.")
    if not (day := _some_days(data, event, given)):
        return change("PATCH", f"/events/{event['id']}", body)
    left_out = ("id", "actor", "skip", "last_day")
    instead = {name: value for name, value in event.items() if name not in left_out}
    if given.only:
        instead |= {"repeat_days": None, "until": None}
    instead |= {"id": str(uuid.uuid4()), "day": str(day), **body}
    path = f"/events/{event['id']}/days/{day}"
    change("POST", path, {"later": not given.only, "instead": instead})


def _some_days(data: Data, event: dict, given: argparse.Namespace) -> date | None:
    """The day said with --only or --from. Nothing: the event as a whole."""
    if not (said := given.only or given.since):
        return None
    if data.kind[event["id"]] != "events" or event["repeat_days"] is None:
        raise Problem("Only an event that repeats has more than one day to choose from.")
    day = data.day(said, coming=True)
    if not _falls_on(event, day):
        raise Problem(f"{event['title']} does not take place on {day}. See: events")
    return day


def _until(given: argparse.Namespace, start: str, minutes: int = 0) -> str:
    """When an activity ended: said with --to or --minutes, or after as long as before."""
    if given.to and given.minutes:
        raise Problem("Say when it ended with --to or how long it was with --minutes, not both.")
    if given.to:
        return _hour(given.to)
    if not (given.minutes or minutes):
        raise Problem("Say how long it was too, with --to or --minutes.")
    return _later(start, given.minutes or minutes)


def _counts_for(data: Data, said: str | None, title: str) -> str | None:
    """The habit an activity ticks: the one said, the one it ticked last time, or its namesake."""
    if said:
        return None if said == "nothing" else data.find(said, "habits")["id"]
    habits = data.state["habits"]
    name = title.casefold()
    before = [a["habit_id"] for a in data.state["activities"] if a["title"].casefold() == name]
    if before and any(habit["id"] == before[-1] for habit in habits):
        return before[-1]
    return next((habit["id"] for habit in habits if habit["name"].casefold() == name), None)


def log_activity(given: argparse.Namespace) -> None:
    """From a time on, or the last so many minutes. With neither, only the day is known."""
    data = Data()
    day, title = data.day(given.day), words(given.title)
    body: dict[str, object] = {"kind": given.kind, "title": title, "place": given.place or ""}
    body["habit_id"] = _counts_for(data, given.habit, title)
    if given.at or given.to or given.minutes:
        if not given.at and (given.to or given.day):
            raise Problem("Say when it started too, with --at.")
        just_now = datetime.now(UTC) - timedelta(minutes=given.minutes or 0)
        began = (moment(data, day, given.at) or just_now).astimezone()
        if began > datetime.now(UTC):
            raise Problem("That is in the future. What is still to come is an event: add-event.")
        day, start = began.date(), f"{began:%H:%M}"  # the date on the calendar, also after midnight
        body |= {"starts_at": start, "ends_at": _until(given, start)}
    change("POST", "/activities", {"id": str(uuid.uuid4()), "day": day.isoformat(), **body})


def edit_activity(given: argparse.Namespace) -> None:
    """Moved to another hour, it stays as long as it was."""
    data = Data()
    activity = data.find(given.activity, "activities")
    said = {"kind": given.kind, "title": given.title, "place": given.place}
    body: dict[str, object] = {name: text for name, text in said.items() if text is not None}
    if given.habit:
        body["habit_id"] = _counts_for(data, given.habit, "")
    if given.day:
        body["day"] = data.day(given.day).isoformat()
    if given.at or given.to or given.minutes:
        start = _hour(given.at) if given.at else activity["starts_at"]
        if not start:
            raise Problem("Say when it started too, with --at.")
        body |= {"starts_at": start, "ends_at": _until(given, start, _minutes(activity))}
    if not body:
        raise Problem("Say what to change, like --at 20:00 --to 22:30 or --title.")
    change("PATCH", f"/activities/{activity['id']}", body)


def tick(given: argparse.Namespace) -> None:
    data = Data()
    kind, part = ("tasks", "done") if given.of == "task" else ("habits", "ticks")
    row = data.find(given.id, kind)
    change(given.method, f"/{kind}/{row['id']}/{part}/{data.day(given.day)}")


def add_habit(given: argparse.Namespace) -> None:
    body = {"id": str(uuid.uuid4()), "name": words(given.name), "per_week": given.per_week}
    if given.on:
        body["repeat_days"] = repeat(given.on)
    if given.follows:
        body["task_id"] = Data().find(given.follows, "tasks")["id"]
    change("POST", "/habits", body)


def edit_habit(given: argparse.Namespace) -> None:
    data = Data()
    habit = data.find(given.habit, "habits")
    body: dict[str, object] = {}
    if given.name:
        body["name"] = given.name
    if given.per_week:
        body |= {"per_week": given.per_week, "repeat_days": None}  # any days, so many times
    if given.on:
        body["repeat_days"] = repeat(given.on)
    if given.follows:
        nothing = given.follows == "nothing"
        body["task_id"] = None if nothing else data.find(given.follows, "tasks")["id"]
    if not body:
        raise Problem("Say what to change: --name, --per-week, --on or --follows.")
    change("PATCH", f"/habits/{habit['id']}", body)


def add_subtask(given: argparse.Namespace) -> None:
    task = Data().find(given.task, "tasks")
    body = {"id": str(uuid.uuid4()), "task_id": task["id"], "name": words(given.name)}
    change("POST", "/subtasks", body)


def edit_subtask(given: argparse.Namespace) -> None:
    subtask = Data().find(given.subtask, "subtasks")
    change("PATCH", f"/subtasks/{subtask['id']}", {"name": words(given.name)})


def tick_subtask(given: argparse.Namespace) -> None:
    subtask = (data := Data()).find(given.subtask, "subtasks")
    day = data.day(given.day).isoformat() if given.done else None
    change("PATCH", f"/subtasks/{subtask['id']}", {"done_on": day})


def link(given: argparse.Namespace) -> None:
    """Says which subtask a session or a note on a task was for."""
    row = (data := Data()).find(given.id, "sessions", "notes")
    body = data.subtask(given.subtask, {"id": row["task_id"]})
    change("PATCH", f"{KINDS[data.kind[row['id']]][1]}/{row['id']}", body)


def start(given: argparse.Namespace) -> None:
    data = Data()
    task = data.find(given.task, "tasks")
    body = {
        "task_id": task["id"],
        **data.subtask(given.subtask, task),
        "day": data.today.isoformat(),
        "started_at": _utc(datetime.now(UTC)),
    }
    change("POST", "/sessions", {"id": str(uuid.uuid4()), **body})


def stop(given: argparse.Namespace) -> None:
    sessions = Data().state["sessions"]
    running = [row for row in sessions if row["ended_at"] is None]
    if not running:
        raise Problem("No session is running.")
    body = {"ended_at": _utc(datetime.now(UTC))}
    if given.note:
        # Of a pomodoro the last round is stopped, and the note is that of all its rounds.
        whole = next(each for each in _joined(sessions) if each["ended_at"] is None)
        body["note"] = "\n".join(filter(None, (whole["note"], given.note)))
    change("PATCH", f"/sessions/{running[0]['id']}", body)


def log_session(given: argparse.Namespace) -> None:
    """A finished session: the last so many minutes, or from a time on a day."""
    data = Data()
    task, day = data.find(given.task, "tasks"), data.day(given.day)
    long = timedelta(minutes=given.minutes)
    began = moment(data, day, given.at) or datetime.now(UTC) - long
    if began + long > datetime.now(UTC) + timedelta(minutes=1):
        raise Problem("That session would end in the future.")
    body = {
        "id": str(uuid.uuid4()),
        "task_id": task["id"],
        **data.subtask(given.subtask, task),
        "day": day.isoformat(),
        "started_at": _utc(began),
        "ended_at": _utc(began + long),
        "note": given.note or "",
    }
    change("POST", "/sessions", body)


def log_meal(given: argparse.Namespace) -> None:
    data = Data()
    day = data.day(given.day)
    eaten = moment(data, day, given.at) or datetime.now(UTC)
    if eaten > datetime.now(UTC) + timedelta(minutes=1):
        raise Problem("That is in the future. Meals are logged once they are eaten.")
    body = {"text": words(given.text), "day": day.isoformat(), "eaten_at": _utc(eaten)}
    change("POST", "/meals", {"id": str(uuid.uuid4()), **body})


def edit_meal(given: argparse.Namespace) -> None:
    meal = Data().find(given.meal, "meals")
    change("PATCH", f"/meals/{meal['id']}", {"text": words(given.text)})


def plan_meal(given: argparse.Namespace) -> None:
    data = Data()
    day = data.day(given.day, coming=True)
    if day < data.today:
        raise Problem("That day is over. A meal that was eaten is logged with log-meal.")
    body = {"text": words(given.text), "day": day.isoformat(), "at": given.at and _hour(given.at)}
    change("POST", "/planned-meals", {"id": str(uuid.uuid4()), **body})


def edit_plan(given: argparse.Namespace) -> None:
    data = Data()
    plan = data.find(given.meal, "planned_meals")
    body: dict[str, object] = {}
    if given.text:
        body["text"] = given.text
    if given.day:
        body["day"] = data.day(given.day, coming=True).isoformat()
    if given.at:
        body["at"] = None if given.at == "never" else _hour(given.at)
    if not body:
        raise Problem("Say what to change: --text, --for or --at.")
    change("PATCH", f"/planned-meals/{plan['id']}", body)


def ate(given: argparse.Namespace) -> None:
    """A planned meal becomes one that was eaten. It keeps its id."""
    data = Data()
    plan = data.find(given.meal, "planned_meals")
    eaten = moment(data, data.today, given.at) or datetime.now(UTC)
    if eaten > datetime.now(UTC) + timedelta(minutes=1):
        raise Problem("That is in the future. Say it once it is eaten.")
    body = {"day": data.today.isoformat(), "eaten_at": _utc(eaten)}
    change("PUT", f"/planned-meals/{plan['id']}/eaten", body)


def estimate(given: argparse.Namespace) -> None:
    meal = Data().find(given.meal, "meals")
    names = ("kcal", "protein", "carbs", "fat", "basis", "replace")
    body = {name: getattr(given, name) for name in names}
    change("PUT", f"/meals/{meal['id']}/count", body)


def save_photo(given: argparse.Namespace) -> None:
    row = Data().find(given.row, given.of)
    kind, address = KINDS[given.of]
    if not row["photo"]:
        raise Problem(f"This {kind} has no photo, only its words.")
    path = Path(tempfile.gettempdir()) / f"oikos-{kind}-{row['id']}.jpg"
    path.unlink(missing_ok=True)
    with path.open("xb") as file:  # never through a link someone else put there
        file.write(fetch(f"{address}/{row['id']}/photo"))
    print(f"The photo is in {path}. Delete it once you have looked at it.")


def moment(data: Data, day: date, at: str | None) -> datetime | None:
    """A time like 16:40 on that day. Nothing: it is today and was not said."""
    if not at:
        if day == data.today:
            return None
        raise Problem("For another day, say when it was with --at, like --at 16:40.")
    try:
        clock = datetime.strptime(at, "%H:%M").time()
    except ValueError:
        raise Problem(f"{at} is not a time. Use one like 16:40.") from None
    then = datetime.combine(day, clock).astimezone()
    if clock.hour >= 4:
        return then
    # Hours before 04:00 still belong to the day before, unless that was ended by hand by then.
    ended = {row["day"]: row["ended_at"] for row in data.state.get("day_ends", [])}
    before = ended.get(str(day - timedelta(days=1)))
    return then if before and _utc(then) >= before else then + timedelta(days=1)


def _utc(when: datetime) -> str:
    return when.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def note(given: argparse.Namespace) -> None:
    task = (data := Data()).find(given.task, "tasks")
    body = {"task_id": task["id"], "text": words(given.text), "written_at": _utc(datetime.now(UTC))}
    body |= data.subtask(given.subtask, task)
    change("POST", "/task-notes", {"id": str(uuid.uuid4()), **body})


def write(given: argparse.Namespace) -> None:
    body = {"text": words(given.text), "written_at": _utc(datetime.now(UTC)), "tags": given.tag}
    change("POST", "/notes", {"id": str(uuid.uuid4()), **body})


def tag_note(given: argparse.Namespace) -> None:
    """Replaces all of a note's tags."""
    page = Data().find(given.note, "notebook")
    tags = [] if given.tags == ["nothing"] else given.tags
    change("PATCH", f"/notes/{page['id']}", {"tags": tags})


def edit_note(given: argparse.Namespace) -> None:
    """Replaces the text, of any note or of the note a session has."""
    row = (data := Data()).find(given.note, "notes", "notebook", "sessions")
    name = "note" if data.kind[row["id"]] == "sessions" else "text"
    change("PATCH", f"{KINDS[data.kind[row['id']]][1]}/{row['id']}", {name: words(given.text)})


def add_quote(given: argparse.Namespace) -> None:
    body = {"text": words(given.text), "author": given.author, "day": Data().today.isoformat()}
    change("POST", "/quotes", {"id": str(uuid.uuid4()), **body})


def delete(given: argparse.Namespace) -> None:
    row = (data := Data()).find(given.id, *KINDS)
    path = f"{KINDS[data.kind[row['id']]][1]}/{row['id']}"
    if day := _some_days(data, row, given):
        return change("POST", f"{path}/days/{day}", {"later": not given.only})
    change("DELETE", path)


def undo(given: argparse.Namespace) -> None:
    listed = [c for c in ask("GET", "/changes?most=200")[0] if c["id"].startswith(given.change)]
    if len(listed) != 1 or len(given.change) < 8:
        raise Problem(f"No change has the id {given.change}. See: changes")
    ask("POST", f"/changes/{listed[0]['id']}/undo")
    print(f"Taken back: {listed[0]['what']}")


# --- The command


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="oikos", description=__doc__)
    commands = parser.add_subparsers(required=True, metavar="command")

    def command(name: str, run, about: str, *takes: str, **fixed) -> argparse.ArgumentParser:
        made = commands.add_parser(name, help=about, description=about)
        made.set_defaults(run=run, **fixed)
        for each in takes:
            made.add_argument(each)
        return made

    def some_days(of: argparse.ArgumentParser) -> None:
        one = of.add_mutually_exclusive_group()
        one.add_argument("--only", metavar="DAY", help="of an event that repeats, only this day")
        one.add_argument("--from", dest="since", metavar="DAY", help="this day and all after it")

    command("today", show_day, "today: tasks, habits, sessions, meals and notes")
    command("summary", show_day, "the same for one day").add_argument("day", nargs="?")
    command("tasks", show_tasks, "every task: to do, repeating, finished lately")
    command("task", show_task, "one task with its subtasks, sessions and notes", "task")

    listing = command("events", show_events, "what takes place in the coming days")
    listing.add_argument("--days", type=int, default=14)
    listing.add_argument("--find", metavar="WORD", help="in any event, over or not")
    adding = command("add-event", add_event, "put something in the calendar")
    adding.add_argument("title", nargs="+")
    birthday = command("add-birthday", add_birthday, "put someone's birthday in the calendar")
    birthday.add_argument("name", nargs="+")
    reminder = command("add-reminder", add_reminder, "have the phone ring at an hour")
    reminder.add_argument("title", nargs="+")
    reminder.add_argument("--at", metavar="TIME", required=True, help="when it rings, like 17:00")
    about = "tomorrow, friday, 2026-12-31; today if left out"
    reminder.add_argument("--for", dest="day", metavar="DAY", help=about)
    about = "day, weekdays, mon,wed,fri, month, year"
    reminder.add_argument("--every", metavar="DAYS", help=about)
    reminder.add_argument("--until", metavar="DAY", help="the last day it repeats")
    about = "an event, birthday or reminder, every time it repeats"
    editing = command("edit-event", edit_event, f"change {about}", "event")
    editing.add_argument("--title")
    some_days(editing)
    for each, needed in ((birthday, True), (editing, False)):
        about = "1999-03-14, or 03-14 if the year is not known"
        each.add_argument("--on", metavar="DATE", required=needed, help=f"of a birthday: {about}")
    about = "when the phone rings: 0 for 09:00 that day, 1d for the day before, or never"
    birthday.add_argument("--remind", metavar="TIME", help=about)
    for each in (adding, birthday, reminder, editing):
        each.add_argument("--notes", help="anything worth having at hand then, links too")
    for each, whole, never in ((adding, "", ""), (editing, ", or all-day", ", or never")):
        each.add_argument("--for", dest="day", metavar="DAY", help="tomorrow, friday, 2026-12-31")
        each.add_argument("--at", metavar="TIME", help=f"when it starts, like 10:00{whole}")
        each.add_argument("--to", metavar="TIME", help="when it ends; an hour later if left out")
        each.add_argument("--last", metavar="DAY", help="the last day, if it takes several")
        about = f"day, weekdays, mon,wed,fri, month, year{never}"
        each.add_argument("--every", metavar="DAYS", help=about)
        each.add_argument("--until", metavar="DAY", help=f"the last day it repeats{never}")
        each.add_argument("--place")
        each.add_argument("--label", help="one word it belongs to, like College")
        about = "how long before it starts the phone rings: 10m, 1h, 1d or never"
        each.add_argument("--remind", metavar="TIME", help=about)

    listing = command("activities", show_activities, "films, games, the gym: what was done lately")
    listing.add_argument("--days", type=int, default=14)
    listing.add_argument("--find", metavar="WORD", help="in any activity, however long ago")
    listing.add_argument("--kind", choices=DID)
    logging = command("log-activity", log_activity, "add something watched, played or trained")
    logging.add_argument("title", nargs="+")
    logging.add_argument("--kind", choices=DID, default="other")
    editing = command("edit-activity", edit_activity, "change an activity", "activity")
    editing.add_argument("--title")
    editing.add_argument("--kind", choices=DID)
    for each in (logging, editing):
        each.add_argument("--day", help="yesterday or a date; today if left out")
        each.add_argument("--at", metavar="TIME", help="when it began, like 20:00")
        each.add_argument("--to", metavar="TIME", help="when it ended")
        about = "how long it was; without --at it has just ended"
        each.add_argument("--minutes", type=int, help=about)
        each.add_argument("--place")
    about = "the habit it ticks, or nothing"
    editing.add_argument("--habit", metavar="HABIT", help=about)
    about += "; if left out, the same as last time, or the one of its name"
    logging.add_argument("--habit", metavar="HABIT", help=about)

    adding = command("add-task", add_task, "write a task")
    adding.add_argument("subject", nargs="+")
    editing = command("edit-task", edit_task, "change a task", "task")
    editing.add_argument("--subject")
    for each, never in ((adding, ""), (editing, ", or never for a one-time task")):
        each.add_argument("--for", dest="day", metavar="DAY", help="tomorrow, friday, 2026-12-31")
        each.add_argument("--every", metavar="DAYS", help=f"day, weekdays, mon,wed,fri{never}")
        about = f"when it is planned, like 17:00{', or never' if never else ''}"
        each.add_argument("--at", metavar="TIME", help=about)
        each.add_argument("--to", metavar="TIME", help="until when; an hour later if left out")
    for name, of, method, about in (
        ("done", "task", "PUT", "tick a task"),
        ("not-done", "task", "DELETE", "take a task's tick away"),
        ("tick", "habit", "PUT", "tick a habit"),
        ("untick", "habit", "DELETE", "take a habit's tick away"),
    ):
        ticking = command(name, tick, about, "id", of=of, method=method)
        ticking.add_argument("--day", help="yesterday or a date; today if left out")

    command("add-subtask", add_subtask, "add a step to a task", "task").add_argument(
        "name", nargs="+"
    )
    command("edit-subtask", edit_subtask, "rename a subtask", "subtask").add_argument(
        "name", nargs="+"
    )
    ticking = command("tick-subtask", tick_subtask, "tick a subtask", "subtask", done=True)
    ticking.add_argument("--day", help="yesterday or a date; today if left out")
    command("untick-subtask", tick_subtask, "take its tick away", "subtask", done=False)
    command("link", link, "say which subtask a session or note was for", "id").add_argument(
        "subtask", help="a subtask of the same task, or nothing"
    )

    adding = command("add-habit", add_habit, "add a habit")
    adding.add_argument("name", nargs="+")
    editing = command("edit-habit", edit_habit, "change a habit", "habit")
    editing.add_argument("--name")
    adding.add_argument("--per-week", type=int, default=7, help="days a week, 1 to 7")
    editing.add_argument("--per-week", type=int, help="days a week, 1 to 7, whichever they are")
    for each in (adding, editing):
        each.add_argument(
            "--on", metavar="DAYS", help="the days it is planned for, like mon,wed,fri"
        )
    adding.add_argument("--follows", metavar="TASK", help="the repeating task that ticks it")
    editing.add_argument("--follows", metavar="TASK", help="the same, or nothing")

    starting = command("start", start, "start the timer on a task", "task")
    command("stop", stop, "stop the running timer").add_argument("--note")
    logging = command("log-session", log_session, "add work that was not timed", "task")
    logging.add_argument("--minutes", type=int, required=True)
    logging.add_argument("--day", help="yesterday or a date; today if left out")
    logging.add_argument("--at", metavar="TIME", help="when it started, like 16:40")
    logging.add_argument("--note")

    noting = command("note", note, "write a note on a task", "task")
    noting.add_argument("text", nargs="+")
    for each in (starting, logging, noting):
        each.add_argument("--subtask", metavar="SUBTASK", help="the subtask it is for")
    listing = command("notebook", show_notebook, "the notes that belong to no task")
    listing.add_argument("--find", metavar="WORD")
    listing.add_argument("--tag", help="only the notes with this tag")
    listing.add_argument("--most", type=int, default=20)
    writing = command("write", write, "write a note in the notebook")
    writing.add_argument("text", nargs="+")
    writing.add_argument("--tag", action="append", default=[], help="once for each tag")
    command("tag-note", tag_note, "replace the tags of a notebook note", "note").add_argument(
        "tags", nargs="+", metavar="tag", help="each tag, or nothing"
    )
    command("note-photo", save_photo, "save a note's photo to a file", "row", of="notebook")
    command("edit-note", edit_note, "replace a note's text", "note").add_argument("text", nargs="+")
    logging = command("log-meal", log_meal, "log something eaten; it then waits for an estimate")
    logging.add_argument("text", nargs="+")
    logging.add_argument("--day", help="yesterday or a date; today if left out")
    logging.add_argument("--at", metavar="TIME", help="when it was eaten, like 13:10")
    editing = command("edit-meal", edit_meal, "replace what was eaten", "meal")
    editing.add_argument("text", nargs="+")
    planning = command("plan-meal", plan_meal, "plan what to eat on some day")
    planning.add_argument("text", nargs="+")
    replanning = command("edit-planned-meal", edit_plan, "change a planned meal", "meal")
    replanning.add_argument("--text")
    for each, never in ((planning, ""), (replanning, ", or never")):
        each.add_argument("--for", dest="day", metavar="DAY", help="tomorrow, friday, 2026-12-31")
        each.add_argument("--at", metavar="TIME", help=f"when, if that is known, like 13:00{never}")
    command("planned-meals", show_plans, "the meals planned from today on")
    eating = command(
        "ate", ate, "log a planned meal as eaten; it then waits for an estimate", "meal"
    )
    eating.add_argument("--at", metavar="TIME", help="when it was eaten; now if left out")
    counting = command("estimate", estimate, "give a meal its numbers", "meal")
    counting.add_argument("--kcal", type=int, required=True)
    for name in ("protein", "carbs", "fat"):
        counting.add_argument(f"--{name}", type=int, required=True, help="grams")
    counting.add_argument("--basis", required=True, help="the amounts you assumed, in one line")
    counting.add_argument("--replace", action="store_true", help="when asked to correct numbers")
    command("meal-photo", save_photo, "save a meal's photo to a file to look at", "row", of="meals")
    command("waiting", show_waiting, "the meals that wait for an estimate")
    command("quotes", show_quotes, "the quotes Today picks from")
    quoting = command("add-quote", add_quote, "add a quote")
    quoting.add_argument("text", nargs="+")
    quoting.add_argument("--author", default="")
    about = (
        "delete an event, activity, task, subtask, habit, session, note, (planned) meal or quote"
    )
    some_days(command("delete", delete, about, "id"))

    listing = command("changes", show_changes, "what was changed lately, and by whom")
    listing.add_argument("--most", type=int, default=20)
    command("undo", undo, "take a change back", "change")
    return parser


def main(arguments: list[str] | None = None) -> int:
    given = _parser().parse_args(arguments)
    try:
        given.run(given)
    except Problem as problem:
        print(problem, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
