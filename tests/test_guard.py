from datetime import timedelta

import pytest
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
    async_mock_service,
)

from custom_components.shutter_plan import logic

DOOR, FREE, CONTACT = "cover.door", "cover.free", "binary_sensor.contact"
RULE = {"open": True, "evening": "close"}


@pytest.fixture(autouse=True)
def _enable(enable_custom_integrations):
    yield


@pytest.fixture
async def env(hass, hass_ws_client):
    from homeassistant.setup import async_setup_component

    assert await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain="shutter_plan", data={})
    entry.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(config_entry_id=entry.entry_id, identifiers={("x", "1")})
    reg = er.async_get(hass)
    for domain, name, cls in (("binary_sensor", "contact", "door"), ("binary_sensor", "low", "battery"), ("sensor", "level", "battery")):
        reg.async_get_or_create(domain, "x", name, suggested_object_id=name, device_id=device.id, original_device_class=cls)
    hass.states.async_set(CONTACT, "off", {"friendly_name": "Kontakt"})
    hass.states.async_set("binary_sensor.low", "off")
    hass.states.async_set("sensor.level", "90")
    for c in (DOOR, FREE):
        hass.states.async_set(c, "open", {"current_position": 60, "supported_features": 15})
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    client = await hass_ws_client(hass)

    class Env:
        n = 0
        close = async_mock_service(hass, "cover", "close_cover")
        open = async_mock_service(hass, "cover", "open_cover")
        pos = async_mock_service(hass, "cover", "set_cover_position")
        stop = async_mock_service(hass, "cover", "stop_cover")
        msg = async_mock_service(hass, "notify", "mobile_app_x")
        manager = hass.data["shutter_plan"]

        async def ws(self, kind, **data):
            self.n += 1
            await client.send_json({"id": self.n, "type": f"shutter_plan/{kind}", **data})
            answer = await client.receive_json()
            await hass.async_block_till_done()
            assert answer["success"], answer
            return answer["result"]

        def closed(self):
            out = [e for call in self.close for e in call.data["entity_id"]] if self.close and isinstance(self.close[0].data["entity_id"], list) else [c.data["entity_id"] for c in self.close]
            self.close.clear()
            return sorted(out)

    e = Env()
    await e.ws("save", notify=["mobile_app_x"], covers={DOOR: {**RULE, "contact": CONTACT}, FREE: RULE})
    return e


async def test_closed_contact_moves_everything(hass, env):
    await env.ws("move", direction="down")
    assert env.closed() == [DOOR, FREE]
    assert await env.ws("drive", entities=[DOOR], position=0, single=True) == {"blocked": []}
    assert env.closed() == [DOOR]
    assert not env.msg


@pytest.mark.parametrize("action", ["down", "evening"])
async def test_open_contact_blocks_lowering(hass, env, action):
    hass.states.async_set(CONTACT, "on", {"friendly_name": "Kontakt"})
    await env.manager.async_move(action)
    await hass.async_block_till_done()
    assert env.closed() == [FREE]
    assert len(env.msg) == 1 and "Kontakt ist offen" in env.msg[0].data["message"]
    for pos in (0, 30):
        assert await env.ws("drive", entities=[DOOR], position=pos, single=True) == {"blocked": [DOOR]}
    assert not env.close and not env.pos and not env.stop
    # Up is always possible.
    await env.ws("drive", entities=[DOOR], position=80, single=True)
    assert env.pos[0].data["position"] == 80
    await env.ws("move", direction="up")
    assert DOOR in env.open[0].data["entity_id"]


async def test_target_while_moving_counts_as_lowering(hass, env):
    hass.states.async_set(CONTACT, "on")
    hass.states.async_set(DOOR, "opening", {"current_position": 0, "supported_features": 15})
    assert (await env.ws("drive", entities=[DOOR], position=30, single=True))["blocked"] == [DOOR]


