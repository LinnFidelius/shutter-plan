"""Constants for Shutter Plan."""

DOMAIN = "shutter_plan"
VERSION = "0.6.0"
STORAGE_KEY = DOMAIN
STORAGE_VERSION = 1
DAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")
MODES = ("close", "midnight", "position", "manual")
MORNING_MODES = ("auto", "time", "position", "manual")
CARD_URL = f"/{DOMAIN}/shutter-plan-card.js"
