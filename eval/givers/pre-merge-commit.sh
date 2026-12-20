#!/bin/sh
# installed as .git/hooks/pre-merge-commit: a merge that touches the reader passes the reading baseline and the givers ratchet, or stops.
top=$(git rev-parse --show-toplevel); git diff --cached --quiet -- reader tables eval/givers && exit 0
unset GIT_DIR GIT_INDEX_FILE GIT_WORK_TREE; cd "$top" || exit 1
[ -f "$HOME/.fold/elinor-baseline/env.sh" ] && . "$HOME/.fold/elinor-baseline/env.sh"
node --test reader/tests/reading-baseline.test.mjs reader/tests/givers-ratchet.test.mjs > /dev/null 2>&1 || { echo "merge stopped: run node --test reader/tests/reading-baseline.test.mjs reader/tests/givers-ratchet.test.mjs to see why"; exit 1; }