@pytest.mark.parametrize("case", ["low", "unavailable", "unknown", "gone"])
async def test_weak_contact_only_single(hass, env, case):
    if case == "low":
        hass.states.async_set("binary_sensor.low", "on")
    elif case == "gone":
        hass.states.async_remove(CONTACT)
    else:
        hass.states.async_set(CONTACT, case)
    await env.manager.async_move("evening")
    await env.ws("move", direction="down")
    assert env.closed() == [FREE, FREE]
    assert (await env.ws("drive", entities=[DOOR], position=0))["blocked"] == [DOOR]
    assert (await env.ws("drive", entities=[DOOR], position=0, single=True))["blocked"] == []
    assert env.closed() == [DOOR]
    assert len(env.msg) == 1


async def test_partial_evening(hass, env):
    env.manager.data["covers"][DOOR] = {**RULE, "evening": "position", "position": 20, "contact": CONTACT}
    hass.states.async_set(CONTACT, "on")
    await env.manager.async_move("evening")
    assert not env.pos
    hass.states.async_set(CONTACT, "off")
    await env.manager.async_move("evening")
    assert env.pos[0].data == {"entity_id": DOOR, "position": 20}


async def test_stop_when_opened_or_started_elsewhere(hass, env):
    hass.states.async_set(DOOR, "closing", {"current_position": 50})
    await hass.async_block_till_done()
    assert not env.stop
    hass.states.async_set(CONTACT, "on")
    await hass.async_block_till_done()
    assert env.stop[0].data["entity_id"] == [DOOR] or env.stop[0].data["entity_id"] == DOOR
    assert len(env.msg) == 1
    env.stop.clear()
    hass.states.async_set(DOOR, "open", {"current_position": 45})
    hass.states.async_set(DOOR, "opening", {"current_position": 45})
    await hass.async_block_till_done()
    assert not env.stop
    hass.states.async_set(DOOR, "closing", {"current_position": 60})
    await hass.async_block_till_done()
    assert env.stop
    env.stop.clear()
    hass.states.async_set(FREE, "closing")
    await hass.async_block_till_done()
    assert not env.stop


async def test_health_messages_once(hass, env):
    async def wait(minutes):
        await hass.async_block_till_done()
        wait.now += timedelta(minutes=minutes)
        async_fire_time_changed(hass, wait.now)
        await hass.async_block_till_done()
    wait.now = dt_util.utcnow()

    hass.states.async_set(CONTACT, "unavailable")
    await wait(5)
    hass.states.async_set(CONTACT, "off")
    await wait(20)
    assert not env.msg
    hass.states.async_set("sensor.level", "19")
    await wait(11)
    hass.states.async_set("sensor.level", "18")
    await wait(11)
    assert len(env.msg) == 1 and "19" in env.msg[0].data["message"]
    hass.states.async_set("binary_sensor.low", "on")
    await wait(11)
    assert len(env.msg) == 2
    hass.states.async_set("binary_sensor.low", "off")
    hass.states.async_set("sensor.level", "100")
    await hass.async_block_till_done()
    assert env.manager.data["warned"] == {}
    hass.states.async_set(CONTACT, "unavailable")
    await wait(11)
    assert len(env.msg) == 3 and "Nicht erreichbar" in env.msg[2].data["message"]


async def test_already_closed_is_silent_and_removal_frees(hass, env):
    hass.states.async_set(CONTACT, "on")
    hass.states.async_set(DOOR, "closed", {"current_position": 0})
    await env.manager.async_move("evening")
    assert not env.msg
    await env.ws("save", covers={DOOR: RULE, FREE: RULE})
    env.close.clear()
    hass.states.async_set(DOOR, "closing", {"current_position": 50})
    await env.ws("move", direction="down")
    assert env.closed() == [DOOR, FREE] and not env.stop


def test_low_level_without_own_signal():
    assert logic.battery_low(9, None) and not logic.battery_low(9, False) and not logic.battery_low(None, None)


async def test_contact_without_lock_only_shows(hass, env):
    await env.ws("save", covers={DOOR: {**RULE, "contact": CONTACT, "lock": False}, FREE: RULE})
    hass.states.async_set(CONTACT, "on")
    await env.ws("move", direction="down")
    assert env.closed() == [DOOR, FREE]
    hass.states.async_set(DOOR, "closing", {"current_position": 50})
    await hass.async_block_till_done()
    assert not env.stop and not env.msg
