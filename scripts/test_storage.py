"""Tests for custom_components/house_builder/storage.py (needs only PyYAML): python scripts/test_storage.py"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "custom_components", "house_builder"))
from storage import ModelStore, dumps, loads, valid_id  # noqa: E402

model = {
    "v": 3, "north": [0, -1], "site": {"pts": [[-12, -10], [12, -10], [12, 10], [-12, 10]], "ground": "grass"},
    "levels": [{"id": "f1", "name": "Pirmas aukštas", "y": 0.15, "h": 2.6}],
    "objects": [{"id": "car", "type": "car", "x": 5.2, "z": 7, "show": {"entity": "device_tracker.car", "state": "on"}, "name": 'Ąžuolas "on" #1: yes', "auto": True, "entity": None}],
}
with tempfile.TemporaryDirectory() as d:
    s = ModelStore(os.path.join(d, "house_builder"))
    assert s.list() == []
    s.save("house", model)
    assert s.load("house") == model, "round trip"
    s.save("house", model)
    assert os.path.exists(os.path.join(d, "house_builder", "house.yaml.bak")), "backup"
    assert [x["model_id"] for x in s.list()] == ["house"]
    for bad in ["../x", "A", "", "a b", "a/b", "x" * 65, None, "x.yaml"]:
        assert not valid_id(bad), bad
    try:
        s.save("../evil", model)
        raise AssertionError("saved with a bad id")
    except ValueError:
        pass
    try:
        s.load("missing")
        raise AssertionError("no error for a missing file")
    except FileNotFoundError:
        pass
    s.delete("house")
    assert s.list() == []
text = dumps(model)
assert "- [-12, -10]" in text and "state: 'on'" in text, text
assert loads('{"v": 3}') == {"v": 3}, "JSON is YAML too"
print("storage ok")
