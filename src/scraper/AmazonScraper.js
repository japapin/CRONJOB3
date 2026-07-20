const { chromium } = require('playwright');
const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');

class AmazonScraper {
  constructor() {
    this.browser = null;
    this.context = null;
    this.page = null;
    
    // Garantir que o diretório de screenshots exista
    const screenshotDir = path.join(__dirname, '../../screenshots');
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }
  }

  async init() {
    logger.info('Inicializando browser Playwright...');
    this.browser = await chromium.launch({
      headless: true, // Sempre headless para servidor
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
    });
    this.context = await this.browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36',
      viewport: { width: 1366, height: 768 }
    });
    this.page = await this.context.newPage();
  }

  async close() {
    if (this.browser) {
      logger.info('Fechando browser...');
      await this.browser.close();
    }
  }

  /**
   * Extrai apenas números de uma string de preço (ex: "R$ 1.234,56" -> 1234.56)
   */
  parsePrice(priceString) {
    if (!priceString) return null;
    const cleanStr = priceString.replace(/[^\d,-]/g, '').replace(',', '.');
    const value = parseFloat(cleanStr);
    return isNaN(value) ? null : value;
  }

  /**
   * Realiza a busca e extração de dados do produto.
   * @param {string} sku O SKU (ou ASIN) para pesquisar
   * @returns {object} Os dados do produto extraídos
   */
  async scrapeProduct(sku) {
    try {
      logger.info(`Iniciando scraping para o SKU: ${sku}`);
      
      // 1. Pesquisar o produto
      const searchUrl = `https://www.amazon.com.br/s?k=${encodeURIComponent(sku)}`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

      // Verifica se pediu Captcha
      const isCaptcha = await this.page.$('form[action="/errors/validateCaptcha"]');
      if (isCaptcha) {
        throw new Error('Bloqueio por Captcha detectado.');
      }

      // 2. Clicar no primeiro resultado
      const firstResultSelector = 'div[data-component-type="s-search-result"] h2 a';
      try {
        await this.page.waitForSelector(firstResultSelector, { timeout: 10000 });
      } catch (err) {
        throw new Error(`Produto não encontrado na busca para o SKU: ${sku}`);
      }

      // Obter URL do produto antes de clicar (para garantir que temos a URL)
      const productHref = await this.page.$eval(firstResultSelector, el => el.getAttribute('href'));
      const productUrl = `https://www.amazon.com.br${productHref}`;

      await Promise.all([
        this.page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }),
        this.page.click(firstResultSelector)
      ]);

      // 3. Extrair Dados
      const data = {
        url: productUrl,
        asin: null,
        titulo: null,
        preco: null,
        seller: null,
        prime: false,
        buy_box: false,
        frete: null,
        disponibilidade: 'Indisponível'
      };

      // ASIN (normalmente extraído da URL ou de um input hidden)
      try {
        const urlMatch = this.page.url().match(/\/dp\/([A-Z0-9]{10})/);
        if (urlMatch && urlMatch[1]) {
          data.asin = urlMatch[1];
        } else {
          data.asin = await this.page.$eval('#ASIN', el => el.value).catch(() => null);
        }
      } catch (e) {}

      // Título
      try {
        data.titulo = await this.page.$eval('#productTitle', el => el.textContent.trim());
      } catch (e) {}

      // Preço
      try {
        // Tenta pegar o preço principal da Buy Box
        let rawPrice = await this.page.$eval('.a-price .a-offscreen', el => el.textContent).catch(() => null);
        if (!rawPrice) {
            // Alternativa se o preço estiver formatado diferente
            rawPrice = await this.page.$eval('#corePriceDisplay_desktop_feature_div .a-price-whole', el => el.textContent).catch(() => null);
        }
        data.preco = this.parsePrice(rawPrice);
      } catch (e) {}

      // Disponibilidade
      try {
        const availability = await this.page.$eval('#availability span', el => el.textContent.trim());
        data.disponibilidade = availability;
      } catch (e) {}

      // Seller e Buy Box
      try {
        const sellerName = await this.page.$eval('#tabular-buybox .tabular-buybox-text[merchant-info=""] a, #merchant-info a', el => el.textContent.trim()).catch(() => null);
        
        if (sellerName) {
           data.seller = sellerName;
           data.buy_box = true; // Se tem Seller visível principal, assumimos que é a Buy Box
        } else {
           // Às vezes a própria Amazon é a vendedora
           const merchantInfo = await this.page.$eval('#merchant-info', el => el.textContent).catch(() => '');
           if (merchantInfo.toLowerCase().includes('amazon')) {
             data.seller = 'Amazon';
             data.buy_box = true;
           }
        }
      } catch (e) {}

      // Prime
      try {
        const primeIcon = await this.page.$('#prime-exclusive-offer-badge, i.a-icon-prime');
        if (primeIcon) {
          data.prime = true;
        }
      } catch (e) {}

      // Frete
      try {
        const deliveryMessage = await this.page.$eval('#mir-layout-DELIVERY_BLOCK-slot-PRIMARY_DELIVERY_MESSAGE_LARGE', el => el.textContent).catch(() => null);
        if (deliveryMessage && deliveryMessage.toLowerCase().includes('frete grátis')) {
          data.frete = 0;
        } else if (deliveryMessage) {
            // Tenta extrair um valor de frete se tiver "R$ 15,00 de frete"
            const match = deliveryMessage.match(/R\$\s*([\d,]+)/);
            if (match) data.frete = this.parsePrice(match[0]);
        }
      } catch (e) {}

      return data;
      
    } catch (error) {
      // Em caso de erro, tira um screenshot para ajudar no debug
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const screenshotPath = path.join(__dirname, `../../screenshots/error-${sku}-${timestamp}.png`);
      
      if (this.page) {
        await this.page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => {});
        logger.info(`Screenshot salvo em ${screenshotPath}`);
      }
      
      throw error;
    }
  }
}

module.exports = AmazonScraper;
