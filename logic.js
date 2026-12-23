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

  // Só conta linhas numeradas ("1. Ana", "2) Bia", "3 - Caio"); o resto da mensagem é ignorado.
  // O (?!\d) evita que uma data como "22.12" vire jogador.
  function lerJogadores(texto) {
    return texto.split('\n').map((linha) => {
      // Tira emojis (ex.: ✅) e caracteres invisíveis que vêm do WhatsApp.
      const limpa = linha.replace(/[\p{Extended_Pictographic}\p{Cf}\uFE0F]/gu, '');
      const numerada = limpa.trim().match(/^\d{1,3}\s*[.)\-–](?!\d)(.*)$/);
      return numerada ? numerada[1].trim() : '';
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
    if (origem.t === destino.t) {
      if (destino.i !== null) {
        const j = times[origem.t].jogadores;
        [j[origem.i], j[destino.i]] = [j[destino.i], j[origem.i]];
      }
      return null;
    }
    const novos = times.map((t) => t.jogadores.slice());
    const nome = novos[origem.t][origem.i];
    if (destino.i === null) {
      novos[origem.t].splice(origem.i, 1);
      novos[destino.t].push(nome);
      if (novos[origem.t].length < 4 || novos[destino.t].length > 5) {
        return 'Cada time precisa ficar com 4 ou 5. Toque em um jogador para trocar.';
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

  // Todos contra todos: cada time enfrenta cada um dos outros uma vez.
  function gerarTabela(k) {
    let rodadas;
    if (k === 4) {
      rodadas = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
    } else {
      // Método do círculo; com número ímpar, um time descansa por rodada.
      const roda = [...Array(k).keys()];
      if (k % 2) roda.push(null);
      rodadas = Array.from({ length: roda.length - 1 }, () => {
        const jogos = [];
        for (let i = 0; i < roda.length / 2; i++) {
          const par = [roda[i], roda[roda.length - 1 - i]];
          if (!par.includes(null)) jogos.push(par.sort((a, b) => a - b));
        }
        roda.splice(1, 0, roda.pop());
        return jogos;
      });
    }
    return rodadas.map((jogos) => jogos.map((times) => ({ times, pontos: [0, 0], vencedor: null })));
  }

  // Ordena por vitórias, depois saldo de pontos, depois pontos feitos.
  const comparar = (a, b) => b.vitorias - a.vitorias ||
    (b.pro - b.contra) - (a.pro - a.contra) || b.pro - a.pro;

  function classificacao(k, rodadas) {
    const linhas = Array.from({ length: k }, (_, t) => ({ t, jogos: 0, vitorias: 0, pro: 0, contra: 0 }));
    for (const p of rodadas.flat()) {
      if (p.vencedor === null) continue;
      p.times.forEach((t, lado) => {
        linhas[t].jogos++;
        linhas[t].vitorias += p.vencedor === lado ? 1 : 0;
        linhas[t].pro += p.pontos[lado];
        linhas[t].contra += p.pontos[1 - lado];
      });
    }
    return linhas.sort(comparar);
  }

  // Times no primeiro lugar; vazio enquanto faltar jogo. Mais de um significa empate.
  function campeoes(k, rodadas) {
    if (rodadas.flat().some((p) => p.vencedor === null)) return [];
    const linhas = classificacao(k, rodadas);
    return linhas.filter((l) => comparar(l, linhas[0]) === 0).map((l) => l.t);
  }

  // Lado que venceu (0 ou 1), ou null. Precisa chegar à meta e abrir 2 pontos.
  function ladoVencedor([a, b], meta) {
    if (Math.max(a, b) < meta || Math.abs(a - b) < 2) return null;
    return a > b ? 0 : 1;
  }

  function confirmarVencedor(partida, meta) {
    const lado = ladoVencedor(partida.pontos, meta);
    if (lado === null || partida.vencedor !== null) return false;
    partida.vencedor = lado;
    return true;
  }

  const api = { lerJogadores, opcoesDeTimes, sortearTimes, montarEscolhidos, podeEscolher, trocar, gerarTabela, ladoVencedor,
    confirmarVencedor, classificacao, campeoes };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Volei = api;
})(this);
