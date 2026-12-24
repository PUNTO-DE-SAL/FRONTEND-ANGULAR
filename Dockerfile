# Etapa 1: Build
FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Railway define RAILWAY_ENVIRONMENT_NAME: solo "production" (o una compilación local,
# sin la variable) usa el backend real; cualquier otro entorno usa el de pruebas.
ARG RAILWAY_ENVIRONMENT_NAME=production
RUN if [ "$RAILWAY_ENVIRONMENT_NAME" = "production" ]; then \
      npm run build; \
    else \
      npm run build:staging; \
    fi

# Etapa 2: Serve con nginx
FROM nginx:alpine

COPY --from=build /app/dist/pds-app/browser /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
