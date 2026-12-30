// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 The rvbkb authors

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

function colorRow(settings, key, title) {
    const rgba = new Gdk.RGBA();
    rgba.parse(settings.get_string(key));
    const button = new Gtk.ColorDialogButton({
        dialog: new Gtk.ColorDialog({title, with_alpha: false}),
        rgba,
        valign: Gtk.Align.CENTER,
    });
    button.connect('notify::rgba', () => {
        const {red, green, blue} = button.rgba;
        const hex = [red, green, blue]
            .map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
        settings.set_string(key, `#${hex}`);
    });
    const row = new Adw.ActionRow({title, activatable_widget: button});
    row.add_suffix(button);
    return row;
}

export default class RvbkbPreferences extends ExtensionPreferences {
    async fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const group = new Adw.PreferencesGroup({title: 'Keyboard colours'});
        group.add(colorRow(settings, 'alert-color', 'Password field'));

        const custom = new Adw.SwitchRow({
            title: 'Custom resting colour',
            subtitle: 'Otherwise the firmware default is used',
        });
        settings.bind('custom-base', custom, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(custom);

        const base = colorRow(settings, 'base-color', 'Resting colour');
        settings.bind('custom-base', base, 'sensitive', Gio.SettingsBindFlags.GET);
        group.add(base);

        const page = new Adw.PreferencesPage();
        page.add(group);
        window.add(page);
    }
}
