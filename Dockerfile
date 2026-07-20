FROM mcr.microsoft.com/playwright:v1.40.0-jammy

WORKDIR /app

# Copia package.json e instala dependências
COPY package*.json ./
RUN npm install

# Copia o restante do código
COPY . .

# Comando que será executado pelo Render (para o Web Service)
CMD ["npm", "start"]
