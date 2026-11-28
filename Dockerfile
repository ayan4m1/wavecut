FROM node:lts AS build

WORKDIR /app

COPY . .

RUN npm install -g -y corepack && \
    corepack enable && \
    yarn install --immutable && \
    yarn build

FROM nginx:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80