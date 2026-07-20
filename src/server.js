require('dotenv').config();
const express = require('express');
const { spawn } = require('child_process');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, '../public')));
app.use(express.json());

let currentTask = null;

app.post('/api/start', (req, res) => {
  if (currentTask) {
    return res.status(400).json({ success: false, message: 'Uma coleta já está em andamento.' });
  }

  // Inicia o scraper como um processo filho
  currentTask = spawn('node', ['src/app.js']);
  
  currentTask.stdout.on('data', (data) => {
    console.log(`[Scraper] ${data}`);
  });

  currentTask.stderr.on('data', (data) => {
    console.error(`[Scraper Erro] ${data}`);
  });

  currentTask.on('close', (code) => {
    console.log(`Scraper finalizado com código ${code}`);
    currentTask = null;
  });

  res.json({ success: true, message: 'Coleta iniciada com sucesso!' });
});

app.get('/api/status', (req, res) => {
  res.json({ running: currentTask !== null });
});

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
  console.log(`Acesse: http://localhost:${PORT}`);
});
