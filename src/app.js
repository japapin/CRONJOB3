require('dotenv').config();
const supabaseService = require('./services/SupabaseService');
const AmazonScraper = require('./scraper/AmazonScraper');
const logger = require('./utils/logger');

// Função utilitária para pausar a execução (espera inteligente entre requisições)
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function run() {
  const startTime = Date.now();
  logger.info('--- INICIANDO COLETA DE PREÇOS DA AMAZON ---');

  const scraper = new AmazonScraper();
  
  try {
    const totalProducts = await supabaseService.getTotalActiveProducts();
    logger.info(`Total de produtos ativos encontrados no banco: ${totalProducts}`);

    if (totalProducts === 0) {
      logger.info('Nenhum produto ativo para coletar. Encerrando.');
      return;
    }

    await scraper.init();

    const BATCH_SIZE = 50; // Tamanho do lote
    const totalBatches = Math.ceil(totalProducts / BATCH_SIZE);

    let itemsProcessed = 0;
    let itemsSuccess = 0;
    let itemsError = 0;

    for (let batch = 0; batch < totalBatches; batch++) {
      const offset = batch * BATCH_SIZE;
      logger.info(`Processando Lote ${batch + 1} de ${totalBatches}...`);

      const productsBatch = await supabaseService.getProductsBatch(BATCH_SIZE, offset);

      for (const product of productsBatch) {
        itemsProcessed++;
        try {
          logger.info(`[${itemsProcessed}/${totalProducts}] Coletando: ${product.sku} ...`);
          
          const scrapedData = await scraper.scrapeProduct(product.sku);
          await supabaseService.registerSuccess(product, scrapedData);
          
          itemsSuccess++;

          // Espera aleatória entre 2 e 5 segundos para não sobrecarregar a Amazon e evitar block
          const randomDelay = Math.floor(Math.random() * (5000 - 2000 + 1)) + 2000;
          await sleep(randomDelay);

        } catch (error) {
          logger.error(`Falha ao coletar SKU ${product.sku}`, { errorMessage: error.message });
          await supabaseService.registerError(product.id, error);
          itemsError++;
          
          // Se for erro de Captcha, podemos querer abortar tudo ou apenas pausar mais tempo.
          // Aqui vamos dar uma pausa longa (30s) na tentativa de limpar o rate limit, mas continuamos.
          if (error.message.includes('Captcha')) {
             logger.warn('Captcha detectado. Pausando por 30 segundos...');
             await sleep(30000);
          }
        }
      }
    }

    const duration = ((Date.now() - startTime) / 1000 / 60).toFixed(2);
    logger.info('--- RESUMO DA EXECUÇÃO ---');
    logger.info(`Tempo total: ${duration} minutos.`);
    logger.info(`Produtos processados: ${itemsProcessed}`);
    logger.info(`Sucessos: ${itemsSuccess}`);
    logger.info(`Erros: ${itemsError}`);
    logger.info('--- FIM DA COLETA ---');

  } catch (error) {
    logger.error('Erro crítico na execução principal do sistema', { error });
  } finally {
    await scraper.close();
    process.exit(0); // Garante que o processo seja encerrado para o Cron Job finalizar
  }
}

// Inicia o processo
run();
