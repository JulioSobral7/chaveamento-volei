// Regras do torneio, sem nada de tela.
(function (root) {
  function embaralhar(lista, rand = Math.random) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Um nome por linha. Aceita "1. Ana", "2 - Bia" e nível opcional: "Caio, 5".
  function lerJogadores(texto) {
    return texto.split('\n').map((linha) => {
      // Tira emojis (ex.: ✅) e caracteres invisíveis que vêm do WhatsApp.
      const limpa = linha.replace(/[\p{Extended_Pictographic}\p{Cf}\uFE0F]/gu, '');
      let nome = limpa.trim().replace(/^\d+\s*[.)\-–]\s*/, '');
      let nivel = 3;
      const m = nome.match(/^(.*?)\s*[,;]\s*([1-5])$/);
      if (m) { nome = m[1]; nivel = Number(m[2]); }
      return { nome: nome.trim(), nivel };
    }).filter((j) => j.nome);
  }

  // Quantidades de times possíveis com 4 ou 5 jogadores em cada.
  function opcoesDeTimes(n) {
    const opcoes = [];
    for (let k = Math.max(2, Math.ceil(n / 5)); k <= Math.floor(n / 4); k++) opcoes.push(k);
    return opcoes;
  }

  function sortearTimes(jogadores, k, rand = Math.random) {
    const n = jogadores.length;
    if (!opcoesDeTimes(n).includes(k)) throw new Error('Quantidade de times inválida');
    const vagas = embaralhar(
      Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0)), rand);
    const times = vagas.map(() => ({ jogadores: [], soma: 0 }));
    // Do mais forte ao mais fraco, sempre no time com menor soma que ainda tem vaga.
    const fila = embaralhar(jogadores, rand).sort((a, b) => b.nivel - a.nivel);
    for (const j of fila) {
      const alvo = times
        .filter((t, i) => t.jogadores.length < vagas[i])
        .sort((a, b) => a.soma - b.soma || a.jogadores.length - b.jogadores.length)[0];
      alvo.jogadores.push(j.nome);
      alvo.soma += j.nivel;
    }
    return times.map((t, i) => ({ nome: 'Time ' + (i + 1), jogadores: t.jogadores }));
  }

  // Eliminatória simples. Cada partida tem dois lados (índice do time ou null).
  function gerarChave(k, rand = Math.random) {
    let ordem = [1, 2];
    while (ordem.length < k) {
      const total = ordem.length * 2 + 1;
      ordem = ordem.flatMap((s) => [s, total - s]);
    }
    const times = embaralhar([...Array(k).keys()], rand);
    const vagas = ordem.map((s) => (s <= k ? times[s - 1] : null));
    const nova = (a, b) => ({ times: [a, b], pontos: [0, 0], vencedor: null, folga: false });
    const rodadas = [[]];
    for (let i = 0; i < vagas.length; i += 2) {
      const p = nova(vagas[i], vagas[i + 1]);
      if (p.times.includes(null)) {
        p.folga = true;
        p.vencedor = p.times[0] === null ? 1 : 0;
      }
      rodadas[0].push(p);
    }
    while (rodadas[rodadas.length - 1].length > 1) {
      rodadas.push(Array.from({ length: rodadas[rodadas.length - 1].length / 2 }, () => nova(null, null)));
    }
    rodadas[0].forEach((p, i) => { if (p.folga) avancar(rodadas, 0, i); });
    return rodadas;
  }

  function avancar(rodadas, r, i) {
    const p = rodadas[r][i];
    if (r + 1 < rodadas.length) {
      rodadas[r + 1][Math.floor(i / 2)].times[i % 2] = p.times[p.vencedor];
    }
  }

  // Lado que venceu (0 ou 1), ou null. Precisa chegar à meta e abrir 2 pontos.
  function ladoVencedor([a, b], meta) {
    if (Math.max(a, b) < meta || Math.abs(a - b) < 2) return null;
    return a > b ? 0 : 1;
  }

  function confirmarVencedor(rodadas, r, i, meta) {
    const p = rodadas[r][i];
    const lado = ladoVencedor(p.pontos, meta);
    if (lado === null || p.vencedor !== null) return false;
    p.vencedor = lado;
    avancar(rodadas, r, i);
    return true;
  }

  // Só dá para corrigir um resultado se a partida seguinte ainda não começou.
  function podeReabrir(rodadas, r, i) {
    const p = rodadas[r][i];
    if (p.folga || p.vencedor === null) return false;
    if (r + 1 >= rodadas.length) return true;
    const seguinte = rodadas[r + 1][Math.floor(i / 2)];
    return seguinte.vencedor === null && seguinte.pontos[0] + seguinte.pontos[1] === 0;
  }

  function reabrir(rodadas, r, i) {
    if (!podeReabrir(rodadas, r, i)) return false;
    rodadas[r][i].vencedor = null;
    if (r + 1 < rodadas.length) rodadas[r + 1][Math.floor(i / 2)].times[i % 2] = null;
    return true;
  }

  const api = { lerJogadores, opcoesDeTimes, sortearTimes, gerarChave, ladoVencedor,
    confirmarVencedor, podeReabrir, reabrir };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Volei = api;
})(this);
