/* =====================================================================
   dicas-calculadora.js — dicas da IA proativa na Calculadora de Preço
   Carregue DEPOIS de calculadora.js e ANTES de proativa.js.
   As dicas leem os valores que já estão na tela (NF.tween guarda o valor
   final em element.dataset.v) e os campos do formulário.
   ===================================================================== */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const { brl, num, signed, parseMoney } = window.NF;   // vem de common.js
  const v = (sel) => Number($(sel).dataset.v || 0);
  const margem = () => parseFloat($('#margem').value);
  const margemOk = () => { const m = margem(); return Number.isFinite(m) && m >= 0 && m < 100; };

  window.NF_DICAS = [
    /* ---- Margem de lucro (pulsa para chamar atenção) ---- */
    { alvo: '.margin', urgente: true,
      texto: () => {
        if (!margemOk()) return 'Informe uma margem entre 0% e 99% para eu analisar o seu preço.';
        const c = v('#custo'), m = margem();
        if (c <= 0) return 'Preencha os custos por unidade para eu analisar a sua margem.';
        const lucro = c / (1 - m / 100) - c;
        if (m < 10) return `Sua margem de ${num(m)}% é apertada: um desconto ou um frete inesperado pode transformar o lucro de ${brl(lucro)} por unidade em prejuízo.`;
        if (m >= 50) return `Com ${num(m)}% de margem você lucra ${brl(lucro)} por unidade. Vale conferir se o seu mercado aceita o preço que isso resulta.`;
        return `Com ${num(m)}% de margem, cada unidade deixa ${brl(lucro)} de lucro.`;
      },
      botoes: [
        { t: 'Margem ou markup?', r: () => {
          if (!margemOk()) return 'Informe uma margem válida e eu comparo os dois para você.';
          const m = margem();
          return `A margem é calculada sobre o preço de venda; o markup, sobre o custo. Uma margem de ${num(m)}% equivale a um markup de ${num(m / (100 - m) * 100)}% sobre o custo.`;
        } },
        { t: 'Testar +5 pontos de margem', r: () => {
          if (!margemOk() || v('#custo') <= 0) return 'Preencha os custos e uma margem válida para eu testar.';
          const antes = v('#preco'), nova = Math.min(margem() + 5, 99);
          $('#margem').value = nova;
          $('#calcForm').requestSubmit();               // recalcula a tela
          const depois = v('#preco');
          return `Com ${num(nova)}% de margem o preço sugerido vai para ${brl(depois)} (${signed(depois - antes)} por unidade). Já atualizei a simulação na tela.`;
        } },
      ] },

    /* ---- Custo total ---- */
    { alvo: '.total',
      texto: () => {
        const c = v('#custo'), o = parseMoney($('#out').value);
        if (c <= 0) return 'Preencha os custos por unidade para eu analisar o seu preço.';
        if (o / c < 0.1) return `Seu custo é ${brl(c)} por unidade, mas “Outras despesas” são só ${Math.round(o / c * 100)}% disso. Confira se frete, mão de obra, impostos e parte do custo fixo estão incluídos.`;
        return `Seu custo total é ${brl(c)} por unidade. Quanto mais completo ele for, mais confiável é o preço sugerido.`;
      },
      botoes: [
        { t: 'O que entra em outras despesas?', r: () => 'Frete, mão de obra, impostos, taxas de pagamento (cartão, Pix) e uma parcela do custo fixo (aluguel, internet, energia) dividida pelas unidades que você vende por mês.' },
      ] },

    /* ---- Resultado ---- */
    { alvo: '.result',
      texto: () => {
        const p = v('#preco'), c = v('#vCost'), l = v('#vProfit');
        if (p <= 0) return 'Calcule um preço para eu analisar o resultado.';
        const comDesc = p * 0.9 - c;
        const efeito = comDesc >= 0 ? `o lucro cai para ${brl(comDesc)} por unidade` : `você passa a ter prejuízo de ${brl(-comDesc)} por unidade`;
        return `Preço sugerido de ${brl(p)}: ${brl(c)} cobrem os custos e ${brl(l)} ficam de lucro. Se você der 10% de desconto, ${efeito}.`;
      },
      botoes: [
        { t: 'Salvar esta simulação', r: () => {
          const b = $('#salvar');
          if (b.disabled) return 'Calcule um preço primeiro para poder salvar.';
          b.click();
          return 'Pronto, simulação salva! Você pode vê-la em “Ver simulações”.';
        } },
      ] },
  ];
})();