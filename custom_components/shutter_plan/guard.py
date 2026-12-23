"""Contact guard: a cover with a contact is only lowered while the contact is closed.

Raising is never blocked. Without a contact nothing changes for a cover.
"""

from __future__ import annotations

from datetime import datetime, timedelta

from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_call_later, async_track_state_change_event
from homeassistant.util import dt as dt_util

from . import logic

# A sensor may be gone for a moment (restart, radio); only a lasting problem is reported.
HEALTH_DELAY = 600
REPEAT = timedelta(seconds=30)


class Guard:
    """Decides whether a cover may be lowered, stops it if needed and sends messages."""

    def __init__(self, hass: HomeAssistant, manager) -> None:
        self.hass = hass
        self.manager = manager
        self._unsub = None
        self._timers: dict = {}
        self._sent: dict[tuple[str, str], datetime] = {}

    # Set up -----------------------------------------------------------------

    def contacts(self) -> dict[str, str]:
        """Cover -> contact, only covers whose contact locks."""
        return {
            cover: cfg["contact"]
            for cover, cfg in self.manager.data["covers"].items()
            # Without "lock" (0.21) a contact always locks; false only shows its state.
            if cfg.get("contact") and cfg.get("lock", True)
        }

    @callback
    def async_start(self) -> None:
        """(Re)start listening; called after every change of the settings."""
        self.async_stop()
        contacts = self.contacts()
        if not contacts:
            return
        watched = set(contacts) | set(contacts.values())
        for contact in contacts.values():
            watched.update(self._battery_entities(contact))
        self._unsub = async_track_state_change_event(self.hass, sorted(watched), self._changed)
        for contact in set(contacts.values()):
            self._check_health(contact)

    @callback
    def async_stop(self) -> None:
        if self._unsub:
            self._unsub()
            self._unsub = None
        while self._timers:
            self._timers.popitem()[1]()

    # State ------------------------------------------------------------------

    def _battery_entities(self, contact: str) -> list[str]:
        """Battery entities that belong to the same device as the contact."""
        registry = er.async_get(self.hass)
        entry = registry.async_get(contact)
        if not entry or not entry.device_id:
            return []
        return [
            item.entity_id
            for item in er.async_entries_for_device(registry, entry.device_id)
            if item.domain in ("sensor", "binary_sensor")
            and "battery" in (item.device_class, item.original_device_class)
        ]

    def _battery(self, contact: str) -> tuple[float | None, bool]:
        """Battery level in percent (if known) and whether the device calls it low."""
        level, low = None, None
        for entity_id in self._battery_entities(contact):
            state = self.hass.states.get(entity_id)
            if state is None:
                continue
            if entity_id.startswith("binary_sensor."):
                if state.state in ("on", "off"):
                    low = state.state == "on"
            else:
                try:
                    level = float(state.state)
                except ValueError:
                    pass
        return level, logic.battery_low(level, low)

    def _contact(self, contact: str) -> str | None:
        state = self.hass.states.get(contact)
        return state.state if state else None

    def state(self, cover: str) -> str:
        """'free', 'open' or 'weak' (contact not reliable); 'free' without a contact."""
        contact = self.contacts().get(cover)
        if not contact:
            return "free"
        return logic.guard_state(self._contact(contact), self._battery(contact)[1])

    # Commands ---------------------------------------------------------------

    async def async_allow(self, covers: list[str], single: bool = False) -> list[str]:
        """Covers that may be lowered now; a message is sent for each blocked one."""
        allowed = []
        for cover in covers:
            state = self.state(cover)
            if logic.may_lower(state, single):
                allowed.append(cover)
            elif (now := self.hass.states.get(cover)) is None or now.state != "closed":
                # Already closed: nothing to report.
                await self._report_blocked(cover, state)
        return allowed

    def lowers(self, cover: str, target: int) -> bool:
        """Would this target move the cover down? If in doubt: yes."""
        if target >= 100:
            return False
        state = self.hass.states.get(cover)
        current = state.attributes.get("current_position") if state else None
        if current is None or state.state in ("opening", "closing"):
            # The reported position is only reliable while the cover stands still.
            return True
        return target < current

    # Events -----------------------------------------------------------------

    async def _changed(self, event: Event) -> None:
        entity_id = event.data["entity_id"]
        contacts = self.contacts()
        for cover, contact in contacts.items():
            if entity_id not in (cover, contact):
                continue
            state = self.hass.states.get(cover)
            if state and state.state == "closing" and self._contact(contact) == "on":
                # Repeated on every report until the cover stands still.
                await self.hass.services.async_call(
                    "cover", "stop_cover", {"entity_id": cover}
                )
                await self._notify(
                    cover, "stop", f"Gestoppt: {self._name(contact)} ist offen."
                )
        for contact in set(contacts.values()):
            if entity_id == contact or entity_id in self._battery_entities(contact):
                self._check_health(contact)

    # Battery and radio ------------------------------------------------------

    def _problem(self, contact: str) -> str | None:
        level, low = self._battery(contact)
        return logic.contact_problem(self._contact(contact), level, low)

    @callback
    def _check_health(self, contact: str) -> None:
        """Report a lasting problem once; forget it when the contact is fine again."""
        warned = self.manager.data.setdefault("warned", {})
        problem = self._problem(contact)
        if timer := self._timers.pop(contact, None):
            if problem and problem != warned.get(contact):
                # Keep the running timer, so frequent reports do not postpone the message.
                self._timers[contact] = timer
                return
            timer()
        if problem is None:
            level = self._battery(contact)[0]
            # A little distance, so a level around the limit does not report again and again.
            if contact in warned and (level is None or level >= logic.BATTERY_WARN + 5):
                del warned[contact]
                self.hass.async_create_task(self.manager.async_store())
            return
        if problem == warned.get(contact):
            return

        async def later(_now) -> None:
            self._timers.pop(contact, None)
            now = self._problem(contact)
            if now is None or now == warned.get(contact):
                return
            warned[contact] = now
            await self.manager.async_store()
            level = self._battery(contact)[0]
            percent = f" ({round(level)} %)" if level is not None else ""
            text = {
                "battery": f"Batterie wird schwächer{percent}. Bitte bald wechseln.",
                "low": f"Batterie schwach{percent}. Der Rollladen schließt nur noch mit der Einzeltaste.",
                "offline": "Nicht erreichbar. Der Rollladen schließt nur noch mit der Einzeltaste.",
            }[now]
            await self._notify(contact, now, text)

        self._timers[contact] = async_call_later(self.hass, HEALTH_DELAY, later)

    # Messages ---------------------------------------------------------------

    def _name(self, entity_id: str) -> str:
        state = self.hass.states.get(entity_id)
        return state.name if state else entity_id

    async def _report_blocked(self, cover: str, state: str) -> None:
        contact = self.contacts()[cover]
        if state == "open":
            text = f"Nicht geschlossen: {self._name(contact)} ist offen."
        else:
            offline = self._contact(contact) not in ("on", "off")
            reason = "ist nicht erreichbar" if offline else "hat eine schwache Batterie"
            text = f"Nicht geschlossen: {self._name(contact)} {reason}. Mit der Einzeltaste geht es weiterhin."
        await self._notify(cover, state, text)

    async def _notify(self, entity_id: str, kind: str, text: str) -> None:
        now = dt_util.utcnow()
        last = self._sent.get((entity_id, kind))
        if last and now - last < REPEAT:
            return
        self._sent[(entity_id, kind)] = now
        title = self._name(entity_id)
        targets = [
            name
            for name in self.manager.data.get("notify", [])
            if self.hass.services.has_service("notify", name)
        ]
        if not targets:
            # Nobody chosen (or the device is gone): show it in Home Assistant instead.
            await self.hass.services.async_call(
                "persistent_notification",
                "create",
                {"title": title, "message": text, "notification_id": f"shutter_plan_{entity_id}"},
            )
            return
        for name in targets:
            await self.hass.services.async_call(
                "notify", name, {"title": title, "message": text}
            )
