"""Putting a key into an agent's .env (deploy/agent_env.py)."""

import importlib.util
import io
import stat
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "deploy" / "agent_env.py"
spec = importlib.util.spec_from_file_location("agent_env", SCRIPT)
assert spec and spec.loader
agent_env = importlib.util.module_from_spec(spec)
spec.loader.exec_module(agent_env)

THEIRS = "# models\nOPENAI_API_KEY=abc=def\n\nMY_OIKOS_KEY=other\n"


@pytest.fixture
def env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    monkeypatch.setenv("HOME", str(tmp_path))
    profile = tmp_path / ".hermes" / "profiles" / "noesis"
    profile.mkdir(parents=True)
    (profile / ".env").write_text(THEIRS)
    return profile / ".env"


def give(monkeypatch: pytest.MonkeyPatch, key: str, agent: str = "noesis") -> None:
    monkeypatch.setattr("sys.stdin", io.StringIO(key + "\n"))
    agent_env.main([agent, "http://127.0.0.1:8000"])


def test_only_our_lines_are_replaced_and_only_the_owner_can_read_them(
    env: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    give(monkeypatch, "oikos_one")
    give(monkeypatch, "oikos_two")
    assert env.read_text() == THEIRS + "OIKOS_URL=http://127.0.0.1:8000\nOIKOS_KEY=oikos_two\n"
    assert stat.S_IMODE(env.stat().st_mode) == 0o600
    agent_env.main(["noesis", "--remove"])
    assert env.read_text() == THEIRS
    assert capsys.readouterr().out == ""
    assert [file.name for file in env.parent.iterdir()] == [".env"]


@pytest.mark.parametrize(
    ("agent", "key"), [("noesis", ""), ("nobody", "oikos_x"), ("..", "oikos_x")]
)
def test_nothing_changes_when_something_is_wrong(
    env: Path, monkeypatch: pytest.MonkeyPatch, agent: str, key: str
) -> None:
    with pytest.raises(SystemExit):
        give(monkeypatch, key, agent)
    assert env.read_text() == THEIRS
