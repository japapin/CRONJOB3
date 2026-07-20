const supabase = require('../config/supabase');

class ProductRepository {
  /**
   * Busca os produtos ativos, com opção de paginação para suportar lotes.
   * @param {number} limit 
   * @param {number} offset 
   */
  async getActiveProducts(limit = 50, offset = 0) {
    const { data, error } = await supabase
      .from('produtos')
      .select('*')
      .eq('ativo', true)
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return data;
  }

  /**
   * Conta o total de produtos ativos (útil para saber quantas páginas teremos)
   */
  async countActiveProducts() {
    const { count, error } = await supabase
      .from('produtos')
      .select('*', { count: 'exact', head: true })
      .eq('ativo', true);

    if (error) throw error;
    return count;
  }

  /**
   * Atualiza as informações do produto (como ASIN, título) baseando-se no que foi encontrado.
   * @param {string} id 
   * @param {object} updates 
   */
  async updateProduct(id, updates) {
    const { data, error } = await supabase
      .from('produtos')
      .update(updates)
      .eq('id', id)
      .select();
      
    if (error) throw error;
    return data;
  }
}

module.exports = new ProductRepository();
