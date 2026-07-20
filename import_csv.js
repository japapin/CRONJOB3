require('dotenv').config();
const fs = require('fs');
const path = require('path');
const supabase = require('./src/config/supabase'); // Usando o config já criado

async function importCSV() {
  const filePath = path.join(__dirname, 'Asins jon .csv');
  
  if (!fs.existsSync(filePath)) {
    console.error('Arquivo CSV não encontrado:', filePath);
    return;
  }

  const csvData = fs.readFileSync(filePath, 'utf8');
  
  // Divide por quebra de linha (lidando com \r\n ou apenas \n)
  const rows = csvData.split(/\r?\n/).filter(row => row.trim() !== '');
  
  // Pula o cabeçalho (primeira linha)
  rows.shift();

  const productsToInsert = rows.map(row => {
    const columns = row.split(';');
    return {
      sku: columns[0] ? columns[0].trim() : null,
      titulo: columns[1] ? columns[1].trim() : null,
      asin: columns[2] ? columns[2].trim() : null,
      url: columns[3] ? columns[3].trim() : null,
      ativo: true
    };
  }).filter(p => p.sku); // Apenas insere se tiver SKU

  console.log(`Encontrados ${productsToInsert.length} produtos no CSV. Inserindo no Supabase...`);

  // Como o SKU é UNIQUE na nossa tabela, vamos usar upsert para evitar erros se rodar duas vezes
  const { data, error } = await supabase
    .from('produtos')
    .upsert(productsToInsert, { onConflict: 'sku' })
    .select();

  if (error) {
    console.error('Erro ao inserir produtos:', error);
  } else {
    console.log(`Sucesso! ${productsToInsert.length} produtos importados para a base de dados.`);
  }
}

importCSV();
