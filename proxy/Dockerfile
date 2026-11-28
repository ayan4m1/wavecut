FROM node:lts-alpine AS build

WORKDIR /app

RUN npm install -g corepack && corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY proxy/package.json proxy/

RUN yarn workspaces focus @ayan4m1/wavecut-proxy

COPY proxy/ proxy/

RUN yarn workspace @ayan4m1/wavecut-proxy build

FROM node:lts-alpine AS deps

WORKDIR /app

RUN npm install -g corepack && corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY proxy/package.json proxy/

RUN yarn workspaces focus --production @ayan4m1/wavecut-proxy

FROM node:lts-alpine

ENV NODE_ENV=production

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/proxy/lib ./proxy/lib
COPY proxy/package.json ./proxy/

WORKDIR /app/proxy

CMD ["node", "lib/index.js"]
