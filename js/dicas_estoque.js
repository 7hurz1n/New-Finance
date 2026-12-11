/* =====================================================================
   dicas-estoque.js — dicas da IA proativa na página Estoque
   Carregue DEPOIS de estoque.js e ANTES de proativa.js.
   Lê os produtos pelo window.NFN e usa window.NF_ESTOQUE para levar a pessoa
   até o formulário certo.
   ===================================================================== */
(() => {
  'use strict';

  const { brl, num } = window.NF;
  const N = window.NFN;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  /* ---------- Ajudantes ---------- */
  const por = (s) => N.produtos().filter((p) => N.situacao(p) === s);
  // O mais urgente: o que está mais abaixo do mínimo
  const maisUrgente = () => [...por('critico'), ...por('atencao')].sort((a, b) => (a.qtd - a.minimo) - (b.qtd - b.minimo))[0];

  /* ---------- Respostas para perguntas digitadas ---------- */
  window.NF_RESPOSTA = (q) => {
    const s = q.toLowerCase();
    if (/quanto repor|quanto comprar|repor/.test(s)) {
      const p = maisUrgente();
      return p
        ? `Uma regra simples: reponha o suficiente para cobrir de 2 a 4 semanas de vendas. Para “${p.nome}”, que está com ${num(p.qtd)} un. (mínimo ${num(p.minimo)}), olhe quanto você vendeu no último mês e repita esse volume.`
        : 'Reponha o suficiente para cobrir de 2 a 4 semanas de vendas e ajuste conforme o giro de cada produto.';
    }
    if (/m[ií]nimo/.test(s)) return 'Defina o mínimo como o que você vende no tempo que o fornecedor leva para entregar, mais uma folga. Assim você repõe antes de acabar.';
    if (/atenç|atenc|cr[ií]tico|situa/.test(s)) return 'Regular: saldo acima do mínimo. Atenção: o saldo chegou ao mínimo. Crítico: está abaixo do mínimo ou zerado.';
    if (/parado|custo|valor/.test(s)) return 'O valor em estoque a custo é o dinheiro parado em mercadoria. Quanto menos tempo ele fica parado, melhor para o seu caixa.';
    return null;
  };

  /* ---------- Dicas ---------- */
  window.NF_DICAS = [
    /* ---- Lista de produtos (pulsa) ---- */
    { alvo: '#cardLista', urgente: true,
      texto: () => {
        const todos = N.produtos();
        if (!todos.length) return 'Seu estoque está vazio. Cadastre o primeiro produto no formulário acima para eu acompanhar os saldos.';
        const crit = por('critico'), aten = por('atencao');
        if (crit.length) {
          const p = crit.sort((a, b) => (a.qtd - a.minimo) - (b.qtd - b.minimo))[0], outros = crit.length + aten.length - 1;
          const quando = p.qtd === 0 ? 'está zerado' : `está com ${plural(p.qtd, 'unidade', 'unidades')}`;
          const resto = outros ? ` Mais ${plural(outros, 'produto precisa', 'produtos precisam')} de reposição.` : '';
          return `“${p.nome}” ${quando} e o mínimo é ${num(p.minimo)}. Reponha antes de perder vendas.${resto}`;
        }
        if (aten.length) return `“${aten[0].nome}” chegou ao estoque mínimo (${num(aten[0].minimo)} un.). Vale planejar a reposição agora.`;
        return `Todos os ${plural(todos.length, 'produto', 'produtos')} estão acima do mínimo. Continue de olho depois de cada venda.`;
      },
      botoes: () => {
        const p = maisUrgente();
        if (!N.produtos().length) return [{ t: 'Cadastrar produto', f: () => window.NF_ESTOQUE.cadastrar() }];
        if (p) return [
          { t: `Repor “${p.nome}”`, f: () => window.NF_ESTOQUE.repor(p.id) },
          { t: 'Como definir o mínimo?', r: () => 'Defina o mínimo como o que você vende no tempo que o fornecedor leva para entregar, mais uma folga.' },
        ];
        return [{ t: 'O que significa cada situação?', r: () => 'Regular: saldo acima do mínimo. Atenção: chegou ao mínimo. Crítico: abaixo do mínimo ou zerado.' }];
      } },

    /* ---- Cadastro ---- */
    { alvo: '#cardCadastro',
      texto: () => {
        const ps = N.produtos();
        if (!ps.length) return 'Cadastre custo e preço com cuidado: eu uso esses dois valores para calcular o lucro de cada venda.';
        const sem = ps.filter((p) => p.preco <= p.custo);
        if (sem.length) return `“${sem[0].nome}” está com preço igual ou menor que o custo. Cada venda dele dá prejuízo, confira os valores.`;
        const margem = ps.reduce((s, p) => s + (p.preco - p.custo) / p.preco, 0) / ps.length * 100;
        return `Seus ${plural(ps.length, 'produto', 'produtos')} têm margem média de ${num(margem)}%. Se não souber o preço ideal de um item novo, use a Calculadora de Preço.`;
      },
      botoes: [
        { t: 'Calcular um preço', href: 'calculadora.html' },
        { t: 'Para que serve o mínimo?', r: () => 'O estoque mínimo é o alerta de reposição: quando o saldo chega nele, o produto aparece como Atenção; abaixo dele, como Crítico.' },
      ] },

    /* ---- Movimentar ---- */
    { alvo: '#cardMov',
      texto: () => {
        const mv = N.movimentos().filter((x) => N.sinal(x) < 0 && x.tipo === 'perda_avaria');
        if (mv.length >= 3) return `Você tem ${mv.length} saídas manuais (avaria, perda, devolução ou consumo próprio). Vale conferir se há um padrão para evitar.`;
        return 'Registre como saída tudo o que sair do estoque sem ser venda: avaria, perda, devolução e consumo próprio. Assim o saldo do sistema bate com a prateleira.';
      },
      botoes: [
        { t: 'Registrar uma reposição', f: () => window.NF_ESTOQUE.repor(maisUrgente() ? maisUrgente().id : null) },
        { t: 'Quando usar cada motivo?', r: () => 'Entrada: reposição (comprou mais), compra de fornecedor e bonificação (ganhou de brinde). Saída: avaria (quebrou), perda (sumiu), devolução ao fornecedor e consumo próprio.' },
      ] },

    /* ---- Histórico ---- */
    { alvo: '#cardHist',
      texto: () => {
        const ps = N.produtos();
        const valor = ps.reduce((s, p) => s + p.custo * p.qtd, 0), venda = ps.reduce((s, p) => s + p.preco * p.qtd, 0);
        if (!ps.length) return 'Aqui aparece cada entrada, saída e baixa por venda. Esse histórico mostra para onde foi cada unidade.';
        return `Hoje você tem ${brl(valor)} parados em estoque (a custo). Vendendo tudo pelo preço de tabela, entrariam ${brl(venda)}.`;
      },
      botoes: [
        { t: 'Ir para Vendas', href: 'vendas.html' },
        { t: 'Por que isso importa?', r: () => 'Dinheiro parado em mercadoria não paga contas. Se um produto demora a sair, compre menos dele na próxima reposição.' },
      ] },
  ];
})();