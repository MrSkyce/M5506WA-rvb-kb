# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 The rvbkb authors
#
# Changes the keyboard colour while sudo asks for a password.
# Source this file from ~/.zshrc. It only affects interactive shells.

function sudo {
    # Over SSH, the keyboard in use is not the one of this machine.
    if [[ ! -t 0 || ! -t 2 || -n $SSH_CONNECTION ]]; then
        command sudo "$@"
        return
    fi

    # Leave alone the calls that never prompt or handle the password themselves.
    local arg skip=0
    for arg in "$@"; do
        if (( skip )); then
            skip=0
            continue
        fi
        case $arg in
            --non-interactive|--stdin|--askpass|--reset-timestamp|--remove-timestamp|--help|--version)
                command sudo "$@"
                return ;;
            --?*) ;;
            -[ugpDUCRrtT]) skip=1 ;;
            -[ugpDUCRrtT]*) ;;
            -*[nSAkKhV]*)
                command sudo "$@"
                return ;;
            -?*) ;;
            *) break ;;
        esac
    done

    # Authenticate first, so that the colour is reset before the command runs.
    if ! command sudo -n -v 2>/dev/null; then
        ~/.local/bin/rvbkb alert sudo -v || return
    fi
    command sudo "$@"
}
