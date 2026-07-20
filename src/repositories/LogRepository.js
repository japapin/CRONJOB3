const supabase = require('../config/supabase');

class LogRepository {
  /**
   * Salva um erro de execução no banco de dados.
   * @param {object} logData { produto_id, erro, stack }
   */
  async saveError(logData) {
    const { data, error } = await supabase
      .from('logs')
      .insert([logData])
      .select();

    if (error) console.error('Erro ao salvar log no Supabase:', error);
    return data;
  }
}

module.exports = new LogRepository();
