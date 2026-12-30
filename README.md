# rvbkb: RGB keyboard backlight for the ASUS Vivobook S 15 M5506WA on Linux

On this laptop, Linux only exposes a white keyboard backlight with a few
brightness levels, although the hardware is RGB. `rvbkb` controls the colour,
and its GNOME Shell extension **turns the keyboard red while a password field
is focused**, or while `sudo` asks for a password in zsh.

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
- **With simulated hardware only:** the Quick Settings tile and the zsh
  integration for `sudo`.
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

To cover `sudo` in zsh, also add this line to `~/.zshrc`:

```sh
source ~/.local/share/rvbkb/rvbkb.zsh
```

To remove everything, delete that line, then run `make uninstall` and `sudo make uninstall-udev`.

## Usage

The **Key Colour** tile in Quick Settings (top-right menu) turns the resting
colour on or off, offers a few presets and opens the preferences, where any
colour can be chosen, including the password colour. GNOME Settings does not
accept third-party panels, so the preferences are a separate window:

```sh
gnome-extensions prefs rvbkb@mrskyce.github.io
```

The command line talks directly to the keyboard, so the extension replaces its
colour at the next password field:

```sh
~/.local/bin/rvbkb info           # controller attributes, read-only
~/.local/bin/rvbkb color 00ff00   # set a colour (RRGGBB)
~/.local/bin/rvbkb auto           # back to the firmware default
~/.local/bin/rvbkb alert COMMAND  # password colour while COMMAND runs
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

### sudo in zsh

`rvbkb.zsh` defines a `sudo` shell function. When `sudo -n -v` reports that a
password is needed, it runs `sudo -v` with the password colour, then your
command with the normal colour. The PAM and sudo configurations are untouched,
and scripts are not affected. To bypass it once, use `command sudo`.

## Limitations

- **This is a convenience, not a security feature.** A phishing page with a
  password field also turns the keyboard red, and a missing red light proves
  nothing.
- In terminals, only `sudo` run from zsh is covered, not `ssh`, `su` or other
  shells.
- The zsh function may ask for a password that a command-specific `NOPASSWD`
  rule would have skipped, and asks twice if sudo is set to never remember it.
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
