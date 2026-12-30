# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 The rvbkb authors
#
# Changes the keyboard colour while sudo asks for a password, and flashes it
# when a long command ends.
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

# Commands longer than this many seconds flash the keyboard when they end.
: ${RVBKB_LONG_COMMAND:=30}
# Interactive programs, whose end is not worth a flash.
(( ${+RVBKB_IGNORE} )) || RVBKB_IGNORE=(
    bash bat bg btop claude emacs fg fish gdb htop journalctl less man micro more
    mysql nano nvim psql python python3 screen ssh su tig tmux top vi vim watch zsh
)

function _rvbkb_preexec {
    _rvbkb_start=$SECONDS
    # $3 is the command with its aliases expanded.
    local word
    for word in ${(z)3}; do
        case $word in
            sudo|command|env|time|nice|nohup|-*|*=*) ;;
            *) break ;;
        esac
    done
    (( ${RVBKB_IGNORE[(Ie)${word:t}]} )) && _rvbkb_start=
}

function _rvbkb_precmd {
    local code=$? start=$_rvbkb_start
    _rvbkb_start=
    [[ -n $start && -z $SSH_CONNECTION ]] || return
    (( SECONDS - start >= RVBKB_LONG_COMMAND )) || return
    case $code in
        0) ~/.local/bin/rvbkb flash 00ff00 --count 2 &>/dev/null &! ;;
        130|146|147|148) ;;  # interrupted with Ctrl+C or suspended
        *) ~/.local/bin/rvbkb flash ff8000 --count 2 &>/dev/null &! ;;
    esac
}

autoload -Uz add-zsh-hook
add-zsh-hook preexec _rvbkb_preexec
add-zsh-hook precmd _rvbkb_precmd
