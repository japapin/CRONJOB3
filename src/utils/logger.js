const winston = require('winston');
const { format, transports } = winston;

const logger = winston.createLogger({
  level: 'info',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.errors({ stack: true }),
    format.splat(),
    format.json()
  ),
  defaultMeta: { service: 'amazon-scraper' },
  transports: [
    // Grava todos os logs com nível de `error` ou menor no arquivo `error.log`
    new transports.File({ filename: 'logs/error.log', level: 'error' }),
    // Grava todos os logs com nível de `info` ou menor no arquivo `combined.log`
    new transports.File({ filename: 'logs/combined.log' }),
    // Sempre logar no console para podermos ver no Render
    new transports.Console({
      format: format.combine(
        format.colorize(),
        format.printf(({ timestamp, level, message, stack }) => {
          return `[${timestamp}] ${level}: ${message} ${stack ? '\n' + stack : ''}`;
        })
      )
    })
  ]
});

module.exports = logger;
