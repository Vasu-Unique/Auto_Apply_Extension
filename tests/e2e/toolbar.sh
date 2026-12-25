#!/bin/sh
# Opens the production build with a real key press, the way a person does. Needs xvfb, openbox and xdotool.
exec xvfb-run -a -s "-screen 0 1300x900x24" sh -c 'openbox & sleep 1; node tests/e2e/toolbar.mjs'
