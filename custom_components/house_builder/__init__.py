"""House Builder: the 3D house card and its model files.

The integration serves the card (no separate dashboard resource is needed) and stores house models
as YAML files in /config/house_builder/. The card picks a file with `model_file: <name>`.
"""

from __future__ import annotations

from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from . import websocket
from .const import DOMAIN, URL_CARD


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    data = hass.data.setdefault(DOMAIN, {})
    if not data.get("ready"):  # static paths and commands can be registered only once per HA run
        integration = await async_get_integration(hass, DOMAIN)
        card = Path(__file__).parent / "frontend" / "house-builder-card.js"
        await hass.http.async_register_static_paths([StaticPathConfig(URL_CARD, str(card), True)])
        add_extra_js_url(hass, f"{URL_CARD}?v={integration.version}")
        websocket.async_register(hass)
        data["ready"] = True
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    # The card file and the commands stay until Home Assistant restarts.
    return True
