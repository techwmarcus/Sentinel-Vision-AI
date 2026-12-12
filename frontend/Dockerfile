FROM node:22-alpine AS build

WORKDIR /app

ARG VITE_API_URL
ARG VITE_WS_URL
ARG VITE_AUTH_TOKEN=dev-token-change-me
ARG VITE_FRAME_WIDTH=640
ARG VITE_FRAME_RATE=3
ARG VITE_JPEG_QUALITY=0.72

ENV VITE_API_URL=$VITE_API_URL \
    VITE_WS_URL=$VITE_WS_URL \
    VITE_AUTH_TOKEN=$VITE_AUTH_TOKEN \
    VITE_FRAME_WIDTH=$VITE_FRAME_WIDTH \
    VITE_FRAME_RATE=$VITE_FRAME_RATE \
    VITE_JPEG_QUALITY=$VITE_JPEG_QUALITY

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
