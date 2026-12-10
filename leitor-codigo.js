/* Leitor de código de contas: boleto bancário e conta de consumo (arrecadação).
   Função pura, sem DOM. Valores em centavos; datas em "aaaa-mm-dd".
   Uso: lerCodigo(texto, hoje?) → {ok:true, tipo, segmento, nome, valor, vencimento, barras} ou {ok:false, erro}. */
(function (root) {
  'use strict';

  // Segmento = 2º dígito da conta de consumo. "nome" é a sugestão para o campo Nome.
  const SEGMENTOS = {
    1: ['Prefeitura', 'Prefeitura'], 2: ['Água', 'Água'], 3: ['Luz/Gás', 'Luz'], 4: ['Telefone/Internet', 'Telefone/Internet'],
    5: ['Órgão público', 'Órgão público'], 6: ['Carnê', 'Carnê'], 7: ['Multa de trânsito', 'Multa de trânsito']
  };

  // Módulo 10 (FEBRABAN): pesos 2,1,2,1… da direita; soma os algarismos de cada produto.
  function mod10(num) {
    let soma = 0, peso = 2;
    for (let i = num.length - 1; i >= 0; i--) {
      const p = +num[i] * peso;
      soma += p > 9 ? p - 9 : p;
      peso = peso === 2 ? 1 : 2;
    }
    return (10 - soma % 10) % 10;
  }
  // Soma com pesos 2 a 9 da direita, recomeçando em 2.
  function soma11(num) {
    let soma = 0, peso = 2;
    for (let i = num.length - 1; i >= 0; i--) { soma += +num[i] * peso; peso = peso === 9 ? 2 : peso + 1; }
    return soma;
  }
  // Conta de consumo: resto 0 ou 1 dá DV 0 (resto 10 dá 1, que já é 11 − 10).
  const mod11Consumo = num => { const r = soma11(num) % 11; return r < 2 ? 0 : 11 - r; };
  // Boleto bancário: 0, 10 ou 11 viram 1.
  const mod11Boleto = num => { const dv = 11 - soma11(num) % 11; return dv === 0 || dv > 9 ? 1 : dv; };

  // Fator de vencimento: 1000 = 03/07/2000; chegou a 9999 em 21/02/2025 e voltou a 1000 em 22/02/2025.
  // O mesmo fator vale para os dois ciclos: usa a data mais perto de hoje.
  const DIA = 864e5;
  const utc = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const isoUtc = t => new Date(t).toISOString().slice(0, 10);
  function dataDoFator(fator, hoje) {
    if (fator === 0) return null;  // boleto sem vencimento
    const antiga = utc('1997-10-07') + fator * DIA;
    const nova = utc('2025-02-22') + (fator - 1000) * DIA;
    const ref = utc(hoje);
    return isoUtc(fator >= 1000 && Math.abs(nova - ref) < Math.abs(antiga - ref) ? nova : antiga);
  }
  const hojeLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  const erro = msg => ({ ok: false, erro: msg });
  const NAO_CONFERE = 'Esse código não confere. Confira os números e tente de novo.';

  function consumo(barras) {
    const id = +barras[2];
    if (id < 6) return erro(NAO_CONFERE);
    const dv = id <= 7 ? mod10 : mod11Consumo;
    if (dv(barras.slice(0, 3) + barras.slice(4)) !== +barras[3]) return erro(NAO_CONFERE);
    const seg = SEGMENTOS[barras[1]] || [null, null];
    // 6 e 8: o campo é o valor em reais; 7 e 9: é um valor de referência (não serve como valor).
    const valor = id === 6 || id === 8 ? Number(barras.slice(4, 15)) || null : null;
    return { ok: true, tipo: 'consumo', segmento: seg[0], nome: seg[1], valor, vencimento: null, barras };
  }

  function boleto(barras, hoje) {
    if (mod11Boleto(barras.slice(0, 4) + barras.slice(5)) !== +barras[4]) return erro(NAO_CONFERE);
    return { ok: true, tipo: 'boleto', segmento: null, nome: null, valor: Number(barras.slice(9, 19)) || null,
      vencimento: dataDoFator(+barras.slice(5, 9), hoje), barras };
  }

  function lerCodigo(texto, hoje = hojeLocal()) {
    const s = String(texto ?? '').trim();
    if (!s) return erro('Cole o código da conta.');
    if (/[^\d\s.\-]/.test(s)) return erro('Use só os números do código (pode ter espaços, pontos e traços).');
    const n = s.replace(/\D/g, '');

    if (n.length === 44) return n[0] === '8' ? consumo(n) : boleto(n, hoje);

    if (n.length === 48) {
      if (n[0] !== '8') return erro(NAO_CONFERE);
      const dv = +n[2] <= 7 ? mod10 : mod11Consumo;
      let barras = '';
      for (let b = 0; b < 4; b++) {
        const bloco = n.slice(b * 12, b * 12 + 11);
        if (dv(bloco) !== +n[b * 12 + 11]) return erro(`O bloco ${b + 1} do código não confere. Confira esses números e tente de novo.`);
        barras += bloco;
      }
      return consumo(barras);
    }

    if (n.length === 47) {
      const campos = [[0, 9], [10, 20], [21, 31]];
      for (let c = 0; c < 3; c++) {
        const [ini, fim] = campos[c];
        if (mod10(n.slice(ini, fim)) !== +n[fim]) return erro(`O campo ${c + 1} do código não confere. Confira esses números e tente de novo.`);
      }
      const barras = n.slice(0, 4) + n[32] + n.slice(33, 47) + n.slice(4, 9) + n.slice(10, 20) + n.slice(21, 31);
      return boleto(barras, hoje);
    }

    return erro(`Esse código tem ${n.length} números. A linha digitável tem 47 ou 48, e o código de barras, 44.`);
  }

  const api = { lerCodigo, _mod10: mod10, _mod11Consumo: mod11Consumo, _mod11Boleto: mod11Boleto, _dataDoFator: dataDoFator };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(this);
