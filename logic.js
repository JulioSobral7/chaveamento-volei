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

  // Um nome por linha. Aceita "1. Ana", "2 - Bia".
  function lerJogadores(texto) {
    return texto.split('\n').map((linha) => {
      // Tira emojis (ex.: ✅) e caracteres invisíveis que vêm do WhatsApp.
      const limpa = linha.replace(/[\p{Extended_Pictographic}\p{Cf}\uFE0F]/gu, '');
      return limpa.trim().replace(/^\d+\s*[.)\-–]\s*/, '').trim();
    }).filter(Boolean);
  }

  // Quantidades de times possíveis com 4 ou 5 jogadores em cada.
  function opcoesDeTimes(n) {
    const opcoes = [];
    for (let k = Math.max(2, Math.ceil(n / 5)); k <= Math.floor(n / 4); k++) opcoes.push(k);
    return opcoes;
  }

  // No máximo um super jogador por time.
  function sortearTimes(nomes, supers, k, rand = Math.random) {
    const n = nomes.length;
    if (!opcoesDeTimes(n).includes(k)) throw new Error('Quantidade de times inválida');
    const fortes = embaralhar(nomes.filter((j) => supers.includes(j)), rand);
    if (fortes.length > k) throw new Error('Há mais super jogadores do que times');
    const vagas = embaralhar(
      Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0)), rand);
    const times = vagas.map(() => []);
    const destinos = embaralhar([...Array(k).keys()], rand);
    fortes.forEach((j, i) => times[destinos[i]].push(j));
    const resto = embaralhar(nomes.filter((j) => !supers.includes(j)), rand);
    times.forEach((t, i) => {
      t.push(...resto.splice(0, vagas[i] - t.length));
    });
    return times.map((t, i) => ({ nome: 'Time ' + (i + 1), jogadores: embaralhar(t, rand) }));
  }

  // Escolha em rodízio: Time 1, 2, ..., k e volta ao 1.
  function montarEscolhidos(k, escolhas) {
    return Array.from({ length: k }, (_, i) => (
      { nome: 'Time ' + (i + 1), jogadores: escolhas.filter((_, p) => p % k === i) }));
  }

  // Recusa escolhas que quebrariam, agora ou no fim, a regra de um super por time.
  function podeEscolher(nomes, supers, k, escolhas, nome) {
    if (!nomes.includes(nome) || escolhas.includes(nome)) return false;
    const depois = [...escolhas, nome];
    const times = montarEscolhidos(k, depois);
    const qtdSupers = (t) => t.jogadores.filter((j) => supers.includes(j)).length;
    if (times.some((t) => qtdSupers(t) > 1)) return false;
    const faltamSupers = nomes.filter((j) => supers.includes(j) && !depois.includes(j)).length;
    const livres = times.filter((t, i) => qtdSupers(t) === 0 &&
      t.jogadores.length < Math.floor(nomes.length / k) + (i < nomes.length % k ? 1 : 0));
    return livres.length >= faltamSupers;
  }

  // Troca dois jogadores de time. Com destino.i nulo, só move para o outro time.
  // Devolve o motivo quando recusa; nesse caso, nada muda.
  function trocar(times, supers, origem, destino) {
    if (origem.t === destino.t) return null;
    const novos = times.map((t) => t.jogadores.slice());
    const nome = novos[origem.t][origem.i];
    if (destino.i === null) {
      novos[origem.t].splice(origem.i, 1);
      novos[destino.t].push(nome);
      if (novos[origem.t].length < 4 || novos[destino.t].length > 5) {
        return 'Cada time precisa ficar com 4 ou 5. Solte sobre um jogador para trocar.';
      }
    } else {
      novos[origem.t][origem.i] = novos[destino.t][destino.i];
      novos[destino.t][destino.i] = nome;
    }
    if (novos.some((t) => t.filter((j) => supers.includes(j)).length > 1)) {
      return 'Essa troca deixaria dois super jogadores no mesmo time.';
    }
    times.forEach((t, i) => { t.jogadores = novos[i]; });
    return null;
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

  const api = { lerJogadores, opcoesDeTimes, sortearTimes, montarEscolhidos, podeEscolher, trocar, gerarChave, ladoVencedor,
    confirmarVencedor, podeReabrir, reabrir };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Volei = api;
})(this);
