from datetime import datetime

import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_mock_service,
)

from custom_components.shutter_plan import logic

COVERS = {
    "cover.normal": {"open": True, "evening": "close"},
    "cover.deko": {"open": True, "evening": "midnight"},
    "cover.bed": {"open": True, "evening": "position", "position": 18},
    "cover.door": {"open": True, "evening": "manual"},
}
MON = lambda h, m: datetime(2026, 12, 7, h, m)


@pytest.fixture(autouse=True)
def _enable(enable_custom_integrations):
    yield


def test_windows():
    d = logic.default_data()
    assert logic.due(d, "tick", MON(6, 0), False) is None
    assert logic.due(d, "tick", MON(6, 0), True) == "morning"
    assert logic.due(d, "sunrise", MON(7, 0), True) == "morning"
    assert logic.due(d, "sunrise", MON(8, 30), True) is None
    assert logic.due(d, "tick", MON(8, 0), False) == "morning"
    assert logic.due(d, "sunset", MON(17, 30), False) == "evening"
    assert logic.due(d, "tick", MON(22, 0), True) == "evening"
    d["covers"] = {"cover.a": {"evening": "midnight"}, "cover.b": {"evening": "midnight", "time": "21:15"}}
    assert logic.timed(d, MON(0, 0)) == ["cover.a"]
    assert logic.timed(d, MON(21, 15)) == ["cover.b"]
    assert logic.timed(d, MON(21, 16)) == []
    d["done"]["morning"] = "2026-12-07"
    assert logic.due(d, "tick", MON(8, 0), False) is None


def test_presence_and_plan():
    assert logic.nobody_home(["not_home", "Work"])
    assert not logic.nobody_home(["not_home", "home"])
    assert not logic.nobody_home(["unknown"])
    assert logic.plan(COVERS, "evening") == {"open": [], "close": ["cover.normal"], "position": {"cover.bed": 18}, "raise": {}}
    assert logic.plan(COVERS, "timed")["close"] == ["cover.deko"]
    assert len(logic.plan(COVERS, "morning")["open"]) == 4


async def test_integration(hass, hass_ws_client, freezer):
    from homeassistant.setup import async_setup_component

    await hass.config.async_set_time_zone("Europe/Berlin")
    assert await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain="shutter_plan", data={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "shutter_plan/save", "enabled": True, "persons": ["person.a"], "covers": COVERS})
    assert (await client.receive_json())["success"]
    await client.send_json({"id": 2, "type": "shutter_plan/save", "morning": {"mon": ["09:00", "08:00"]}})
    assert not (await client.receive_json())["success"]

    freezer.move_to("2026-12-07 20:00:00+01:00")
    close = async_mock_service(hass, "cover", "close_cover")
    pos = async_mock_service(hass, "cover", "set_cover_position")
    hass.states.async_set("cover.bed", "open", {"current_position": 100, "supported_features": 15})
    hass.states.async_set("person.a", "home")
    hass.states.async_set("sun.sun", "above_horizon")
    hass.states.async_set("sun.sun", "below_horizon")
    await hass.async_block_till_done()
    manager = hass.data["shutter_plan"]
    manager.data["evening"]["mon"] = ["17:00", "22:00"]
    hass.states.async_set("sun.sun", "above_horizon")
    hass.states.async_set("sun.sun", "below_horizon")
    await hass.async_block_till_done()
    assert not close and not pos  # someone is home

    hass.states.async_set("person.a", "not_home")
    hass.states.async_set("sun.sun", "above_horizon")
    hass.states.async_set("sun.sun", "below_horizon")
    await hass.async_block_till_done()
    assert close[0].data["entity_id"] == ["cover.normal"]
    assert pos[0].data == {"entity_id": "cover.bed", "position": 18}

    hass.states.async_set("sun.sun", "above_horizon")
    hass.states.async_set("sun.sun", "below_horizon")
    await hass.async_block_till_done()
    assert len(close) == 1  # only once per day
    await client.send_json({"id": 3, "type": "shutter_plan/move", "direction": "down", "entities": ["cover.deko", "cover.normal", "cover.other"]})
    assert (await client.receive_json())["success"]
    assert sorted(close[-1].data["entity_id"]) == ["cover.deko", "cover.normal"]
    assert await hass.config_entries.async_unload(entry.entry_id)


