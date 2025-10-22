FROM node:20-alpine

# Install build dependencies for native modules
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies with legacy peer deps and skip optional dependencies
RUN npm install --legacy-peer-deps --omit=optional

# Copy source code
COPY . .

EXPOSE 3001

CMD ["npm", "run", "dev"]