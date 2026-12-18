"""House model files: /config/house_builder/<model_id>.yaml.

Plain Python (no Home Assistant imports), so it can be tested on its own.
Every call does blocking file I/O: run it in the executor.
"""

from __future__ import annotations

import os
import re
import shutil
import tempfile
from typing import Any

import yaml

ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
SUFFIX = ".yaml"
HEADER = (
    "# House Builder model. Edited by the card's editor; you may also edit it by hand.\n"
    "# Coordinates are metres: x to the right, z down on the plan (street side), y up.\n"
    "# Quote on/off/yes/no when you mean text, e.g. state: 'on'.\n"
)


def valid_id(model_id: Any) -> bool:
    """Lower-case letters, digits, - and _; used as the file name."""
    return isinstance(model_id, str) and bool(ID_RE.match(model_id))


class _Dumper(yaml.SafeDumper):
    """Short lists of numbers ([x, z] points, colours) on one line."""


def _seq(dumper: yaml.SafeDumper, data: list) -> yaml.Node:
    flow = len(data) <= 16 and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in data)
    return dumper.represent_sequence("tag:yaml.org,2002:seq", data, flow_style=flow)


_Dumper.add_representer(list, _seq)


def dumps(model: dict) -> str:
    """Model → YAML text."""
    return HEADER + yaml.dump(model, Dumper=_Dumper, allow_unicode=True, sort_keys=False, width=160, default_flow_style=False)


def loads(text: str) -> dict:
    """YAML (or JSON) text → model."""
    data = yaml.safe_load(text)
    if not isinstance(data, dict):
        raise ValueError("the file does not contain a house model")
    return data


class ModelStore:
    """Model files in one folder."""

    def __init__(self, path: str) -> None:
        self.path = path

    def _file(self, model_id: str) -> str:
        if not valid_id(model_id):
            raise ValueError(f"invalid model id: {model_id!r}")
        return os.path.join(self.path, model_id + SUFFIX)

    def list(self) -> list[dict]:
        if not os.path.isdir(self.path):
            return []
        out = []
        for name in sorted(os.listdir(self.path)):
            model_id = name[: -len(SUFFIX)]
            if name.endswith(SUFFIX) and valid_id(model_id):
                st = os.stat(os.path.join(self.path, name))
                out.append({"model_id": model_id, "modified": st.st_mtime, "size": st.st_size})
        return out

    def load(self, model_id: str) -> dict:
        with open(self._file(model_id), encoding="utf-8") as f:
            return loads(f.read())

    def save(self, model_id: str, model: dict) -> None:
        """Write atomically; the previous version is kept as <model_id>.yaml.bak."""
        target = self._file(model_id)
        text = dumps(model)
        loads(text)  # never write something that cannot be read back
        os.makedirs(self.path, exist_ok=True)
        if os.path.exists(target):
            shutil.copy2(target, target + ".bak")
        fd, tmp = tempfile.mkstemp(dir=self.path, prefix=".tmp-", suffix=SUFFIX)
        try:
            with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
                f.write(text)
            os.replace(tmp, target)
        except BaseException:
            if os.path.exists(tmp):
                os.remove(tmp)
            raise

    def delete(self, model_id: str) -> None:
        os.remove(self._file(model_id))
