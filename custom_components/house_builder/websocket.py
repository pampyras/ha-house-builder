"""WebSocket commands used by the card.

house_builder/models/list                      → [{model_id, modified, size}]
house_builder/model/get     {model_id}         → {model}
house_builder/model/save    {model_id, model}  (admin)
house_builder/model/delete  {model_id}         (admin)
house_builder/subscribe                        → events {model_id} when a model is saved or deleted
"""

from __future__ import annotations

import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import Event, HomeAssistant, callback

from .const import DOMAIN, EVENT_SAVED, MODELS_DIR
from .storage import ModelStore, valid_id

_LOGGER = logging.getLogger(__name__)


@callback
def async_register(hass: HomeAssistant) -> None:
    hass.data[DOMAIN]["store"] = ModelStore(hass.config.path(MODELS_DIR))
    for handler in (ws_list, ws_get, ws_save, ws_delete, ws_subscribe):
        websocket_api.async_register_command(hass, handler)


def _store(hass: HomeAssistant) -> ModelStore:
    return hass.data[DOMAIN]["store"]


def _bad_id(connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> bool:
    if valid_id(msg["model_id"]):
        return False
    connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, "model_id: use a-z, 0-9, - and _ (up to 64)")
    return True


@websocket_api.websocket_command({vol.Required("type"): "house_builder/models/list"})
@websocket_api.async_response
async def ws_list(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await hass.async_add_executor_job(_store(hass).list))


@websocket_api.websocket_command({vol.Required("type"): "house_builder/model/get", vol.Required("model_id"): str})
@websocket_api.async_response
async def ws_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if _bad_id(connection, msg):
        return
    try:
        model = await hass.async_add_executor_job(_store(hass).load, msg["model_id"])
    except FileNotFoundError:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, f"model {msg['model_id']} not found")
        return
    except (OSError, ValueError) as err:  # includes YAML errors after a hand edit
        connection.send_error(msg["id"], "read_failed", str(err))
        return
    connection.send_result(msg["id"], {"model": model})


@websocket_api.websocket_command(
    {vol.Required("type"): "house_builder/model/save", vol.Required("model_id"): str, vol.Required("model"): dict}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if _bad_id(connection, msg):
        return
    try:
        await hass.async_add_executor_job(_store(hass).save, msg["model_id"], msg["model"])
    except (OSError, ValueError) as err:
        _LOGGER.error("Could not save house model %s: %s", msg["model_id"], err)
        connection.send_error(msg["id"], "write_failed", str(err))
        return
    hass.bus.async_fire(EVENT_SAVED, {"model_id": msg["model_id"]})
    connection.send_result(msg["id"])


@websocket_api.websocket_command({vol.Required("type"): "house_builder/model/delete", vol.Required("model_id"): str})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if _bad_id(connection, msg):
        return
    try:
        await hass.async_add_executor_job(_store(hass).delete, msg["model_id"])
    except FileNotFoundError:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, f"model {msg['model_id']} not found")
        return
    hass.bus.async_fire(EVENT_SAVED, {"model_id": msg["model_id"], "deleted": True})
    connection.send_result(msg["id"])


@websocket_api.websocket_command({vol.Required("type"): "house_builder/subscribe"})
@callback
def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Open cards reload a model when it is saved elsewhere (works for non-admin users too)."""

    @callback
    def forward(event: Event) -> None:
        connection.send_message(websocket_api.event_message(msg["id"], dict(event.data)))

    connection.subscriptions[msg["id"]] = hass.bus.async_listen(EVENT_SAVED, forward)
    connection.send_result(msg["id"])
