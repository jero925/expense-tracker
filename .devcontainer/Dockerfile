FROM mcr.microsoft.com/devcontainers/javascript-node:1-24-bookworm

RUN npm install --prefix /opt/pnpm --cache /tmp/npm-cache --no-package-lock --ignore-scripts pnpm@12.6.0
ENV PATH="/opt/pnpm/node_modules/.bin:${PATH}"
