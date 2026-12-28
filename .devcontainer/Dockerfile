FROM node:24.21.0-bookworm

# Use an executable launcher without running pnpm's native install script.
RUN npm install --prefix /opt/pnpm --cache /tmp/npm-cache --no-package-lock --ignore-scripts pnpm@12.6.0 \
    && printf '%s\n' '#!/bin/sh' 'exec node /opt/pnpm/node_modules/pnpm/bin/pnpm.mjs "$@"' > /usr/local/bin/pnpm \
    && chmod 0755 /usr/local/bin/pnpm
