"""Shutter Card: time and sun based shutter control with per-window rules."""

from __future__ import annotations

from pathlib import Path

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv

from .const import CARD_URL, DAYS, DOMAIN, MODES, MORNING_MODES, RULES, VERSION
from . import logic
from .manager import ShutterPlan


def _window(value):
    if value is None:
        return None
    start, end = vol.Schema(vol.ExactSequence([str, str]))(value)
    for item in (start, end):
        if not (len(item) == 5 and cv.time(item)):
            raise vol.Invalid("time must be HH:MM")
    if not "00:00" < start < end:
        raise vol.Invalid("window must start after 00:00 and before its end")
    return [start, end]


CLOCK = vol.All(str, vol.Match(r"^([01]\d|2[0-3]):[0-5]\d$"))
WEEK = vol.Schema({vol.In(DAYS): _window})
COVER = vol.Schema(
    {
        vol.Required("open"): bool,
        vol.Required("evening"): vol.In(MODES),
        vol.Optional("position", default=20): vol.All(int, vol.Range(0, 100)),
        vol.Optional("skip_all", default=False): bool,
        vol.Optional("skip"): vol.In(logic.SKIPS),
        vol.Optional("favorite", default=False): bool,
        vol.Optional("morning"): vol.In(MORNING_MODES),
        vol.Optional("morning_time", default="07:00"): CLOCK,
        vol.Optional("morning_position", default=50): vol.All(int, vol.Range(0, 100)),
        vol.Optional("time", default="00:00"): CLOCK,
        vol.Optional("contact"): cv.entity_domain("binary_sensor"),
        vol.Optional("lock"): bool,
    }
)


EXTRAS = vol.Schema(
    {
        vol.Optional("morning"): vol.In(MORNING_MODES),
        vol.Optional("morning_time"): CLOCK,
        vol.Optional("morning_position"): vol.All(int, vol.Range(0, 100)),
        vol.Optional("evening"): vol.In(MODES),
        vol.Optional("time"): CLOCK,
        vol.Optional("position"): vol.All(int, vol.Range(0, 100)),
        vol.Optional("skip_all"): bool,
        vol.Optional("skip"): vol.In(logic.SKIPS),
    }
)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    manager = ShutterPlan(hass)
    await manager.async_start()
    if DOMAIN not in hass.data:
        # Register once per run: card file and websocket commands.
        path = Path(__file__).parent / "frontend" / "shutter-plan-card.js"
        await hass.http.async_register_static_paths(
            [StaticPathConfig(CARD_URL, str(path), False)]
        )
        add_extra_js_url(hass, f"{CARD_URL}?v={VERSION}")
        for command in (ws_get, ws_save, ws_move, ws_favorite, ws_auto, ws_cover, ws_drive):
            websocket_api.async_register_command(hass, command)
    hass.data[DOMAIN] = manager
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    if manager := hass.data.get(DOMAIN):
        manager.async_stop()
        hass.data[DOMAIN] = None
    return True


def _manager(hass, connection, msg) -> ShutterPlan | None:
    manager = hass.data.get(DOMAIN)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "Shutter Card is not loaded")
    return manager


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/get"})
@websocket_api.async_response
async def ws_get(hass, connection, msg):
    if manager := _manager(hass, connection, msg):
        connection.send_result(msg["id"], manager.data)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/save",
        vol.Optional("enabled"): bool,
        vol.Optional("auto_everyone"): bool,
        vol.Optional("persons"): [cv.entity_domain("person")],
        vol.Optional("when"): {vol.In(("morning", "evening")): vol.In(RULES)},
        vol.Optional("morning"): WEEK,
        vol.Optional("evening"): WEEK,
        vol.Optional("notify"): [cv.slug],
        vol.Optional("covers"): {cv.entity_domain("cover"): COVER},
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_save(hass, connection, msg):
    if manager := _manager(hass, connection, msg):
        await manager.async_save(
            {k: v for k, v in msg.items() if k not in ("id", "type")}
        )
        connection.send_result(msg["id"], manager.data)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/move",
        vol.Required("direction"): vol.In(("up", "down")),
        vol.Optional("entities"): [cv.entity_domain("cover")],
    }
)
@websocket_api.async_response
async def ws_move(hass, connection, msg):
    if manager := _manager(hass, connection, msg):
        await manager.async_move(msg["direction"], msg.get("entities"))
        connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/drive",
        vol.Required("entities"): [cv.entity_domain("cover")],
        vol.Required("position"): vol.All(int, vol.Range(0, 100)),
        vol.Optional("single", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_drive(hass, connection, msg):
    """Move covers with a contact; lowering only while the contact allows it."""
    if manager := _manager(hass, connection, msg):
        blocked = await manager.async_drive(msg["entities"], msg["position"], msg["single"])
        connection.send_result(msg["id"], {"blocked": blocked})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/favorite",
        vol.Required("entity_id"): cv.entity_domain("cover"),
        vol.Required("favorite"): bool,
    }
)
@websocket_api.async_response
async def ws_favorite(hass, connection, msg):
    """Mark or unmark a favorite; open to every user on purpose."""
    if manager := _manager(hass, connection, msg):
        covers = {k: dict(v) for k, v in manager.data["covers"].items()}
        if msg["entity_id"] not in covers:
            connection.send_error(msg["id"], "not_found", "Cover is not managed")
            return
        covers[msg["entity_id"]]["favorite"] = msg["favorite"]
        await manager.async_save({"covers": covers})
        connection.send_result(msg["id"], manager.data)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/auto", vol.Required("enabled"): bool}
)
@websocket_api.async_response
async def ws_auto(hass, connection, msg):
    """Switch the automation; non-admins only if the setting allows it."""
    if manager := _manager(hass, connection, msg):
        if not (connection.user.is_admin or manager.data.get("auto_everyone")):
            connection.send_error(
                msg["id"], "unauthorized", "Only administrators may switch the automation"
            )
            return
        await manager.async_save({"enabled": msg["enabled"]})
        connection.send_result(msg["id"], manager.data)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cover",
        vol.Required("entity_id"): cv.entity_domain("cover"),
        vol.Required("changes"): EXTRAS,
    }
)
@websocket_api.async_response
async def ws_cover(hass, connection, msg):
    """Change the automation extras of one cover from the card popup.

    Same permission as the automation switch: administrators, or everyone if allowed.
    """
    if manager := _manager(hass, connection, msg):
        if not (connection.user.is_admin or manager.data.get("auto_everyone")):
            connection.send_error(
                msg["id"], "unauthorized", "Only administrators may change these settings"
            )
            return
        covers = {k: dict(v) for k, v in manager.data["covers"].items()}
        if msg["entity_id"] not in covers:
            connection.send_error(msg["id"], "not_found", "Cover is not managed")
            return
        covers[msg["entity_id"]] = logic.apply_extras(covers[msg["entity_id"]], msg["changes"])
        await manager.async_save({"covers": covers})
        connection.send_result(msg["id"], manager.data)
