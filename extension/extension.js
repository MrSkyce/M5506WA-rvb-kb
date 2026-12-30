// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 The rvbkb authors

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {Indicator} from './quickSettings.js';

const BUS_NAME = 'io.github.mrskyce.rvbkb';
const OBJECT_PATH = '/io/github/mrskyce/rvbkb';
const INTERFACE = 'io.github.mrskyce.rvbkb.Keyboard';

// Only the kind of the focused field is read, never its content.
function isPasswordFocused() {
    // GNOME Shell's own prompts: polkit, keyring, network, unlock.
    for (let actor = global.stage.key_focus; actor; actor = actor.get_parent()) {
        if (actor instanceof St.PasswordEntry)
            return true;
    }

    // Applications using the Wayland text-input protocol. The purpose outlives
    // the focus, hence the first check.
    return Main.inputMethod.currentFocus !== null &&
        Main.inputMethod.content_purpose === Clutter.InputContentPurpose.PASSWORD;
}

export default class RvbkbExtension extends Extension {
    // Stays enabled in 'unlock-dialog' mode so that the alert also covers the
    // password prompt of the lock screen.
    enable() {
        this._active = false;
        this._settings = this.getSettings();
        this._settings.connectObject(
            'changed::alert-color', () => this._sendAlert(),
            'changed::custom-base', () => this._sendBase(),
            'changed::base-color', () => this._sendBase(), this);

        this._indicator = new Indicator(this._settings, () => this.openPreferences());
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);

        const update = () => this._update();
        global.stage.connectObject('notify::key-focus', update, this);
        global.display.connectObject('notify::focus-window', update, this);
        // GNOME Shell emits 'input-panel-state' shortly after a focus loss.
        Main.inputMethod.connectObject(
            'notify::content-purpose', update,
            'cursor-location-changed', update,
            'input-panel-state', update, this);

        if (this._settings.get_boolean('custom-base'))
            this._sendBase();
        this._update();

        // Resend the state whenever the service (re)starts.
        this._watchId = Gio.bus_watch_name(Gio.BusType.SESSION, BUS_NAME,
            Gio.BusNameWatcherFlags.NONE, () => {
                this._sendBase();
                this._sendAlert();
            }, null);
    }

    disable() {
        Gio.bus_unwatch_name(this._watchId);
        this._watchId = 0;
        Main.inputMethod.disconnectObject(this);
        global.display.disconnectObject(this);
        global.stage.disconnectObject(this);
        this._settings.disconnectObject(this);
        this._indicator.destroy();
        this._indicator = null;

        if (this._active)
            this._call('SetAlert', '');
        if (this._settings.get_boolean('custom-base'))
            this._call('SetBase', '');
        this._active = false;
        this._settings = null;
    }

    _update() {
        const active = isPasswordFocused();
        if (active === this._active)
            return;
        this._active = active;
        this._sendAlert();
    }

    _sendAlert() {
        this._call('SetAlert',
            this._active ? this._settings.get_string('alert-color') : '');
    }

    _sendBase() {
        this._call('SetBase', this._settings.get_boolean('custom-base')
            ? this._settings.get_string('base-color') : '');
    }

    _call(method, color) {
        Gio.DBus.session.call(BUS_NAME, OBJECT_PATH, INTERFACE, method,
            new GLib.Variant('(s)', [color]), null,
            Gio.DBusCallFlags.NONE, -1, null, (connection, result) => {
                try {
                    connection.call_finish(result);
                } catch (error) {
                    console.warn(`rvbkb: ${method} failed: ${error.message}`);
                }
            });
    }
}
