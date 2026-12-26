FROM node:24.21.0-bookworm

RUN npm install --prefix /opt/pnpm --cache /tmp/npm-cache --no-package-lock --ignore-scripts pnpm@12.6.0
ENV PATH="/opt/pnpm/node_modules/.bin:${PATH}"
