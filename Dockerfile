FROM nginx:alpine AS base

RUN apk add --no-cache jq

# Copy built assets from local dist directory (built by Jenkins)
COPY dist /usr/share/nginx/html

# Copy custom Nginx configuration for SPA routing
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Generate the public runtime configuration before Nginx starts
COPY scripts/40-runtime-env.sh /docker-entrypoint.d/40-runtime-env.sh
RUN chmod 755 /docker-entrypoint.d/40-runtime-env.sh

# Port internal layanan HTTP
EXPOSE 8080

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]

FROM base AS staging

# Require staging build output containing the MSW worker script
RUN test -s /usr/share/nginx/html/mockServiceWorker.js \
  && printf 'staging\n' > /etc/cpm-runtime-mode \
  && chmod 644 /etc/cpm-runtime-mode

FROM base AS production

# Reject staging dist accidentally passed to production target
RUN if [ -e /usr/share/nginx/html/mockServiceWorker.js ]; then \
      echo 'FAIL: dist/mockServiceWorker.js must not exist in production image' >&2; \
      exit 1; \
    fi \
  && rm -f /etc/cpm-runtime-mode
