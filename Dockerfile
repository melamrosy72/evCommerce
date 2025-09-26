# Use Node.js LTS as base
FROM node:20-alpine

# Set working directory
WORKDIR /usr/src/app

# Copy package.json and lock file first (for caching)
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the app
COPY . .

# Expose the port your Express app uses
EXPOSE 3000

# Start the app
CMD ["npm", "run", "dev"]
