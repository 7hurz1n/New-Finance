/* =====================================================================
   resumo-vendas.js — bloco "Vendas e teto MEI" da página inicial
   Lê as vendas, o caixa PJ e a meta pelo window.NFN (negocio.js).
   O gráfico e os cards de saldo acima continuam sendo a simulação (script.js);
   este bloco mostra os números reais das vendas registradas.
   ===================================================================== */
(() => {
  'use strict';

  const { brl, num, tween } = window.NF;
  const N = window.NFN;
  const $ = (s) => document.querySelector(s);
  const pct1 = (v) => `${num(Math.round(v * 10) / 10)}%`;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  function render() {
    const hoje = new Date();
    const mes = hoje.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    $('#bizMes').textContent = `Vendas de ${mes} • o gráfico e os saldos acima são uma simulação`;

    /* ---- Cartões do mês ---- */
    const r = N.resumoMes(hoje), meta = N.meta();
    tween($('#rvFat'), r.faturamento, brl, 700);
    $('#rvFatN').textContent = r.vendas ? plural(r.vendas, 'venda no mês', 'vendas no mês') : 'Nenhuma venda registrada ainda';
    tween($('#rvLucro'), r.lucro, brl, 700);
    $('#rvLucroN').textContent = r.vendas ? `Margem de ${pct1(r.margem)}` : 'Aparece depois da primeira venda';
    tween($('#rvCaixa'), r.recebido, brl, 700);
    $('#rvCaixaN').textContent = r.aReceber > 0 ? `A receber (fiado): ${brl(r.aReceber)}` : 'Vendas à vista entram aqui';
    tween($('#rvMeta'), meta.pct, (v) => `${Math.round(v)}%`, 700);
    const fmt = meta.unidade ? (n) => `${num(n)} ${meta.unidade}` : brl;
    $('#rvMetaN').textContent = `${meta.nome}: ${fmt(meta.atual)} de ${fmt(meta.alvo)}`;

    /* ---- Termômetro do teto MEI ---- */
    const t = N.teto(hoje);
    const box = $('#teto');
    box.dataset.nivel = t.nivel;
    tween($('#tetoValor'), t.acumulado, brl, 900);
    $('#tetoDe').textContent = `de ${brl(t.limite)} (${pct1(t.pct)})`;
    const largura = Math.min(100, t.pct);
    requestAnimationFrame(() => { $('#tetoFill').style.width = `${largura}%`; });
    $('#tetoBar').setAttribute('aria-valuenow', String(Math.round(largura)));
    $('#tetoRest').textContent = brl(t.restante);
    $('#tetoMedia').textContent = brl(t.media);
    $('#tetoProj').textContent = brl(t.projecao);

    let aviso;
    if (t.nivel === 'estourou') {
      aviso = `Você passou do teto em ${brl(t.excesso)}. Converse com seu contador sobre o enquadramento do MEI.`;
    } else if (t.nivel === 'atencao') {
      aviso = `Atenção: você já usou ${pct1(t.pct)} do teto. Restam ${brl(t.restante)} até o fim do ano.`;
    } else {
      aviso = t.acumulado > 0
        ? `Você está dentro do limite. Ainda dá para faturar ${brl(t.restante)} neste ano.`
        : 'Ainda sem receitas neste ano. Cada venda à vista registrada em Vendas entra aqui.';
    }
    if (t.nivel === 'ok' && t.projecao > t.limite) aviso += ` No ritmo atual, a projeção do ano (${brl(t.projecao)}) passa do teto.`;
    $('#tetoAviso').textContent = aviso;
  }

  render();
  window.addEventListener('pageshow', (e) => { if (e.persisted) render(); });   // voltou pelo botão "voltar"
})();