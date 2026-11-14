#!/bin/bash
# Daemonize: fork, setsid, fork again
cd /home/z/my-project
(
  # Second fork - fully detached
  exec /home/z/my-project/node_modules/.bin/next dev -p 3000 >> /home/z/my-project/dev.log 2>&1
) &
echo "Child PID: $!"
exit 0
