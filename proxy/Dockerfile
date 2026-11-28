FROM node:lts

COPY . /usr/share/proxy

WORKDIR /usr/share/proxy

RUN npm install -g -y corepack && \
    corepack enable && \
    yarn install --immutable && \
    yarn build

CMD ["npm", "start"]
