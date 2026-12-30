// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 The rvbkb authors

import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {QuickMenuToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';

// No red: it is the default password colour.
const PRESETS = {
    'White': '#ffffff',
    'Yellow': '#ffd000',
    'Orange': '#ff8000',
    'Pink': '#ff40a0',
    'Purple': '#8000ff',
    'Blue': '#0000ff',
    'Cyan': '#00ffff',
    'Green': '#00ff00',
};

const ColorToggle = GObject.registerClass(
class ColorToggle extends QuickMenuToggle {
    _init(settings, openPreferences) {
        super._init({
            title: 'Key Colour',
            iconName: 'color-select-symbolic',
            toggleMode: true,
            menuButtonAccessibleName: 'Open keyboard colour menu',
        });
        this._settings = settings;
        settings.bind('custom-base', this, 'checked', Gio.SettingsBindFlags.DEFAULT);

        this.menu.setHeader('color-select-symbolic', 'Keyboard Colour');

        const item = new PopupMenu.PopupBaseMenuItem({activate: false, can_focus: false});
        const box = new St.BoxLayout({x_expand: true, style: 'spacing: 6px;'});
        this._swatches = Object.entries(PRESETS).map(([name, color]) => {
            const button = new St.Button({
                accessible_name: name,
                can_focus: true,
                track_hover: true,
                child: new St.Widget({
                    style: `background-color: ${color}; width: 20px; height: 20px; border-radius: 99px;`,
                }),
            });
            button.connect('clicked', () => {
                settings.set_string('base-color', color);
                settings.set_boolean('custom-base', true);
            });
            box.add_child(button);
            return {button, color};
        });
        item.add_child(box);
        this.menu.addMenuItem(item);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._preferences = this.menu.addAction('Keyboard Colour Settings', openPreferences);

        settings.connectObject(
            'changed::base-color', () => this._sync(),
            'changed::custom-base', () => this._sync(), this);
        // Preferences cannot be opened from the lock screen.
        Main.sessionMode.connectObject('updated', () => this._sync(), this);
        this._sync();
    }

    _sync() {
        const current = this._settings.get_boolean('custom-base')
            ? this._settings.get_string('base-color') : null;
        for (const {button, color} of this._swatches) {
            const border = color === current ? '-st-accent-color' : 'transparent';
            button.style = `padding: 3px; border-radius: 99px; border: 2px solid ${border};`;
        }
        this._preferences.visible = Main.sessionMode.allowSettings;
    }
});

export const Indicator = GObject.registerClass(
class Indicator extends SystemIndicator {
    _init(settings, openPreferences) {
        super._init();
        this.quickSettingsItems.push(new ColorToggle(settings, openPreferences));
    }

    destroy() {
        this.quickSettingsItems.forEach(item => item.destroy());
        super.destroy();
    }
});
