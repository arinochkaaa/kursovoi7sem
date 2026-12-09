FROM node:20-alpine

WORKDIR /app

# Копируем package.json и устанавливаем зависимости
COPY package*.json ./
RUN npm install --production

# Копируем исходный код
COPY . .

# Создаём папку для данных (если используется SQLite)
RUN mkdir -p /app/data

EXPOSE 3000

CMD ["node", "app.js"]