# rvbkb: RGB keyboard backlight for the ASUS Vivobook S 15 M5506WA on Linux

On this laptop, Linux only exposes a white keyboard backlight with a few
brightness levels, although the hardware is RGB. `rvbkb` controls the colour,
and its GNOME Shell extension **turns the keyboard red while a password field
is focused**.

It runs entirely in user space: no kernel module, no DKMS, and nothing to sign
for Secure Boot.

## Tested configuration

| | |
|---|---|
| Laptop | **ASUS Vivobook S 15 M5506WA** (board `M5506WA`, BIOS `M5506WA.314`) |
| Kernel | **Linux 7.0.0-48-generic** (Ubuntu), x86_64, Secure Boot enabled |
| Distribution | Ubuntu 26.04.1 LTS |
| Desktop | GNOME Shell 50.1, Wayland |
| Keyboard controller | ITE5570, HID ID `0B05:5570`, on I2C |

This is the only machine it was tested on. Other laptops with the same
controller may work. The backlight has a single zone: the whole keyboard has
one colour.

What was checked so far:

- **On the laptop:** setting colours and returning to the firmware default. The
  colour persists across brightness changes and suspend. The keyboard turns red
  for polkit prompts, the lock screen and password fields in Google Chrome 159.
- **In a headless GNOME Shell 50.1, with a simulated keyboard:** detection in a
  GTK 4 application, and the preferences window.
- **Not checked yet:** Firefox and Qt applications.

Check your controller with:

```sh
grep -l 'HID_ID=0018:00000B05:00005570' /sys/class/hidraw/*/device/uevent
```

## Installation

Requirements: Python 3 with PyGObject, GLib tools, systemd and GNOME Shell 50.
On Ubuntu:

```sh
sudo apt install make python3-gi libglib2.0-bin
```

Then:

```sh
git clone https://github.com/MrSkyce/M5506WA-rvb-kb.git
cd M5506WA-rvb-kb
sudo make install-udev   # access to the keyboard controller
make install             # service and extension, for the current user
```

Log out and back in, then enable the extension:

```sh
gnome-extensions enable rvbkb@mrskyce.github.io
```

To remove everything: `make uninstall` and `sudo make uninstall-udev`.

## Usage

Choose the password colour and an optional resting colour in the extension
preferences:

```sh
gnome-extensions prefs rvbkb@mrskyce.github.io
```

The command line talks directly to the keyboard, so the extension replaces its
colour at the next password field:

```sh
~/.local/bin/rvbkb info           # controller attributes, read-only
~/.local/bin/rvbkb color 00ff00   # set a colour (RRGGBB)
~/.local/bin/rvbkb auto           # back to the firmware default
```

Other programs can use the D-Bus session service. `SetBase` sets the resting
colour; `SetAlert` sets a temporary colour that is dropped when its caller
disconnects:

```sh
busctl --user call io.github.mrskyce.rvbkb /io/github/mrskyce/rvbkb \
    io.github.mrskyce.rvbkb.Keyboard SetBase s 00ff00
```

## How it works

The ITE5570 controller implements HID LampArray (usage page `0x59`), the
standard behind Windows Dynamic Lighting. On the tested kernel it is bound to
`hid-generic`, and `asus-nb-wmi` only handles brightness.

1. A udev rule gives the user of the active session access to this controller's
   `hidraw` node.
2. The `rvbkb` service sends the colour as HID feature reports: `0x46` selects
   host or firmware mode, `0x45` sets the colour.
3. The extension watches which kind of field has the focus and calls the
   service over D-Bus. It never reads what is typed.

## Limitations

- **This is a convenience, not a security feature.** A phishing page with a
  password field also turns the keyboard red, and a missing red light proves
  nothing.
- `sudo`, `ssh` and other terminal prompts are not detected.
- Applications are detected only if they report password fields through the
  Wayland text-input protocol. Qt applications using IBus directly probably do
  not.
- The GDM login screen is not covered.
- The colour is invisible when the backlight is off.
- Any program running in your session can change the keyboard colour.

## Development

```sh
make check
```

## License

Copyright (C) 2026 The rvbkb authors

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version. See [LICENSE](LICENSE).

This project is not affiliated with ASUS, ITE or GNOME.
