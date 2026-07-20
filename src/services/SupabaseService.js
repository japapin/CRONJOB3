const productRepository = require('../repositories/ProductRepository');
const collectionRepository = require('../repositories/CollectionRepository');
const logRepository = require('../repositories/LogRepository');
const logger = require('../utils/logger');

class SupabaseService {
  /**
   * Busca um lote de SKUs ativos no banco de dados
   * @param {number} limit 
   * @param {number} offset 
   */
  async getProductsBatch(limit, offset) {
    try {
      logger.info(`Buscando lote de produtos (limit: ${limit}, offset: ${offset})...`);
      const products = await productRepository.getActiveProducts(limit, offset);
      return products;
    } catch (error) {
      logger.error('Erro ao buscar lote de produtos', { error });
      throw error;
    }
  }

  /**
   * Conta total de produtos ativos
   */
  async getTotalActiveProducts() {
    try {
      return await productRepository.countActiveProducts();
    } catch (error) {
      logger.error('Erro ao contar produtos ativos', { error });
      throw error;
    }
  }

  /**
   * Registra o resultado de sucesso de uma coleta
   * @param {object} product Produto original do banco
   * @param {object} scrapedData Dados extraídos da Amazon
   */
  async registerSuccess(product, scrapedData) {
    try {
      // 1. Salva a coleta
      await collectionRepository.saveCollection({
        produto_id: product.id,
        preco: scrapedData.preco,
        seller: scrapedData.seller,
        prime: scrapedData.prime,
        buy_box: scrapedData.buy_box,
        frete: scrapedData.frete,
        disponibilidade: scrapedData.disponibilidade,
        data_coleta: new Date().toISOString()
      });

      // 2. Atualiza os metadados do produto caso tenhamos novos dados (ex: descobriu o ASIN)
      const updates = {};
      if (scrapedData.asin && scrapedData.asin !== product.asin) updates.asin = scrapedData.asin;
      if (scrapedData.titulo && scrapedData.titulo !== product.titulo) updates.titulo = scrapedData.titulo;
      if (scrapedData.url && scrapedData.url !== product.url) updates.url = scrapedData.url;

      if (Object.keys(updates).length > 0) {
        await productRepository.updateProduct(product.id, updates);
      }
      
      logger.info(`Coleta registrada com sucesso para SKU ${product.sku}`);
    } catch (error) {
      logger.error(`Erro ao registrar sucesso para SKU ${product.sku}`, { error });
      throw error;
    }
  }

  /**
   * Registra um erro de coleta
   * @param {string} productId ID do produto
   * @param {Error} error Objeto de erro
   */
  async registerError(productId, error) {
    try {
      await logRepository.saveError({
        produto_id: productId,
        erro: error.message || String(error),
        stack: error.stack,
        data: new Date().toISOString()
      });
      logger.warn(`Erro registrado para o produto_id ${productId}: ${error.message}`);
    } catch (dbError) {
      logger.error('Erro crítico ao tentar salvar log de erro', { dbError });
    }
  }
}

module.exports = new SupabaseService();
