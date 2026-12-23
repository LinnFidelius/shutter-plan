"""Connects the logic to Home Assistant."""

from __future__ import annotations

from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.event import (
    async_track_state_change_event,
    async_track_time_change,
)
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from . import logic
from .const import STORAGE_KEY, STORAGE_VERSION
from .guard import Guard


class ShutterPlan:
    """Holds settings, listens for time and sun, moves covers."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.data = logic.default_data()
        self.guard = Guard(hass, self)
        self._unsub: list = []

    async def async_start(self) -> None:
        self.data.update(await self.store.async_load() or {})
        self._unsub = [
            async_track_time_change(self.hass, self._tick, second=0),
            async_track_state_change_event(self.hass, ["sun.sun"], self._sun),
        ]
        self.guard.async_start()

    @callback
    def async_stop(self) -> None:
        while self._unsub:
            self._unsub.pop()()
        self.guard.async_stop()

    async def async_save(self, changes: dict) -> None:
        self.data.update(changes)
        await self.async_store()
        if "covers" in changes:
            self.guard.async_start()

    async def async_store(self) -> None:
        await self.store.async_save(self.data)

    async def _tick(self, now) -> None:
        await self._evaluate("tick", dt_util.as_local(now))

    async def _sun(self, event: Event) -> None:
        old, new = event.data.get("old_state"), event.data.get("new_state")
        if not old or not new or old.state == new.state:
            return
        name = {"above_horizon": "sunrise", "below_horizon": "sunset"}.get(new.state)
        if name:
            await self._evaluate(name, dt_util.now())

    async def _evaluate(self, event: str, now) -> None:
        if not self.data["enabled"]:
            return
        sun = self.hass.states.get("sun.sun")
        if sun is None:
            return
        action = logic.due(self.data, event, now, sun.state == "above_horizon")
        timed = logic.timed(self.data, now) if event == "tick" else []
        opening = logic.timed_open(self.data, now) if event == "tick" else []
        if action is None and not timed and not opening:
            return
        states = [
            state.state if (state := self.hass.states.get(p)) else None
            for p in self.data["persons"]
        ]
        when = self.data.get("when", {})
        allowed = {
            part: logic.presence_ok(states, when.get(part, "all_away"))
            for part in ("morning", "evening")
        }
        if action and not allowed[action]:
            action = None
        if not allowed["evening"]:
            timed = []
        if not allowed["morning"]:
            opening = []
        if action:
            # Mark first, so a second trigger in the same minute does nothing.
            self.data["done"] = {**self.data["done"], action: now.date().isoformat()}
            await self.store.async_save(self.data)
            await self.async_move(action)
        if timed:
            await self.async_move("timed", timed)
        if opening:
            await self.async_move("timed_open", opening)

    async def async_move(self, action: str, only: list[str] | None = None) -> None:
        covers = self.data["covers"]
        if only is not None:
            covers = {k: v for k, v in covers.items() if k in only}
        moves = logic.plan(covers, action)
        # Covers with a contact are only lowered while it is closed.
        moves["close"] = await self.guard.async_allow(moves["close"])
        lower = [k for k, v in moves["position"].items() if self.guard.lowers(k, v)]
        allowed = await self.guard.async_allow(lower)
        moves["position"] = {
            k: v for k, v in moves["position"].items() if k not in lower or k in allowed
        }
        for service, key in (("open_cover", "open"), ("close_cover", "close")):
            if moves[key]:
                await self.hass.services.async_call(
                    "cover", service, {"entity_id": moves[key]}
                )
        for entity_id, target in moves["raise"].items():
            state = self.hass.states.get(entity_id)
            current = state.attributes.get("current_position") if state else None
            if state and not state.attributes.get("supported_features", 0) & 4:
                # No position support: move fully instead of partly.
                await self.hass.services.async_call("cover", "open_cover", {"entity_id": entity_id})
                continue
            # Never drive downwards in the morning.
            if current is not None and current >= target:
                continue
            # Position not reliable: only with the contact closed.
            if self.guard.lowers(entity_id, target) and not await self.guard.async_allow([entity_id]):
                continue
            await self.hass.services.async_call(
                "cover",
                "set_cover_position",
                {"entity_id": entity_id, "position": target},
            )
        for entity_id, target in moves["position"].items():
            state = self.hass.states.get(entity_id)
            current = state.attributes.get("current_position") if state else None
            if state and not state.attributes.get("supported_features", 0) & 4:
                # No position support: move fully instead of partly.
                await self.hass.services.async_call("cover", "close_cover", {"entity_id": entity_id})
                continue
            # Never drive upwards in the evening.
            if current is not None and current <= target:
                continue
            await self.hass.services.async_call(
                "cover",
                "set_cover_position",
                {"entity_id": entity_id, "position": target},
            )

    async def async_drive(self, entities: list[str], position: int, single: bool) -> list[str]:
        """Move covers to a position on request of the card; returns the ones left out."""
        down = [e for e in entities if self.guard.lowers(e, position)]
        allowed = await self.guard.async_allow(down, single)
        blocked = [e for e in down if e not in allowed]
        for entity_id in entities:
            if entity_id in blocked:
                continue
            state = self.hass.states.get(entity_id)
            if position in (0, 100) or not state or not state.attributes.get("supported_features", 0) & 4:
                service = "open_cover" if position >= 50 else "close_cover"
                await self.hass.services.async_call("cover", service, {"entity_id": entity_id})
            else:
                await self.hass.services.async_call(
                    "cover", "set_cover_position", {"entity_id": entity_id, "position": position}
                )
        return blocked
