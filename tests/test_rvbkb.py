# SPDX-License-Identifier: GPL-3.0-or-later
import importlib.machinery
import importlib.util
import pathlib
import unittest

path = pathlib.Path(__file__).parents[1] / "bin" / "rvbkb"
loader = importlib.machinery.SourceFileLoader("rvbkb", str(path))
rvbkb = importlib.util.module_from_spec(importlib.util.spec_from_loader("rvbkb", loader))
loader.exec_module(rvbkb)


class FakeLampArray(rvbkb.LampArray):
    def __init__(self, lamps=1):
        self.lamps = lamps
        self.sent = []

    def _ioctl(self, number, buffer):
        if number == 0x07:
            buffer[1:3] = self.lamps.to_bytes(2, "little")
        else:
            self.sent.append(bytes(buffer).hex())
        return buffer


class ReportTest(unittest.TestCase):
    def test_color(self):
        lamps = FakeLampArray()
        lamps.set_color("ff8001")
        self.assertEqual(lamps.sent, ["4600", "450100000000ff8001ff"])

    def test_auto(self):
        lamps = FakeLampArray()
        lamps.set_auto()
        self.assertEqual(lamps.sent, ["4601"])

    def test_no_lamp(self):
        lamps = FakeLampArray(lamps=0)
        with self.assertRaises(OSError):
            lamps.set_color("ff0000")
        self.assertEqual(lamps.sent, [])

    def test_parse_color(self):
        self.assertEqual(rvbkb.parse_color("#FF00aa"), "ff00aa")
        for bad in ("", "red", "ff00", "ff0000\n", "##ff0000"):
            with self.assertRaises(ValueError):
                rvbkb.parse_color(bad)


class StateTest(unittest.TestCase):
    def setUp(self):
        self.applied = []
        self.state = rvbkb.State(self.applied.append)

    def test_alert_restores_base(self):
        self.state.set_base("0000ff")
        self.state.set_alert("a", "ff0000")
        self.state.set_alert("a", "")
        self.assertEqual(self.applied, ["0000ff", "ff0000", "0000ff"])

    def test_alert_restores_firmware(self):
        self.state.set_alert("a", "ff0000")
        self.state.set_alert("a", "")
        self.assertEqual(self.applied, ["ff0000", ""])

    def test_base_change_keeps_alert(self):
        self.state.set_alert("a", "ff0000")
        self.state.set_base("0000ff")
        self.assertEqual(self.state.color, "ff0000")

    def test_two_clients(self):
        self.state.set_alert("a", "ff0000")
        self.state.set_alert("b", "00ff00")
        self.state.set_alert("a", "")
        self.assertEqual(self.state.color, "00ff00")

    def test_flash_below_alert(self):
        self.state.set_base("00ff00")
        self.state.set_flash("0000ff")
        self.state.set_alert("a", "ff0000")
        self.state.set_flash("000000")
        self.state.set_flash("0000ff")
        self.state.set_alert("a", "")
        self.state.set_flash(None)
        self.assertEqual(self.applied, ["00ff00", "0000ff", "ff0000", "0000ff", "00ff00"])

    def test_idle_never_writes(self):
        self.state.set_alert("a", "")
        self.assertEqual(self.applied, [])


if __name__ == "__main__":
    unittest.main()
