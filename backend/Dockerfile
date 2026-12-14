FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
# prisma generate үшін уақытша URL (нақты URL docker-compose-тан келеді)
RUN DATABASE_URL=postgresql://x:x@localhost:5432/x npx prisma generate && npx nest build
EXPOSE 3000
# 1) миграциялар 2) демо деректер (база бос болса) 3) API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/seed.js && node dist/main.js"]
