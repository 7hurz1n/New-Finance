/* =====================================================================
   vendas.js — página Vendas
   Nova venda (com saldo em tempo real), resumo, histórico e desempenho de produtos.
   Registrar uma venda dá baixa no estoque, grava a movimentação e, se for à vista,
   lança a receita no caixa PJ — tudo em NFN.registrarVenda() (negocio.js).
   Com o Flask: fetch('/api/vendas', { method: 'POST', ... }).
   ===================================================================== */
(() => {
  'use strict';

  const { brl, num, tween, check, toast, reduce, setAnswerer } = window.NF;
  const N = window.NFN;
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const p2 = (n) => String(n).padStart(2, '0');
  const dataTxt = (iso) => { const d = new Date(iso); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} · ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const pct1 = (v) => `${num(Math.round(v * 10) / 10)}%`;

  const f = { prod: $('#vProd'), qtd: $('#vQtd') };
  const ui = {
    dicaProd: $('#vDicaProd'), dicaQtd: $('#vDicaQtd'), nota: $('#vNota'),
    unit: $('#rUnit'), lucro: $('#rLucro'), total: $('#rTotal'), salvar: $('#vSalvar'), lista: $('#listaVendas'),
  };
  const forma = () => $('input[name="forma"]:checked').value;
  let novaVenda = false;   // acabou de registrar (a primeira linha pisca)

  // "O Pix entra no caixa PJ." / "A prazo fica pendente..."
  const ENTRA = { pix: 'O Pix', dinheiro: 'O dinheiro', debito: 'O cartão de débito', credito: 'O cartão de crédito' };

  /* ---------- Produtos no seletor ---------- */
  function renderProdutos(manter) {
    const ps = N.produtos();
    f.prod.replaceChildren(new Option(ps.length ? 'Selecionar produto' : 'Nenhum produto cadastrado', ''));
    ps.forEach((p) => {
      const o = new Option(p.qtd > 0 ? p.nome : `${p.nome} (sem estoque)`, p.id);
      o.disabled = p.qtd <= 0;
      f.prod.appendChild(o);
    });
    const alvo = ps.find((p) => p.id === manter && p.qtd > 0) || ps.find((p) => p.qtd > 0);
    if (alvo) f.prod.value = alvo.id;
  }

  /* ---------- Resumo e saldo em tempo real ---------- */
  function atualizar() {
    const p = N.getProduto(f.prod.value), q = Number(f.qtd.value);
    const qtdOk = Number.isInteger(q) && q >= 1;
    const passou = !!p && qtdOk && q > p.qtd;

    if (p) {
      f.qtd.max = String(p.qtd);
      ui.dicaProd.textContent = p.qtd > 0 ? `${num(p.qtd)} ${p.qtd === 1 ? 'unidade disponível' : 'unidades disponíveis'} em estoque` : 'Sem estoque. Faça uma reposição antes de vender.';
      ui.dicaQtd.textContent = `Máximo de ${num(p.qtd)} un.`;
    } else {
      f.qtd.removeAttribute('max');
      ui.dicaProd.textContent = 'Escolha o produto para ver o saldo.';
      ui.dicaQtd.textContent = '\u00a0';
    }
    ui.dicaProd.classList.toggle('is-erro', !!p && p.qtd <= 0);
    ui.dicaQtd.classList.toggle('is-erro', passou);

    const total = p && qtdOk ? p.preco * q : 0;
    const lucro = p && qtdOk ? (p.preco - p.custo) * q : 0;
    ui.unit.textContent = p ? brl(p.preco) : 'R$ 0,00';
    ui.lucro.textContent = `${brl(lucro)} · ${total > 0 ? pct1((lucro / total) * 100) : '0%'}`;
    tween(ui.total, total, brl, 350);

    const fm = forma();
    const baixa = p && qtdOk ? `${q} ${q === 1 ? 'unidade será baixada' : 'unidades serão baixadas'} do estoque` : 'As unidades serão baixadas do estoque';
    ui.nota.textContent = fm === 'fiado'
      ? `Ao confirmar, ${baixa.toLowerCase()}. A prazo / fiado fica pendente e não entra no caixa PJ.`
      : `Ao confirmar, ${baixa.toLowerCase()}. ${ENTRA[fm]} entra no caixa PJ.`;

    ui.salvar.disabled = !p || !qtdOk || passou;
  }
  f.prod.addEventListener('change', () => { f.qtd.value = '1'; atualizar(); });
  f.qtd.addEventListener('input', atualizar);
  document.querySelectorAll('input[name="forma"]').forEach((r) => r.addEventListener('change', atualizar));

  /* ---------- Registrar ---------- */
  $('#formVenda').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = N.getProduto(f.prod.value), q = Number(f.qtd.value);
    const ok = [
      check(f.prod, !!p, 'Escolha o produto vendido.'),
      check(f.qtd, Number.isInteger(q) && q >= 1 && (!p || q <= p.qtd), p && q > p.qtd ? `Só há ${num(p.qtd)} un. em estoque.` : 'Informe uma quantidade inteira, de 1 em diante.'),
    ].every(Boolean);
    if (!ok) return (document.querySelector('[aria-invalid]') || f.qtd).focus();

    const r = N.registrarVenda({ produtoId: p.id, qtd: q, forma: forma() });
    if (!r.ok) { check(f.qtd, false, r.erro); return f.qtd.focus(); }

    novaVenda = true;
    renderProdutos(p.id);
    f.qtd.value = '1';
    renderHist();
    renderDesempenho();
    atualizar();
    novaVenda = false;
    const caixa = r.venda.status === 'Pago' ? 'Entrou no caixa PJ.' : 'Ficou pendente (fiado).';
    toast(`Venda registrada! Restam ${num(r.produto.qtd)} un. de ${r.produto.nome}. ${caixa}`);
  });

  /* ---------- Histórico ---------- */
  function renderHist() {
    ui.lista.replaceChildren();
    const lista = N.vendas().slice(0, 20);
    if (!lista.length) {
      const tr = el('tr'), td = el('td', 'vazio', 'Nenhuma venda registrada ainda. Use o formulário acima.');
      td.colSpan = 7;
      tr.appendChild(td);
      ui.lista.appendChild(tr);
      return;
    }
    lista.forEach((v, i) => {
      const tr = el('tr', i === 0 && novaVenda ? 'is-new' : '');
      tr.style.setProperty('--i', i);
      const p = N.getProduto(v.produtoId);
      const margem = v.valorTotal > 0 ? (v.lucro / v.valorTotal) * 100 : 0;
      const tdSt = el('td');
      tdSt.appendChild(el('span', v.status === 'Pago' ? 'pill pill--ok' : v.status === 'Pendente' ? 'pill pill--atencao' : 'pill', v.status));
      tr.append(el('td', 'forte', p ? p.nome : v.produtoNome), el('td', null, dataTxt(v.data)), el('td', null, num(v.quantidade)), el('td', null, N.FORMAS[v.forma] || v.forma), el('td', null, brl(v.valorTotal)), el('td', null, `${brl(v.lucro)} · ${pct1(margem)}`), tdSt);
      ui.lista.appendChild(tr);
    });
  }

  /* ---------- Desempenho do mês ---------- */
  function renderDesempenho() {
    const hoje = new Date();
    const mes = hoje.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    $('#mesLabel').textContent = mes.charAt(0).toUpperCase() + mes.slice(1);
    const d = N.desempenho(hoje), v = d.maisVendido, l = d.maisLucrativo;
    $('#dvNome').textContent = v ? v.nome : '—';
    $('#dvValor').textContent = v ? `${num(v.qtd)} ${v.qtd === 1 ? 'unidade' : 'unidades'}` : '—';
    $('#dvNota').textContent = v ? 'Maior volume de unidades vendidas no mês.' : 'Registre vendas neste mês para ver aqui.';
    $('#dlNome').textContent = l ? l.nome : '—';
    $('#dlValor').textContent = l ? brl(l.lucro) : '—';
    $('#dlNota').textContent = l ? `Margem de ${pct1(l.margem)} sobre as vendas do mês.` : 'Registre vendas neste mês para ver aqui.';
  }

  /* ---------- Atalhos usados pela IA proativa ---------- */
  window.NF_VENDAS = {
    vender: (id) => {
      if (id) { f.prod.value = id; f.qtd.value = '1'; atualizar(); }
      const card = $('#cardVenda');
      card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      card.classList.remove('is-pulse');
      void card.offsetWidth;
      card.classList.add('is-pulse');
      f.qtd.focus({ preventScroll: true });
    },
    pagamento: (valor) => { const r = $(`input[name="forma"][value="${valor}"]`); if (r) { r.checked = true; atualizar(); } },
  };

  /* ---------- Assistente: respostas desta página ---------- */
  setAnswerer((q) => {
    q = q.toLowerCase();
    if (/fiado|prazo|pendente/.test(q)) return 'Venda a prazo (fiado) baixa o estoque na hora, mas fica Pendente e só entra no caixa quando o cliente pagar.';
    if (/estoque|saldo|dispon|baixa/.test(q)) return 'Ao escolher o produto você vê o saldo. Não dá para vender mais do que há em estoque, e cada venda baixa o saldo sozinha.';
    if (/lucro|margem/.test(q)) return 'O lucro estimado é (preço de venda − custo) × quantidade. A margem é esse lucro dividido pelo total da venda.';
    if (/caixa|pix|pj/.test(q)) return 'Vendas pagas na hora (Pix, dinheiro e cartões) entram no caixa PJ. Só o fiado fica de fora até ser pago.';
    return null;
  });

  renderProdutos();
  renderHist();
  renderDesempenho();
  atualizar();
})();