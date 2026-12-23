"""Pure decision logic, independent of Home Assistant."""

from __future__ import annotations

from datetime import datetime, timedelta

from .const import DAYS


def default_data() -> dict:
    """Initial settings. Automation starts disabled on purpose."""
    return {
        "enabled": False,
        "auto_everyone": False,
        "persons": [],
        "when": {"morning": "all_away", "evening": "all_away"},
        "morning": {d: ["06:00", "08:00"] for d in DAYS},
        "evening": {d: ["17:00", "22:00"] for d in DAYS},
        "covers": {},
        "notify": [],
        "warned": {},
        "done": {"morning": None, "evening": None},
    }


def window(data: dict, part: str, now: datetime) -> list[str] | None:
    """Time window [from, to] of today or None."""
    return data[part].get(DAYS[now.weekday()])


def nobody_home(states: list[str | None]) -> bool:
    """True only if every person is known to be away. No persons: always True."""
    return all(s not in (None, "home", "unknown", "unavailable") for s in states)


def presence_ok(states: list[str | None], rule: str) -> bool:
    """May the automation run? An unknown state counts neither as home nor away."""
    if rule == "always" or not states:
        return True
    home = [s == "home" for s in states]
    away = [s not in (None, "home", "unknown", "unavailable") for s in states]
    if rule == "any_away":
        return any(away)
    if rule == "any_home":
        return any(home)
    if rule == "all_home":
        return all(home)
    return all(away)


def due(data: dict, event: str, now: datetime, sun_up: bool) -> str | None:
    """Return 'morning', 'evening' or None.

    event is 'tick' (full minute), 'sunrise' or 'sunset'.
    """
    hhmm = now.strftime("%H:%M")
    today = now.date().isoformat()
    for part, sun_event, sun_ok in (
        ("morning", "sunrise", sun_up),
        ("evening", "sunset", not sun_up),
    ):
        win = window(data, part, now)
        if not win or data["done"].get(part) == today:
            continue
        start, end = win
        if event == "tick" and (hhmm == end or (hhmm == start and sun_ok)):
            return part
        if event == sun_event and start <= hhmm < end:
            return part
    return None


def timed(data: dict, now: datetime) -> list[str]:
    """Covers with an own closing time that is due at this minute.

    A time before noon belongs to the evening of the day before.
    """
    hhmm = now.strftime("%H:%M")
    day = now - timedelta(days=1) if hhmm < "12:00" else now
    if not window(data, "evening", day):
        return []
    return [
        entity_id
        for entity_id, cfg in data["covers"].items()
        if cfg.get("evening") == "midnight" and cfg.get("time", "00:00") == hhmm
    ]


def morning_mode(cfg: dict) -> str:
    """Morning rule; older settings only know the flag 'open'."""
    return cfg.get("morning") or ("auto" if cfg.get("open") else "manual")


def timed_open(data: dict, now: datetime) -> list[str]:
    """Covers with an own opening time that is due at this minute."""
    if not window(data, "morning", now):
        return []
    hhmm = now.strftime("%H:%M")
    return [
        entity_id
        for entity_id, cfg in data["covers"].items()
        if morning_mode(cfg) == "time" and cfg.get("morning_time", "07:00") == hhmm
    ]


SKIPS = ("none", "up", "down", "all", "auto", "partial")


def skip_of(cfg: dict) -> str:
    """How the manual all/floor buttons treat this cover: none (normal), up/down/all (left out)
    or auto (exactly like its automation settings).

    Older settings only know the switch skip_all; 'partial' (0.20.0) means auto.
    """
    value = cfg.get("skip")
    if value == "partial":
        return "auto"
    if value in SKIPS:
        return value
    return "all" if cfg.get("skip_all") else "none"


def plan(covers: dict, action: str) -> dict:
    """Which covers to move. action: 'morning', 'evening', 'timed', 'timed_open', 'up', 'down'.

    'up'/'down' are the manual all-buttons of the card.
    """
    result: dict = {"open": [], "close": [], "position": {}, "raise": {}}
    for entity_id, cfg in covers.items():
        if action in ("up", "down"):
            # The buttons only follow their own setting, never the morning/evening rules.
            skip = skip_of(cfg)
            if skip in ("all", action):
                continue
            target: int | None = None
            if skip == "auto":
                # Exactly like the automation: manual stays, partial only to its value.
                rule = morning_mode(cfg) if action == "up" else cfg.get("evening", "manual")
                if rule == "manual":
                    continue
                if rule == "position":
                    key, default = ("morning_position", 50) if action == "up" else ("position", 20)
                    target = int(cfg.get(key, default))
            if target is not None:
                result["raise" if action == "up" else "position"][entity_id] = target
            else:
                result["open" if action == "up" else "close"].append(entity_id)
            continue
        mode = cfg.get("evening", "manual")
        if action in ("morning", "timed_open"):
            rule = morning_mode(cfg)
            if rule == "position":
                if action != "timed_open":
                    result["raise"][entity_id] = int(cfg.get("morning_position", 50))
            elif rule == {"morning": "auto", "timed_open": "time"}.get(action):
                result["open"].append(entity_id)
        elif action == "timed":
            if mode == "midnight":
                result["close"].append(entity_id)
        elif mode == "close":
            result["close"].append(entity_id)
        elif mode == "position":
            result["position"][entity_id] = int(cfg.get("position", 20))
    return result


def apply_extras(cfg: dict, changes: dict) -> dict:
    """New settings of one cover after a change from the card popup.

    'open' only mirrors the morning rule for older settings, so keep it in step.
    """
    new = {**cfg, **changes}
    if "skip" in changes:
        new["skip_all"] = changes["skip"] == "all"
    elif "skip_all" in changes:
        new["skip"] = "all" if changes["skip_all"] else "none"
    if "morning" in changes:
        new["open"] = changes["morning"] != "manual"
    return new


BATTERY_WARN = 20
BATTERY_LOW = 10


def battery_low(level: float | None, low: bool | None) -> bool:
    """The device's own signal counts; without one a very low level does."""
    if low is not None:
        return low
    return level is not None and level <= BATTERY_LOW


def guard_state(contact: str | None, low: bool) -> str:
    """'open' (never lower), 'weak' (contact not reliable) or 'free'."""
    if contact == "on":
        return "open"
    return "free" if contact == "off" and not low else "weak"


def may_lower(state: str, single: bool) -> bool:
    """A cover with an unreliable contact only follows its own button."""
    return state == "free" or (state == "weak" and single)


def contact_problem(contact: str | None, level: float | None, low: bool) -> str | None:
    """'offline', 'low', 'battery' (below the warning level) or None."""
    if contact not in ("on", "off"):
        return "offline"
    if low:
        return "low"
    return "battery" if level is not None and level < BATTERY_WARN else None
