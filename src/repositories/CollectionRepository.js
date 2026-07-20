const supabase = require('../config/supabase');

class CollectionRepository {
  /**
   * Salva o resultado de uma coleta de preço no banco.
   * @param {object} collectionData 
   */
  async saveCollection(collectionData) {
    const { data, error } = await supabase
      .from('coletas')
      .insert([collectionData])
      .select();

    if (error) throw error;
    return data;
  }
}

module.exports = new CollectionRepository();
