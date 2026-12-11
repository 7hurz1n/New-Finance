/* =====================================================================
   dicas-importar.js — dicas da IA proativa na tela Importar extrato
   Carregue DEPOIS de importar.js e ANTES de proativa.js.
   Lê as contas pelo window.NF_CONTAS() (uma linha que você adiciona no importar.js)
   e o estado da tela (arquivo escolhido, PF/PJ, aviso de erro) direto do HTML.
   ===================================================================== */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);

  /* ---------- Ajudantes ---------- */
  const contas = () => (window.NF_CONTAS ? window.NF_CONTAS() : []);
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const tipoAtual = () => ($('input[name="tipo"]:checked') || {}).value || 'PF';
  const temArquivo = () => !$('#file').hidden;
  const temAlerta = () => !$('#alerta').hidden;

  // Dias desde o último envio de uma conta
  const diasDesde = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    return Math.round((hoje - new Date(y, m - 1, d)) / 864e5);
  };

  const ONDE = 'No app do seu banco procure por “Extrato” ou “Movimentações”, escolha o período (por exemplo, os últimos 30 dias), toque em “Exportar” ou “Compartilhar” e salve em PDF ou OFX.';
  const FORMATO = 'O OFX já vem organizado pelo banco (datas, valores e descrições separados), então a leitura é mais precisa. O PDF funciona quando o OFX não está disponível.';

  /* ---------- Respostas para perguntas digitadas ---------- */
  window.NF_RESPOSTA = (q) => {
    const s = q.toLowerCase();
    if (/pdf|ofx|formato/.test(s)) return FORMATO;
    if (/onde|encontr|baixar|exportar/.test(s)) return ONDE;
    if (/\bpf\b|\bpj\b|pessoal|neg[oó]cio|qual conta/.test(s)) return 'Use PF para o extrato da sua conta pessoal e PJ para o da conta do negócio. Enviar na conta errada mistura os números do seu lucro.';
    if (/per[ií]odo|quanto tempo|meses/.test(s)) return 'Comece pelos últimos 30 dias. Depois, envie os meses anteriores para ver melhor a evolução do seu saldo e do seu lucro.';
    return null;   // sem resposta própria: o motor usa a resposta padrão
  };

  /* ---------- Dicas ---------- */
  window.NF_DICAS = [
    /* ---- Envio do extrato (pulsa) ---- */
    { alvo: '.up', urgente: true,
      texto: () => {
        const tipo = tipoAtual();
        if (temAlerta()) return `${$('#alerta strong').textContent} ${$('#alerta p').textContent}`;
        if (temArquivo()) {
          const nome = $('#fileName').textContent;
          const ext = nome.split('.').pop().toLowerCase();
          const conta = tipo === 'PJ' ? 'do negócio (PJ)' : 'pessoal (PF)';
          const dica = ext === 'ofx'
            ? 'O OFX é o formato mais preciso, então a leitura tende a ser melhor.'
            : 'Se o seu banco também oferecer OFX, ele costuma ser mais preciso que o PDF.';
          return `“${nome}” está pronto para envio como conta ${conta}. Confira se o extrato é mesmo dessa conta, para não misturar PF e PJ. ${dica}`;
        }
        return `Marque se o extrato é da conta pessoal (PF) ou do negócio (PJ) e envie o arquivo. Agora está em ${tipo}. Enviar na conta errada mistura os números do seu lucro.`;
      },
      botoes: () => {
        const tipo = tipoAtual();
        if (temAlerta()) return [
          { t: 'Escolher outro arquivo', f: () => $('#arquivo').click() },
          { t: 'Onde encontro o extrato?', r: () => ONDE },
        ];
        if (temArquivo()) return [
          { t: 'Enviar extrato', f: () => { const b = $('#enviar'); if (!b.disabled) b.click(); } },
          { t: `Mudar para ${tipo === 'PF' ? 'PJ' : 'PF'}`, f: () => $(tipo === 'PF' ? '#tPj' : '#tPf').click() },
        ];
        return [
          { t: 'Escolher arquivo', f: () => $('#arquivo').click() },
          { t: 'Onde encontro o extrato?', r: () => ONDE },
        ];
      } },

    /* ---- Ajuda: onde encontrar ---- */
    { alvo: '.help',
      texto: () => `Na dúvida entre PDF e OFX? ${FORMATO}`,
      botoes: [
        { t: 'Qual período exportar?', r: () => 'Comece pelos últimos 30 dias. Depois, envie os meses anteriores para ver melhor a evolução do seu saldo e do seu lucro.' },
        { t: 'Meus dados estão seguros?', r: () => 'A página informa que seus dados são lidos com segurança e não são compartilhados. Envie apenas extratos das suas próprias contas.' },
      ] },

    /* ---- Contas conectadas ---- */
    { alvo: '.accounts',
      texto: () => {
        const lista = contas();
        if (!lista.length) return 'Você ainda não conectou nenhuma conta. Envie um extrato para começar.';
        const velhas = lista.map((c) => ({ c, d: diasDesde(c.ultimo) })).filter((x) => x.d >= 15).sort((a, b) => b.d - a.d);
        if (!velhas.length) return `Suas ${lista.length} contas estão com extratos recentes. Continue enviando todo mês para manter o saldo e o lucro corretos.`;
        const x = velhas[0], outras = velhas.length - 1;
        const resto = outras === 0 ? '' : outras === 1 ? ' Mais 1 conta também está desatualizada.' : ` Mais ${outras} contas também estão desatualizadas.`;
        return `A conta “${x.c.banco}” (${x.c.tipo}) não recebe extrato há ${plural(x.d, 'dia', 'dias')}.${resto} Extratos em dia deixam o saldo e o lucro mais corretos.`;
      },
      botoes: [
        { t: 'Enviar extrato atualizado', f: () => $('#addConta').click() },
        { t: 'Por que atualizar sempre?', r: () => 'Com extratos atualizados, seu saldo, seu lucro e os gráficos refletem a realidade, e fica mais fácil separar o que é PF e o que é PJ.' },
      ] },
  ];
})();
