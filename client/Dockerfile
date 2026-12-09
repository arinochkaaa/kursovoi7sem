FROM node:20-alpine as build

WORKDIR /app

# Копируем package.json и устанавливаем зависимости
COPY package*.json ./
RUN npm ci

# Копируем исходный код и собираем приложение
COPY . .
RUN npm run build

# Второй этап: Nginx для раздачи статики
FROM nginx:alpine

# Копируем собранные файлы из этапа build
COPY --from=build /app/dist /usr/share/nginx/html
# Явно кладём картинки (достижения, иконки): гарантия при любой версии Vite
COPY --from=build /app/public/resources /usr/share/nginx/html/resources

# Копируем кастомную конфигурацию Nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]