/* =====================================================================
   dicas-vendas.js — dicas da IA proativa na página Vendas
   Carregue DEPOIS de vendas.js e ANTES de proativa.js.
   Lê produtos e vendas pelo window.NFN e usa window.NF_VENDAS para levar a
   pessoa até o formulário.
   ===================================================================== */
(() => {
  'use strict';

  const { brl, num } = window.NF;
  const N = window.NFN;
  const $ = (s) => document.querySelector(s);
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const margemDe = (p) => ((p.preco - p.custo) / p.preco) * 100;

  /* ---------- Ajudantes ---------- */
  const doMes = () => {
    const h = new Date();
    return N.vendas().filter((v) => { const d = new Date(v.data); return d.getFullYear() === h.getFullYear() && d.getMonth() === h.getMonth() && v.status !== 'Cancelado'; });
  };
  const soma = (lista, campo) => lista.reduce((s, x) => s + x[campo], 0);

  /* ---------- Respostas para perguntas digitadas ---------- */
  window.NF_RESPOSTA = (q) => {
    const s = q.toLowerCase();
    if (/fiado|prazo|pendente/.test(s)) return 'Fiado baixa o estoque na hora, mas só entra no caixa quando o cliente pagar. Combine a data do acerto para não esquecer a cobrança.';
    if (/margem|lucro/.test(s)) return 'A margem é a parte do preço que sobra como lucro. Produtos com margem alta merecem destaque na hora de vender.';
    if (/caixa|pix|pj/.test(s)) return 'Vendas pagas na hora entram no caixa PJ automaticamente. O fiado só entra quando for pago.';
    return null;
  };

  /* ---------- Dicas ---------- */
  window.NF_DICAS = [
    /* ---- Nova venda (pulsa) ---- */
    { alvo: '#cardVenda', urgente: true,
      texto: () => {
        const ps = N.produtos();
        if (!ps.length) return 'Você ainda não tem produtos. Cadastre um em Estoque para poder registrar vendas.';
        const vend = ps.filter((p) => p.qtd > 0);
        if (!vend.length) return 'Todos os seus produtos estão sem estoque. Faça uma reposição antes de registrar novas vendas.';
        const p = N.getProduto($('#vProd').value);
        if (p) {
          const q = Number($('#vQtd').value) || 1, depois = p.qtd - q;
          const aviso = depois >= 0 && depois <= p.minimo ? ` Depois dessa venda o saldo fica em ${num(depois)} un., no mínimo (${num(p.minimo)}) ou abaixo: já vale repor.` : '';
          return `“${p.nome}” rende ${brl(p.preco - p.custo)} por unidade (margem de ${num(margemDe(p))}%).${aviso}`;
        }
        const melhor = vend.reduce((m, x) => (margemDe(x) > margemDe(m) ? x : m));
        return `Escolha o produto para ver o saldo. Entre os que você tem, “${melhor.nome}” é o de maior margem (${num(margemDe(melhor))}%).`;
      },
      botoes: () => {
        if (!N.produtos().length) return [{ t: 'Ir para o Estoque', href: 'estoque.html' }];
        return [
          { t: 'Ver o estoque', href: 'estoque.html' },
          { t: 'O que é fiado?', r: () => 'Fiado é venda a prazo: o cliente leva agora e paga depois. Aqui ela baixa o estoque, fica Pendente e não entra no caixa PJ até ser paga.' },
        ];
      } },

    /* ---- Resumo ---- */
    { alvo: '#cardResumo',
      texto: () => {
        const p = N.getProduto($('#vProd').value), q = Number($('#vQtd').value) || 0;
        if (!p || q < 1) return 'Escolha o produto e a quantidade: eu mostro aqui o total e o lucro estimado antes de você registrar.';
        const total = p.preco * q, lucro = (p.preco - p.custo) * q;
        return `Essa venda de ${plural(q, 'unidade', 'unidades')} soma ${brl(total)} e deixa ${brl(lucro)} de lucro estimado (${num((lucro / total) * 100)}% do total).`;
      },
      botoes: [
        { t: 'Vender no fiado', f: () => window.NF_VENDAS.pagamento('fiado') },
        { t: 'Como o lucro é calculado?', r: () => 'Lucro estimado = (preço de venda − custo unitário) × quantidade. O custo vem do cadastro do produto.' },
      ] },

    /* ---- Histórico ---- */
    { alvo: '#cardHistV',
      texto: () => {
        const vs = doMes();
        if (!vs.length) return 'Quando você registrar vendas, mostro aqui o faturamento do mês e o que ainda está pendente.';
        const pend = vs.filter((v) => v.status === 'Pendente');
        const aviso = pend.length ? ` ${plural(pend.length, 'venda segue', 'vendas seguem')} pendente (${brl(soma(pend, 'valorTotal'))}), que ainda não entrou no caixa.` : ' Tudo o que foi vendido já entrou no caixa.';
        return `Neste mês você fez ${plural(vs.length, 'venda', 'vendas')}: ${brl(soma(vs, 'valorTotal'))} vendidos, com lucro estimado de ${brl(soma(vs, 'lucro'))}.${aviso}`;
      },
      botoes: [
        { t: 'Ver estoque', href: 'estoque.html' },
        { t: 'Por que acompanhar o fiado?', r: () => 'Venda pendente é dinheiro que ainda não entrou. Quanto mais tempo passa sem cobrar, maior a chance de não receber.' },
      ] },

    /* ---- Desempenho ---- */
    { alvo: '#destVendido',
      texto: () => {
        const d = N.desempenho();
        if (!d.maisVendido) return 'Registre vendas neste mês e eu aponto qual produto vende mais e qual deixa mais lucro.';
        const v = d.maisVendido, l = d.maisLucrativo;
        return v.id === l.id
          ? `“${v.nome}” é ao mesmo tempo o mais vendido e o mais lucrativo do mês: é o seu carro-chefe. Mantenha o estoque dele sempre em dia.`
          : `“${v.nome}” vende mais unidades, mas “${l.nome}” deixa mais lucro (${brl(l.lucro)}). Vale dar destaque ao segundo na hora de vender.`;
      },
      botoes: [
        { t: 'Conferir o estoque', href: 'estoque.html' },
        { t: 'Vender agora', f: () => window.NF_VENDAS.vender(null) },
      ] },

    { alvo: '#destLucro',
      texto: () => {
        const l = N.desempenho().maisLucrativo;
        if (!l) return 'Assim que houver vendas no mês, mostro o produto que mais contribui para o seu lucro.';
        return `“${l.nome}” já deixou ${brl(l.lucro)} de lucro neste mês, com margem de ${num(l.margem)}%. Produtos assim merecem estoque sempre em dia.`;
      },
      botoes: [
        { t: 'Vender', f: () => { const l = N.desempenho().maisLucrativo; window.NF_VENDAS.vender(l ? l.id : null); } },
      ] },
  ];
})();