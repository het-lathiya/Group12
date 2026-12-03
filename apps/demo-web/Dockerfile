# Final web image (IMD-225). Build context: apps/demo-web.
# Public values and the API rewrite are baked into an image for each environment.
FROM node:22-slim AS build
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_API_BASE_URL=/api/v1
ARG NEXT_PUBLIC_FEATURES_DISABLED
ARG API_ORIGIN
ARG BUILD_VERSION=dev
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_FEATURES_DISABLED=$NEXT_PUBLIC_FEATURES_DISABLED \
    API_ORIGIN=$API_ORIGIN \
    BUILD_VERSION=$BUILD_VERSION
RUN npm run build

FROM node:22-slim
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_API_BASE_URL=/api/v1
ARG NEXT_PUBLIC_FEATURES_DISABLED
ARG API_ORIGIN
ARG BUILD_VERSION=dev
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_FEATURES_DISABLED=$NEXT_PUBLIC_FEATURES_DISABLED \
    API_ORIGIN=$API_ORIGIN \
    BUILD_VERSION=$BUILD_VERSION
WORKDIR /app
# Server mode uses next start; next.config.ts also needs TypeScript at startup.
COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/next.config.ts ./next.config.ts
# next.config.ts imports its security headers, so the runtime image needs that module too.
COPY --from=build --chown=node:node /app/lib/security-headers.ts ./lib/security-headers.ts
USER node
EXPOSE 3000
CMD ["npm", "run", "start", "--", "--hostname", "0.0.0.0"]