def test_skip_all_only_affects_buttons():
    from custom_components.shutter_plan import logic

    covers = {"cover.a": {"open": True, "evening": "close", "skip_all": True}}
    assert logic.plan(covers, "up")["open"] == []
    assert logic.plan(covers, "down")["close"] == []
    assert logic.plan(covers, "morning")["open"] == ["cover.a"]
    assert logic.plan(covers, "evening")["close"] == ["cover.a"]


def test_morning_rules():
    from custom_components.shutter_plan import logic

    d = logic.default_data()
    d["covers"] = {
        "cover.old": {"open": True, "evening": "close"},
        "cover.time": {"open": True, "evening": "close", "morning": "time", "morning_time": "07:15"},
        "cover.part": {"open": True, "evening": "close", "morning": "position", "morning_position": 40},
        "cover.hand": {"open": False, "evening": "close", "morning": "manual"},
    }
    morning = logic.plan(d["covers"], "morning")
    assert morning["open"] == ["cover.old"] and morning["raise"] == {"cover.part": 40}
    monday = MON(7, 15)
    assert logic.timed_open(d, monday) == ["cover.time"]
    assert logic.plan({"cover.time": d["covers"]["cover.time"]}, "timed_open")["open"] == ["cover.time"]
    # The buttons ignore the morning rules.
    assert logic.plan(d["covers"], "up")["open"] == ["cover.old", "cover.time", "cover.part", "cover.hand"]


def test_presence_rules():
    from custom_components.shutter_plan import logic

    mixed = ["home", "not_home"]
    assert not logic.presence_ok(mixed, "all_away")
    assert logic.presence_ok(mixed, "any_away")
    assert logic.presence_ok(mixed, "any_home")
    assert not logic.presence_ok(mixed, "all_home")
    assert logic.presence_ok(mixed, "always")
    assert logic.presence_ok([], "all_home")
    assert not logic.presence_ok(["unknown"], "any_home")
    assert not logic.presence_ok(["unknown"], "any_away")


def test_apply_extras_keeps_open_in_step():
    cfg = {"open": True, "evening": "close"}
    new = logic.apply_extras(cfg, {"morning": "manual", "skip_all": True})
    assert new["open"] is False and new["skip_all"] is True and new["evening"] == "close"
    assert cfg == {"open": True, "evening": "close"}
    assert logic.apply_extras(cfg, {"evening": "position", "position": 30})["open"] is True


def test_skip_by_direction():
    covers = {
        "cover.up": {"open": True, "evening": "close", "skip": "up"},
        "cover.down": {"open": True, "evening": "close", "skip": "down"},
        "cover.all": {"open": True, "evening": "close", "skip_all": True},
        "cover.none": {"open": True, "evening": "close", "skip": "none", "skip_all": True},
    }
    assert sorted(logic.plan(covers, "up")["open"]) == ["cover.down", "cover.none"]
    assert sorted(logic.plan(covers, "down")["close"]) == ["cover.none", "cover.up"]
    assert len(logic.plan(covers, "evening")["close"]) == 4
    new = logic.apply_extras({"open": True, "evening": "close"}, {"skip": "all"})
    assert new["skip_all"] is True
    new = logic.apply_extras(new, {"skip": "down"})
    assert new["skip_all"] is False and new["skip"] == "down"


def test_buttons_ignore_automation_unless_like_auto():
    covers = {
        "cover.hand": {"open": False, "evening": "manual", "morning": "manual", "skip": "down"},
        "cover.like": {"open": True, "evening": "position", "morning": "manual", "skip": "auto",
                       "morning_position": 60, "position": 30},
        "cover.time": {"open": True, "evening": "midnight", "morning": "time", "skip": "auto"},
    }
    up = logic.plan(covers, "up")
    assert up["open"] == ["cover.hand", "cover.time"] and up["raise"] == {}
    down = logic.plan(covers, "down")
    assert down["close"] == ["cover.time"] and down["position"] == {"cover.like": 30}
    assert logic.skip_of({"skip": "partial"}) == "auto"
