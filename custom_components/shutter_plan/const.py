"""Constants for Shutter Card."""

DOMAIN = "shutter_plan"
VERSION = "0.20.3"
STORAGE_KEY = DOMAIN
STORAGE_VERSION = 1
DAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")
MODES = ("close", "midnight", "position", "manual")
RULES = ("all_away", "any_away", "any_home", "all_home", "always")
MORNING_MODES = ("auto", "time", "position", "manual")
CARD_URL = f"/{DOMAIN}/shutter-plan-card.js"
