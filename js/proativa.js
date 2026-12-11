/* =====================================================================
   proativa.js — IA proativa (ícones estilo comentário + chat pequeno)
   Carregue DEPOIS de common.js e script.js.
   Não mexe em nenhum arquivo seu: lê os valores que já estão na tela
   (NF.tween guarda o valor final em element.dataset.v).
   ===================================================================== */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const { brl, signed, pct, reduce } = window.NF;   // vem de common.js
  const KEY = 'nf:proativa';
  const v = (sel) => Number($(sel).dataset.v || 0);  // valor final de um número animado
  const mes = () => $('[data-month-label]').textContent;

  /* ---------- 1) DICAS ----------
     alvo    = elemento onde o ícone aparece
     urgente = o ícone pulsa para chamar atenção
     texto   = função que monta a fala da IA (roda na hora de abrir)
     botoes  = lista (ou função que devolve a lista) de:
               { t, r }    responde no chat
               { t, href } leva a outra página
               { t, f }    executa uma ação na página (fecha o chat), ex.: abrir uma janela
     Com o Flask: troque por dados de fetch('/api/dicas'). */
  const DICAS_INDEX = [
    { alvo: '.card--red', urgente: true,
      // EXEMPLO fixo: troque pelo dado real vindo do backend
      texto: () => 'Notei que você usou o Pix PJ para uma despesa de R$ 50,00 que parece pessoal (Mercado). Isso atrapalha sua análise de lucro real.',
      botoes: [
        { t: 'Aprender como separar', r: () => 'Toda despesa do negócio sai da conta PJ e toda despesa pessoal sai da PF. Para tirar dinheiro da empresa, faça um pró-labore: uma retirada fixa da PJ para a PF, em vez de pagar contas pessoais direto pela empresa.' },
        { t: 'Classificar gastos', r: () => 'Posso marcar esse gasto de R$ 50,00 como pessoal (PF). Assim ele deixa de contar contra o lucro da empresa.' },
      ] },
    { alvo: '.cards .card:nth-child(4)',
      texto: () => `Em ${mes()} seu lucro foi de ${pct(v('#vLucro'))} (${signed(v('#delta'))} no mês).`,
      botoes: [
        { t: 'Explicar este resultado', r: () => {
          const pf = v('#vPf'), pj = v('#vPj');
          return `Seu saldo total foi de ${brl(v('#startVal'))} para ${brl(v('#vTotal'))}. Hoje ${Math.round(pj / (pf + pj) * 100)}% do dinheiro está na conta PJ.`;
        } },
      ] },
    { alvo: '.chart',
      texto: () => `Em ${mes()} seu saldo total foi de ${brl(v('#startVal'))} para ${brl(v('#vTotal'))}. Passe o mouse sobre as linhas para ver cada dia.`,
      botoes: [
        { t: 'Explicar o gráfico', r: () => 'A linha verde é o saldo PF, a vermelha é o saldo PJ e a amarela é a soma das duas (total).' },
      ] },
    { alvo: '.aside .cta:first-child',
      texto: () => 'Se você importar seus extratos, eu consigo separar o que é PF e o que é PJ automaticamente.',
      botoes: [{ t: 'Importar extratos', href: 'importar.html' }] },
  ];
  // Cada página pode definir window.NF_DICAS (ex.: dicas-calculadora.js); sem isso, usa as da tela inicial
  const DICAS = window.NF_DICAS || DICAS_INDEX;

  /* ---------- 2) Elementos ---------- */
  const pop = $('#aiPop'), log = $('#aiLog'), acts = $('#aiActs');
  const form = $('#aiForm'), campo = $('#aiInput');
  const lado = $('#aiSide'), cont = $('#aiCount');
  if (!pop || !lado) return;

  let aberta = null;        // ícone aberto agora
  let dicaAtual = null;
  const lidas = new Set();  // dicas já abertas neste mês

  /* ---------- 3) Chat pequeno ---------- */
  function msg(quem, texto) {
    const p = document.createElement('p');
    p.className = `msg msg--${quem}`;
    p.textContent = texto;
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }

  // fonte = função que devolve texto (ou Promise de texto)
  async function responder(fonte) {
    const balao = msg('bot', '');
    balao.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
    const espera = new Promise((ok) => setTimeout(ok, reduce ? 0 : 800));
    let texto;
    try { [texto] = await Promise.all([Promise.resolve(fonte()), espera]); }
    catch { texto = 'Não consegui responder agora. Tente de novo em instantes.'; }
    balao.textContent = texto;
    log.scrollTop = log.scrollHeight;
  }

  // Pergunta digitada pela pessoa. Troque pelo Flask quando quiser:
  //   const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
  //     body: JSON.stringify({ pergunta: q, contexto: dicaAtual.alvo, mes: mes() }) });
  //   return (await r.json()).resposta;
  async function resposta(q) {
    const daPagina = window.NF_RESPOSTA && window.NF_RESPOSTA(q);   // cada página pode ter respostas próprias
    if (daPagina) return daPagina;
    const s = q.toLowerCase();
    if (/pr[óo]-?labore/.test(s)) return 'Pró-labore é o “salário” do dono: uma retirada fixa e registrada da PJ para a PF.';
    if (/pix|separar|mistur|pessoal/.test(s)) return 'Pagar algo pessoal pela PJ mistura as contas e esconde seu lucro real. O ideal é cada gasto sair da conta certa.';
    if (/lucro|resultado/.test(s) && $('#vLucro')) return `Em ${mes()} o lucro foi de ${pct(v('#vLucro'))}.`;
    return 'Ainda estou em fase de testes, mas posso falar de pró-labore, PF e PJ, lucro e gráfico. Qual deles te interessa?';
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = campo.value.trim();
    if (!q) return;
    campo.value = '';
    msg('user', q);
    responder(() => resposta(q));
  });

  /* ---------- 4) Abrir / fechar ---------- */
  function posicionar() {
    if (!aberta || pop.hidden) return;
    const r = aberta.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    const left = Math.min(Math.max(12, r.left - 16), innerWidth - w - 12);
    let top = r.bottom + 10;
    if (top + h > innerHeight - 12) top = Math.max(12, r.top - h - 10);   // sem espaço embaixo: abre em cima
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  function fechar(voltarFoco = false) {
    if (!aberta) return;
    aberta.setAttribute('aria-expanded', 'false');
    pop.hidden = true;
    if (voltarFoco) aberta.focus();
    aberta = null;
  }

  function abrir(dica, pin) {
    fechar();
    aberta = pin; dicaAtual = dica;
    pin.setAttribute('aria-expanded', 'true');
    pin.classList.remove('is-new');
    lidas.add(dica);
    contar();

    log.innerHTML = ''; acts.innerHTML = '';
    msg('bot', dica.texto());
    const lista = typeof dica.botoes === 'function' ? dica.botoes() : dica.botoes;
    lista.forEach((b, i) => {
      const el = document.createElement(b.href ? 'a' : 'button');
      el.className = 'btn btn--sm' + (i ? ' btn--ghost' : '');
      el.textContent = b.t;
      if (b.href) el.href = b.href;
      else if (b.f) { el.type = 'button'; el.addEventListener('click', () => { fechar(); b.f(); }); }
      else { el.type = 'button'; el.addEventListener('click', () => { msg('user', b.t); responder(b.r); }); }
      acts.appendChild(el);
    });
    pop.hidden = false;
    posicionar();
  }

  /* ---------- 5) Ícones nos elementos ---------- */
  const pins = DICAS.map((dica) => {
    const alvo = $(dica.alvo);
    if (!alvo) return null;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pin' + (dica.urgente ? ' is-new' : '');
    b.setAttribute('aria-label', 'Ver dica da IA');
    b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<svg class="icon"><use href="#i-sparkle"/></svg>';
    b.addEventListener('click', () => (aberta === b ? fechar() : abrir(dica, b)));
    alvo.appendChild(b);
    return { dica, b };
  }).filter(Boolean);

  /* ---------- 6) Aba lateral (ligar/desligar) ---------- */
  function contar() {
    const ligada = document.body.classList.contains('ai-on');
    const faltam = pins.filter((p) => !lidas.has(p.dica)).length;
    cont.textContent = ligada && faltam ? String(faltam) : '';
  }
  function ativar(on) {
    document.body.classList.toggle('ai-on', on);
    lado.setAttribute('aria-pressed', String(on));
    if (!on) fechar();
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* sem armazenamento */ }
    contar();
  }
  lado.addEventListener('click', () => ativar(!document.body.classList.contains('ai-on')));

  /* ---------- 7) Eventos gerais ---------- */
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(true); });
  document.addEventListener('click', (e) => {
    if (aberta && !pop.contains(e.target) && !e.target.closest('.pin')) fechar();
  });
  $('.aipop__x').addEventListener('click', () => fechar(true));
  addEventListener('resize', posicionar);
  addEventListener('scroll', posicionar, { passive: true });

  // Trocou o mês: os números mudam, então as dicas voltam a ser novidade
  const rotuloMes = $('[data-month-label]');   // só a tela inicial tem
  if (rotuloMes) new MutationObserver(() => {
    fechar(); lidas.clear();
    pins.forEach((p) => p.b.classList.toggle('is-new', !!p.dica.urgente));
    contar();
  }).observe(rotuloMes, { childList: true, characterData: true, subtree: true });

  let ligada = true;
  try { ligada = localStorage.getItem(KEY) !== '0'; } catch { /* padrão: ligada */ }
  ativar(ligada);
})();