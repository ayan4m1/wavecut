FROM node:lts-alpine AS build

WORKDIR /app

RUN npm install -g corepack && corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY proxy/package.json proxy/

RUN yarn workspaces focus wavecut

COPY . .

RUN yarn build

FROM nginx:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
