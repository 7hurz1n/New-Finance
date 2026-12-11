/* =====================================================================
   dicas-metas.js — dicas da IA proativa na tela de Metas
   Carregue DEPOIS de metas.js e ANTES de proativa.js.
   Lê as metas pelo window.NF_METAS() (uma linha que você adiciona no metas.js).
   ===================================================================== */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const { brl, num } = window.NF;   // vem de common.js

  /* ---------- Ajudantes ---------- */
  const metas = () => (window.NF_METAS ? window.NF_METAS() : []);
  const pctOf = (g) => (g.alvo > 0 ? Math.min(100, Math.round((g.atual / g.alvo) * 100)) : 0);
  const fmt = (g) => (g.unidade ? (n) => `${num(n)} ${g.unidade}` : brl);
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  // Dias até o prazo (negativo = já passou; null = sem prazo)
  const diasAte = (iso) => {
    if (!iso) return null;
    const [y, m, d] = iso.split('-').map(Number);
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    return Math.round((new Date(y, m - 1, d) - hoje) / 864e5);
  };

  // "Isso dá cerca de R$ X por dia / semana / mês"
  const ritmo = (g, d) => {
    const f = fmt(g), falta = g.alvo - g.atual;
    if (d <= 0) return '';
    if (d <= 14) return `Isso dá cerca de ${f(falta / d)} por dia.`;
    if (d <= 60) return `Isso dá cerca de ${f(falta / (d / 7))} por semana.`;
    return `Isso dá cerca de ${f(falta / (d / 30))} por mês.`;
  };

  // Entre as outras metas, a que tem o prazo mais próximo e ainda não foi concluída
  const maisUrgente = () => {
    let achada = null;
    metas().slice(1).forEach((g, i) => {
      const d = diasAte(g.prazo);
      if (pctOf(g) < 100 && d !== null && d >= 0 && (!achada || d < achada.d)) achada = { g, i, d };
    });
    return achada;
  };

  /* ---------- Respostas para perguntas digitadas ---------- */
  window.NF_RESPOSTA = (q) => {
    const s = q.toLowerCase(), g = metas()[0];
    if (/prazo|ritmo|por semana|por m[eê]s|quanto.*guardar/.test(s) && g) {
      const d = diasAte(g.prazo);
      if (pctOf(g) >= 100) return `Você já concluiu “${g.nome}”. Parabéns!`;
      if (d === null) return 'Sua meta em destaque não tem prazo. Clique em Editar meta e defina um para eu calcular o ritmo.';
      if (d < 0) return 'O prazo da meta em destaque já passou. Vale ajustar o prazo ou o valor em Editar meta.';
      return `Para “${g.nome}” faltam ${fmt(g)(g.alvo - g.atual)} e ${plural(d, 'dia', 'dias')}. ${ritmo(g, d)}`;
    }
    if (/priorizar|foco|qual meta/.test(s)) return 'Foque em 1 ou 2 metas por vez. Terminar a mais próxima dá motivação e libera energia para a próxima.';
    if (/boa meta|smart|definir meta/.test(s)) return 'Uma boa meta é específica, mensurável e tem prazo. Em vez de “lucrar mais”, prefira “aumentar o lucro em R$ 800 até o fim do mês”.';
    return null;   // sem resposta própria: o motor usa a resposta padrão
  };

  /* ---------- Dicas ---------- */
  window.NF_DICAS = [
    /* ---- Meta do mês (pulsa) ---- */
    { alvo: '.feature', urgente: true,
      texto: () => {
        const g = metas()[0];
        if (!g) return 'Crie sua primeira meta e eu te ajudo a acompanhar o ritmo.';
        const p = pctOf(g), falta = g.alvo - g.atual, d = diasAte(g.prazo);
        if (p >= 100) return `Parabéns! Você concluiu “${g.nome}”. Que tal já definir a próxima meta?`;
        if (d === null) return `Você está a ${p}% de “${g.nome}” e faltam ${fmt(g)(falta)}. Com um prazo definido eu calculo quanto você precisa avançar por semana.`;
        if (d < 0) return `O prazo de “${g.nome}” passou há ${plural(-d, 'dia', 'dias')} e ainda faltam ${fmt(g)(falta)}. Vale ajustar o prazo ou o valor para a meta ficar realista.`;
        if (d === 0) return `Hoje é o último dia de “${g.nome}” e faltam ${fmt(g)(falta)}.`;
        return `Faltam ${fmt(g)(falta)} para “${g.nome}” e ${plural(d, 'dia', 'dias')} até o prazo. ${ritmo(g, d)}`;
      },
      botoes: () => {
        const g = metas()[0];
        if (g && pctOf(g) >= 100) return [{ t: 'Criar nova meta', f: () => $('#novaMeta').click() }];
        return [
          { t: 'Atualizar progresso', f: () => $('#fProg').click() },
          { t: 'Editar meta ou prazo', f: () => $('#fEdit').click() },
        ];
      } },

    /* ---- Resumo: metas em andamento ---- */
    { alvo: '.stats .stat-card:first-child',
      texto: () => {
        const abertas = metas().filter((g) => pctOf(g) < 100);
        if (!abertas.length) return 'Todas as suas metas foram concluídas. Hora de criar uma nova!';
        const perto = abertas.reduce((a, b) => (pctOf(b) > pctOf(a) ? b : a));
        return `Você tem ${plural(abertas.length, 'meta em andamento', 'metas em andamento')}. A mais perto de ser concluída é “${perto.nome}” (${pctOf(perto)}%): faltam ${fmt(perto)(perto.alvo - perto.atual)}.`;
      },
      botoes: [
        { t: 'Como priorizar metas?', r: () => 'Foque em 1 ou 2 metas por vez. Terminar a mais próxima dá motivação e libera energia para a próxima.' },
        { t: 'Criar nova meta', f: () => $('#novaMeta').click() },
      ] },

    /* ---- Outras metas ---- */
    { alvo: '.metas__sub',
      texto: () => {
        const outras = metas().slice(1);
        if (!outras.length) return 'Você só tem a meta do mês por enquanto. Metas menores e com prazo ajudam a manter a motivação.';
        const lista = outras.map((g) => `${g.nome} (${pctOf(g)}%)`).join(', ');
        const u = maisUrgente();
        const extra = u ? ` A de prazo mais próximo é “${u.g.nome}”, em ${plural(u.d, 'dia', 'dias')}. ${ritmo(u.g, u.d)}` : '';
        return `Suas outras metas: ${lista}.${extra}`;
      },
      botoes: () => {
        const u = maisUrgente();
        const lista = [];
        if (u) lista.push({ t: 'Ver a mais urgente', f: () => document.querySelectorAll('.goals .goal .btn')[u.i]?.click() });
        lista.push({ t: 'Criar nova meta', f: () => $('#novaMeta').click() });
        return lista;
      } },

    /* ---- Aprender ---- */
    { alvo: '.learn',
      texto: () => 'Quer aprender algo rápido? Posso explicar como transformar um desejo em uma meta que realmente sai do papel.',
      botoes: [
        { t: 'O que é uma boa meta?', r: () => 'Uma boa meta é específica, mensurável e tem prazo. Em vez de “lucrar mais”, prefira “aumentar o lucro em R$ 800 até o fim do mês”.' },
        { t: 'Como escolher o valor?', r: () => 'Olhe o que você já conseguiu nos últimos meses e some um passo realista: desafiador, mas possível. Metas impossíveis desmotivam.' },
      ] },
  ];
})();
