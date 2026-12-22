FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-package-lock --no-audit --no-fund

COPY server.js ./
EXPOSE 8080
CMD ["npm", "start"]
