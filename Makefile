# SPDX-License-Identifier: GPL-3.0-or-later
UUID := rvbkb@mrskyce.github.io
BINDIR := $(HOME)/.local/bin
DATADIR := $(HOME)/.local/share
UNITDIR := $(HOME)/.config/systemd/user
EXTDIR := $(DATADIR)/gnome-shell/extensions/$(UUID)
RULE := /etc/udev/rules.d/70-rvbkb.rules

.PHONY: help check install uninstall install-udev uninstall-udev

help:
	@echo "sudo make install-udev  allow access to the keyboard controller"
	@echo "make install            install the service and extension for this user"
	@echo "make check              run the tests"
	@echo "make uninstall / sudo make uninstall-udev"

check:
	python3 -B -m unittest discover -s tests -v
	glib-compile-schemas --strict --dry-run extension/schemas

install:
	@test "$$(id -u)" != 0 || { echo "run 'make install' without sudo"; exit 1; }
	install -Dm755 bin/rvbkb $(BINDIR)/rvbkb
	install -Dm644 data/rvbkb.service $(UNITDIR)/rvbkb.service
	install -Dm644 data/io.github.mrskyce.rvbkb.service $(DATADIR)/dbus-1/services/io.github.mrskyce.rvbkb.service
	install -Dm644 -t $(EXTDIR) extension/metadata.json extension/extension.js extension/prefs.js extension/quickSettings.js LICENSE
	install -Dm644 -t $(EXTDIR)/schemas extension/schemas/*.gschema.xml
	install -Dm644 shell/rvbkb.zsh $(DATADIR)/rvbkb/rvbkb.zsh
	glib-compile-schemas --strict $(EXTDIR)/schemas
	systemctl --user daemon-reload
	systemctl --user try-restart rvbkb.service
	busctl --user call org.freedesktop.DBus /org/freedesktop/DBus org.freedesktop.DBus ReloadConfig
	@echo "First install or extension update: log out and back in."
	@echo "Then: gnome-extensions enable $(UUID)"

uninstall:
	-gnome-extensions disable $(UUID)
	-systemctl --user stop rvbkb.service
	rm -f $(BINDIR)/rvbkb $(UNITDIR)/rvbkb.service $(DATADIR)/dbus-1/services/io.github.mrskyce.rvbkb.service
	rm -rf $(EXTDIR) $(DATADIR)/rvbkb
	systemctl --user daemon-reload

install-udev:
	install -m644 data/70-rvbkb.rules $(RULE)
	udevadm control --reload
	udevadm trigger --action=change --subsystem-match=hidraw --settle

uninstall-udev:
	rm -f $(RULE)
	udevadm control --reload
	udevadm trigger --action=change --subsystem-match=hidraw --settle
