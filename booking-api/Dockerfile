# ---- Book a Service API container ----
# Small official Node.js image (LTS)
FROM node:22-alpine

# Run in production mode and work inside /app
ENV NODE_ENV=production
WORKDIR /app

# Copy the package files first, so Docker can reuse the installed packages
# when only our code changes (faster builds)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy the application code
COPY src ./src

# Do not run as the all-powerful root user
USER node

EXPOSE 3002

# Docker checks this every 30 s; the container shows "unhealthy" if it fails
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3002/health || exit 1

CMD ["node", "src/server.js"]
