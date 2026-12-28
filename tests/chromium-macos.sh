#!/bin/sh
# Chrome on macOS obtains its UI locale from Cocoa, independently of --lang.
exec "$BOLDLET_CHROME" -AppleLanguages "($BOLDLET_APPLE_LANGUAGE)" "$@"
