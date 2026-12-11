/* =====================================================================
   negocio.js — dados das páginas Estoque e Vendas
   Carregue DEPOIS de common.js. Tudo fica em window.NFN.

   Tabelas (guardadas no navegador, uma chave por tabela):
     nf:produtos    -> Produtos
     nf:movimentos  -> Movimentacoes_Estoque
     nf:vendas      -> Vendas
     nf:transacoes  -> Transacoes_Financeiras (receita lançada no caixa PJ)

   Com o Flask: cada função pública vira uma chamada à API
   (ex.: registrarVenda -> POST /api/vendas). No banco, a venda, a baixa do
   estoque, o log e o lançamento no caixa ficam numa única transação.
   ===================================================================== */
(() => {
  'use strict';

  // Mostra 3 produtos, 3 movimentações e 3 vendas de exemplo na primeira visita.
  // Troque para false quando quiser começar com tudo vazio.
  const DADOS_DE_EXEMPLO = true;

  const K = { prod: 'nf:produtos', mov: 'nf:movimentos', vend: 'nf:vendas', trans: 'nf:transacoes', demo: 'nf:negocio-demo' };

  const FORMAS = {
    pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Cartão de débito',
    credito: 'Cartão de crédito', fiado: 'A prazo / fiado',
  };
  const MOTIVOS = {
    entrada: ['Reposição', 'Compra de fornecedor', 'Bonificação'],
    saida: ['Avaria', 'Perda', 'Devolução ao fornecedor', 'Consumo próprio'],
  };
  const CATEGORIAS = ['Eletrônicos', 'Acessórios', 'Alimentos', 'Bebidas', 'Beleza', 'Casa', 'Papelaria', 'Vestuário', 'Outros'];

  /* ---------- Leitura e gravação ---------- */
  const ler = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const agora = () => new Date().toISOString();
  const falha = (erro, campo) => ({ ok: false, erro, campo });

  // Tudo junto: se algo der errado, nada é gravado
  function transacao(fn) {
    const db = { produtos: ler(K.prod), movimentos: ler(K.mov), vendas: ler(K.vend), transacoes: ler(K.trans) };
    let r;
    try { r = fn(db); } catch { return falha('Não foi possível concluir. Tente de novo.'); }
    if (!r || !r.ok) return r || falha('Não foi possível concluir. Tente de novo.');
    const salvou = [gravar(K.prod, db.produtos), gravar(K.mov, db.movimentos), gravar(K.vend, db.vendas), gravar(K.trans, db.transacoes)].every(Boolean);
    return salvou ? r : falha('Não foi possível salvar neste navegador.');
  }

  /* ---------- Dados de exemplo (iguais ao Figma) ---------- */
  function semear() {
    if (!DADOS_DE_EXEMPLO) return;
    try { if (localStorage.getItem(K.demo)) return; localStorage.setItem(K.demo, '1'); } catch { return; }
    if (ler(K.prod).length || ler(K.vend).length) return;

    const em = (dias, h, m) => { const d = new Date(); d.setDate(d.getDate() - dias); d.setHours(h, m, 0, 0); return d.toISOString(); };
    const produtos = [
      { id: 'ex-controle', nome: 'Controle', categoria: 'Eletrônicos', custo: 50, preco: 90, qtd: 10, minimo: 3, criado: em(0, 9, 0) },
      { id: 'ex-cabo', nome: 'Cabo USB-C', categoria: 'Acessórios', custo: 8, preco: 20, qtd: 4, minimo: 4, criado: em(6, 9, 0) },
      { id: 'ex-suporte', nome: 'Suporte de mesa', categoria: 'Acessórios', custo: 18, preco: 35, qtd: 0, minimo: 2, criado: em(6, 9, 0) },
    ];
    const venda = (id, p, q, forma, status, data) => ({
      id, produtoId: p.id, produtoNome: p.nome, quantidade: q, valorUnitario: p.preco, custoUnitario: p.custo,
      valorTotal: r2(p.preco * q), lucro: r2((p.preco - p.custo) * q), forma, status, data,
    });
    const [controle, cabo, suporte] = produtos;
    const vendas = [
      venda('ex-v1', cabo, 5, 'pix', 'Pago', em(1, 16, 40)),
      venda('ex-v2', suporte, 2, 'fiado', 'Pendente', em(2, 14, 10)),
      venda('ex-v3', cabo, 3, 'debito', 'Pago', em(5, 10, 25)),
    ];
    const movimentos = [
      { id: 'ex-m1', produtoId: controle.id, tipo: 'entrada_compra', qtd: 10, data: em(0, 9, 0), motivo: 'Estoque inicial' },
      { id: 'ex-m2', produtoId: cabo.id, tipo: 'saida_venda', qtd: 5, data: em(1, 16, 40), motivo: 'Venda registrada', vendaId: 'ex-v1' },
      { id: 'ex-m3', produtoId: suporte.id, tipo: 'perda_avaria', qtd: 1, data: em(1, 13, 15), motivo: 'Avaria' },
    ];
    const transacoes = vendas.filter((v) => v.status === 'Pago').map((v) => (
      { id: uid(), vendaId: v.id, tipoConta: 'PJ', natureza: 'receita', valor: v.valorTotal, data: v.data }));
    gravar(K.prod, produtos); gravar(K.mov, movimentos); gravar(K.vend, vendas); gravar(K.trans, transacoes);
  }

  /* ---------- Consultas ---------- */
  const produtos = () => ler(K.prod).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const getProduto = (id) => ler(K.prod).find((p) => p.id === id) || null;
  const movimentos = () => ler(K.mov).sort((a, b) => b.data.localeCompare(a.data));
  const vendas = () => ler(K.vend).sort((a, b) => b.data.localeCompare(a.data));
  const categorias = () => [...new Set([...CATEGORIAS, ...ler(K.prod).map((p) => p.categoria).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  // abaixo do mínimo (ou zerado): crítico | no mínimo: atenção | acima: regular
  function situacao(p) {
    if (p.qtd <= 0 || p.qtd < p.minimo) return 'critico';
    if (p.qtd === p.minimo) return 'atencao';
    return 'regular';
  }
  // Movimento de entrada (soma) ou saída (subtrai)
  const sinal = (m) => (m.tipo === 'entrada_compra' || m.tipo === 'estorno' ? 1 : -1);

  /* ---------- Produtos ---------- */
  function criarProduto(d) {
    return transacao((db) => {
      const nome = String(d.nome || '').trim();
      if (nome.length < 2) return falha('Informe o nome do produto.', 'nome');
      if (db.produtos.some((p) => p.nome.toLowerCase() === nome.toLowerCase())) return falha('Já existe um produto com esse nome.', 'nome');
      const custo = r2(d.custo), preco = r2(d.preco), qtd = Number(d.qtd), minimo = Number(d.minimo);
      if (!(custo > 0)) return falha('Informe o custo unitário.', 'custo');
      if (!(preco > 0)) return falha('Informe o preço de venda.', 'preco');
      if (!Number.isInteger(qtd) || qtd < 0) return falha('Use um número inteiro, de 0 em diante.', 'qtd');
      if (!Number.isInteger(minimo) || minimo < 0) return falha('Use um número inteiro, de 0 em diante.', 'minimo');
      const p = { id: uid(), nome, categoria: String(d.categoria || '').trim(), custo, preco, qtd, minimo, criado: agora() };
      db.produtos.push(p);
      if (qtd > 0) db.movimentos.push({ id: uid(), produtoId: p.id, tipo: 'entrada_compra', qtd, data: agora(), motivo: 'Estoque inicial' });
      return { ok: true, produto: p };
    });
  }

  /* ---------- Movimentações avulsas ---------- */
  function movimentar({ produtoId, direcao, motivo, qtd, obs }) {
    return transacao((db) => {
      const p = db.produtos.find((x) => x.id === produtoId);
      if (!p) return falha('Escolha um produto.', 'produto');
      const n = Number(qtd);
      if (!Number.isInteger(n) || n < 1) return falha('Informe uma quantidade inteira, de 1 em diante.', 'qtd');
      const entrada = direcao === 'entrada';
      if (!(MOTIVOS[entrada ? 'entrada' : 'saida'] || []).includes(motivo)) return falha('Escolha o motivo.', 'motivo');
      if (!entrada && n > p.qtd) return falha(`Só há ${p.qtd} un. em estoque. Não dá para tirar ${n}.`, 'qtd');
      p.qtd += entrada ? n : -n;
      db.movimentos.push({
        id: uid(), produtoId: p.id, tipo: entrada ? 'entrada_compra' : 'perda_avaria', qtd: n, data: agora(),
        motivo, obs: String(obs || '').trim(),
      });
      return { ok: true, produto: p };
    });
  }

  /* ---------- Venda (baixa + log + caixa PJ, tudo junto) ---------- */
  function registrarVenda({ produtoId, qtd, forma }) {
    return transacao((db) => {
      const p = db.produtos.find((x) => x.id === produtoId);
      if (!p) return falha('Escolha o produto vendido.', 'produto');
      const n = Number(qtd);
      if (!Number.isInteger(n) || n < 1) return falha('Informe uma quantidade inteira, de 1 em diante.', 'qtd');
      if (n > p.qtd) return falha(`Saldo insuficiente: só há ${p.qtd} un. de “${p.nome}”.`, 'qtd');
      if (!FORMAS[forma]) return falha('Escolha a forma de pagamento.', 'forma');

      const aVista = forma !== 'fiado';
      const valorTotal = r2(p.preco * n);
      const venda = {
        id: uid(), produtoId: p.id, produtoNome: p.nome, quantidade: n, valorUnitario: p.preco, custoUnitario: p.custo,
        valorTotal, lucro: r2((p.preco - p.custo) * n), forma, status: aVista ? 'Pago' : 'Pendente', data: agora(),
      };
      db.vendas.push(venda);
      p.qtd -= n;
      db.movimentos.push({ id: uid(), produtoId: p.id, tipo: 'saida_venda', qtd: n, data: venda.data, motivo: 'Venda registrada', vendaId: venda.id });
      if (aVista) db.transacoes.push({ id: uid(), vendaId: venda.id, tipoConta: 'PJ', natureza: 'receita', valor: valorTotal, data: venda.data });
      return { ok: true, venda, produto: p };
    });
  }

  /* ---------- Desempenho do mês ---------- */
  function desempenho(ref = new Date()) {
    const mapa = new Map();
    vendas().filter((v) => v.status !== 'Cancelado').forEach((v) => {
      const d = new Date(v.data);
      if (d.getFullYear() !== ref.getFullYear() || d.getMonth() !== ref.getMonth()) return;
      const p = getProduto(v.produtoId);
      const a = mapa.get(v.produtoId) || { id: v.produtoId, nome: p ? p.nome : v.produtoNome, qtd: 0, receita: 0, lucro: 0 };
      a.qtd += v.quantidade; a.receita = r2(a.receita + v.valorTotal); a.lucro = r2(a.lucro + v.lucro);
      mapa.set(v.produtoId, a);
    });
    const lista = [...mapa.values()].map((a) => ({ ...a, margem: a.receita > 0 ? (a.lucro / a.receita) * 100 : 0 }));
    const maior = (campo) => lista.reduce((m, a) => (!m || a[campo] > m[campo] ? a : m), null);
    return { maisVendido: maior('qtd'), maisLucrativo: maior('lucro'), total: lista.length };
  }

  semear();

  window.NFN = {
    FORMAS, MOTIVOS, produtos, getProduto, movimentos, vendas, categorias, situacao, sinal,
    criarProduto, movimentar, registrarVenda, desempenho,
  };
})();