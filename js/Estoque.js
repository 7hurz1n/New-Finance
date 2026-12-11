/* =====================================================================
   estoque.js — página Estoque
   Cadastrar produto, movimentar estoque, lista com situação (Regular, Atenção,
   Crítico), filtro por categoria e histórico de movimentações.
   Os dados vêm do negocio.js (window.NFN). Com o Flask: fetch('/api/produtos').
   ===================================================================== */
(() => {
  'use strict';

  const { brl, num, parseMoney, check, toast, reduce, setAnswerer } = window.NF;
  const N = window.NFN;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const p2 = (n) => String(n).padStart(2, '0');
  const dataTxt = (iso) => { const d = new Date(iso); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} · ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const SIT = { regular: ['Regular', 'pill pill--ok'], atencao: ['Atenção', 'pill pill--atencao'], critico: ['Crítico', 'pill pill--critico'] };

  let filtro = '';      // categoria escolhida no filtro ('' = todas)
  let novoId = null;    // produto recém-cadastrado (a linha pisca)
  let novoMov = false;  // acabou de registrar uma movimentação (a primeira linha pisca)

  /* ---------- Opções dos campos de escolha ---------- */
  const opcoes = (select, vazio, itens) => {
    const atual = select.value;
    select.replaceChildren(new Option(vazio, ''), ...itens.map(([valor, texto]) => new Option(texto, valor)));
    if (itens.some(([v]) => v === atual)) select.value = atual;
  };

  const f = { nome: $('#pNome'), cat: $('#pCat'), custo: $('#pCusto'), preco: $('#pPreco'), qtd: $('#pQtd'), min: $('#pMin') };
  const m = { prod: $('#mProd'), qtd: $('#mQtd'), tipo: $('#mTipo'), motivo: $('#mMotivo'), obs: $('#mObs'), dica: $('#mDica') };
  const DICA_PADRAO = m.dica.textContent;

  function renderCampos() {
    opcoes(f.cat, 'Selecionar', N.categorias().map((c) => [c, c]));
    opcoes(m.prod, 'Selecionar produto', N.produtos().map((p) => [p.id, p.nome]));
    opcoes(m.motivo, 'Selecionar motivo', N.MOTIVOS[m.tipo.value].map((x) => [x, x]));
  }

  /* ---------- Lista de produtos ---------- */
  const ui = { lista: $('#listaProd'), mov: $('#listaMov'), sub: $('#subLista') };

  function renderLista() {
    const todos = N.produtos();
    const ps = todos.filter((p) => !filtro || p.categoria === filtro);
    const precisam = todos.filter((p) => N.situacao(p) !== 'regular').length;
    ui.sub.textContent = todos.length
      ? `${todos.length} ${todos.length === 1 ? 'produto cadastrado' : 'produtos cadastrados'} · ${precisam ? `${precisam} ${precisam === 1 ? 'precisa' : 'precisam'} de reposição` : 'nenhum precisa de reposição'}`
      : 'Nenhum produto cadastrado ainda';

    ui.lista.replaceChildren();
    if (!ps.length) {
      const tr = el('tr'), td = el('td', 'vazio', todos.length ? 'Nenhum produto nesta categoria.' : 'Cadastre o primeiro produto no formulário acima.');
      td.colSpan = 7;
      tr.appendChild(td);
      ui.lista.appendChild(tr);
      return;
    }
    ps.forEach((p, i) => {
      const tr = el('tr', p.id === novoId ? 'is-new' : '');
      tr.style.setProperty('--i', i);
      const sit = N.situacao(p);
      const tdSit = el('td');
      tdSit.appendChild(el('span', SIT[sit][1], SIT[sit][0]));
      tr.append(el('td', 'forte', p.nome), el('td', null, p.categoria || 'Sem categoria'), el('td', null, brl(p.custo)), el('td', null, brl(p.preco)), el('td', null, `${num(p.qtd)} un.`), el('td', null, `${num(p.minimo)} un.`), tdSit);
      ui.lista.appendChild(tr);
    });
    novoId = null;
  }

  /* ---------- Histórico ---------- */
  function renderHist() {
    const nomes = new Map(N.produtos().map((p) => [p.id, p.nome]));
    ui.mov.replaceChildren();
    const lista = N.movimentos().slice(0, 12);
    if (!lista.length) {
      const tr = el('tr'), td = el('td', 'vazio', 'Nenhuma movimentação ainda.');
      td.colSpan = 5;
      tr.appendChild(td);
      ui.mov.appendChild(tr);
      return;
    }
    lista.forEach((x, i) => {
      const tr = el('tr', i === 0 && novoMov ? 'is-new' : '');
      tr.style.setProperty('--i', i);
      const entrada = N.sinal(x) > 0;
      const tdTipo = el('td');
      tdTipo.appendChild(el('span', entrada ? 'pill pill--ok' : 'pill', entrada ? 'Entrada' : 'Saída'));
      const motivo = [x.motivo, x.obs].filter(Boolean).join(' — ');
      tr.append(el('td', 'forte', nomes.get(x.produtoId) || 'Produto removido'), el('td', null, dataTxt(x.data)), tdTipo, el('td', null, `${entrada ? '+' : '−'}${num(x.qtd)} un.`), el('td', null, motivo));
      ui.mov.appendChild(tr);
    });
  }

  /* ---------- Filtro de categoria (mesmo menu das outras páginas) ---------- */
  const sel = $('[data-select]'), selBtn = $('.select__btn', sel), selList = $('.select__list', sel);
  const fechar = () => { selList.hidden = true; selBtn.setAttribute('aria-expanded', 'false'); };

  function renderFiltro() {
    const cats = [...new Set(N.produtos().map((p) => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (filtro && !cats.includes(filtro)) filtro = '';
    selList.replaceChildren(...['', ...cats].map((c) => {
      const li = el('li'), b = el('button', null, c || 'Todas');
      li.setAttribute('role', 'presentation');
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.dataset.v = c;
      b.setAttribute('aria-selected', String(c === filtro));
      li.appendChild(b);
      return li;
    }));
    $('#catLabel').textContent = `Categoria: ${filtro || 'todas'}`;
  }
  selBtn.addEventListener('click', () => {
    const abrir = selList.hidden;
    selList.hidden = !abrir;
    selBtn.setAttribute('aria-expanded', String(abrir));
  });
  selList.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    filtro = b.dataset.v;
    renderFiltro();
    renderLista();
    fechar();
    selBtn.focus();
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-select]')) fechar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });

  function renderTudo() { renderCampos(); renderFiltro(); renderLista(); renderHist(); }

  /* ---------- Máscara de dinheiro ---------- */
  $$('.money').forEach((input) => {
    input.addEventListener('focus', () => input.select());
    input.addEventListener('blur', () => { if (input.value.trim()) input.value = brl(parseMoney(input.value)); });
  });

  const inteiro = (campo) => campo.value.trim() !== '' && Number.isInteger(Number(campo.value)) && Number(campo.value) >= 0;
  const primeiroErro = (form) => { const e = $('[aria-invalid]', form); if (e) e.focus(); };

  /* ---------- Cadastrar produto ---------- */
  $('#formProd').addEventListener('submit', (e) => {
    e.preventDefault();
    const ok = [
      check(f.nome, f.nome.value.trim().length >= 2, 'Informe o nome do produto.'),
      check(f.custo, parseMoney(f.custo.value) > 0, 'Informe o custo unitário.'),
      check(f.preco, parseMoney(f.preco.value) > 0, 'Informe o preço de venda.'),
      check(f.qtd, inteiro(f.qtd), 'Informe um número inteiro, de 0 em diante.'),
      check(f.min, inteiro(f.min), 'Informe um número inteiro, de 0 em diante.'),
    ].every(Boolean);
    if (!ok) return primeiroErro(e.target);

    const r = N.criarProduto({
      nome: f.nome.value, categoria: f.cat.value, custo: parseMoney(f.custo.value), preco: parseMoney(f.preco.value),
      qtd: Number(f.qtd.value), minimo: Number(f.min.value),
    });
    if (!r.ok) {
      const campo = { nome: f.nome, custo: f.custo, preco: f.preco, qtd: f.qtd, minimo: f.min }[r.campo] || f.nome;
      check(campo, false, r.erro);
      return campo.focus();
    }
    novoId = r.produto.id;
    e.target.reset();
    renderTudo();
    toast(`“${r.produto.nome}” cadastrado no estoque!`);
    f.nome.focus();
  });

  /* ---------- Movimentar estoque ---------- */
  function previa() {
    const p = N.getProduto(m.prod.value), n = Number(m.qtd.value);
    if (p && Number.isInteger(n) && n > 0) {
      const depois = p.qtd + (m.tipo.value === 'entrada' ? n : -n);
      m.dica.textContent = `Saldo de ${p.nome}: ${num(p.qtd)} un. → ${num(depois)} un.`;
      m.dica.classList.toggle('is-erro', depois < 0);
    } else {
      m.dica.textContent = p ? `Saldo atual de ${p.nome}: ${num(p.qtd)} un.` : DICA_PADRAO;
      m.dica.classList.remove('is-erro');
    }
  }
  m.tipo.addEventListener('change', () => { opcoes(m.motivo, 'Selecionar motivo', N.MOTIVOS[m.tipo.value].map((x) => [x, x])); previa(); });
  m.prod.addEventListener('change', previa);
  m.qtd.addEventListener('input', previa);

  $('#formMov').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = N.getProduto(m.prod.value), n = Number(m.qtd.value);
    const saida = m.tipo.value === 'saida';
    const ok = [
      check(m.prod, !!p, 'Escolha o produto.'),
      check(m.qtd, Number.isInteger(n) && n >= 1, 'Informe uma quantidade inteira, de 1 em diante.'),
      check(m.motivo, !!m.motivo.value, 'Escolha o motivo.'),
    ].every(Boolean);
    if (!ok) return primeiroErro(e.target);
    if (saida && n > p.qtd) { check(m.qtd, false, `Só há ${num(p.qtd)} un. em estoque.`); return m.qtd.focus(); }

    const r = N.movimentar({ produtoId: p.id, direcao: m.tipo.value, motivo: m.motivo.value, qtd: n, obs: m.obs.value });
    if (!r.ok) { check(m.qtd, false, r.erro); return m.qtd.focus(); }
    const antes = m.prod.value;
    novoMov = true;
    m.qtd.value = '';
    m.obs.value = '';
    m.motivo.value = '';
    renderTudo();
    m.prod.value = antes;
    previa();
    toast(`Estoque atualizado: ${r.produto.nome} agora tem ${num(r.produto.qtd)} un.`);
    novoMov = false;
  });

  /* ---------- Atalhos usados pela IA proativa ---------- */
  const destacar = (card) => {
    card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    card.classList.remove('is-pulse');
    void card.offsetWidth;
    card.classList.add('is-pulse');
  };
  window.NF_ESTOQUE = {
    cadastrar: () => { destacar($('#cardCadastro')); f.nome.focus({ preventScroll: true }); },
    repor: (id) => {
      m.tipo.value = 'entrada';
      opcoes(m.motivo, 'Selecionar motivo', N.MOTIVOS.entrada.map((x) => [x, x]));
      if (id) m.prod.value = id;
      previa();
      destacar($('#cardMov'));
      m.qtd.focus({ preventScroll: true });
    },
    filtrar: (cat) => { filtro = cat || ''; renderFiltro(); renderLista(); destacar($('#cardLista')); },
  };

  /* ---------- Assistente: respostas desta página ---------- */
  setAnswerer((q) => {
    q = q.toLowerCase();
    if (/m[ií]nimo|reposi|acabando|alerta|cr[ií]tico|aten[cç][aã]o/.test(q)) return 'O estoque mínimo é o saldo em que você precisa repor. No mínimo, o produto aparece como Atenção. Abaixo dele (ou zerado), como Crítico.';
    if (/entrada|sa[ií]da|movimenta|perda|avaria|devolu/.test(q)) return 'Em Movimentar estoque você registra entradas (reposição, compra, bonificação) e saídas (avaria, perda, devolução, consumo próprio). Tudo fica no histórico.';
    if (/produto|cadastr|categoria/.test(q)) return 'Preencha nome, custo, preço, estoque inicial e estoque mínimo em Cadastrar produto. A categoria é opcional e ajuda a filtrar a lista.';
    return null;
  });

  renderTudo();
})();