const V = window.Volei;
const $ = (id) => document.getElementById(id);
const CHAVE_SALVA = 'volei-areia';

let estado = { tela: 'jogadores', nomes: '', times: [], rodadas: [], meta: 15, troca: 5, atual: null };
try {
  estado = { ...estado, ...JSON.parse(localStorage.getItem(CHAVE_SALVA)) };
} catch { /* sem dados salvos ou armazenamento bloqueado */ }

function salvar() {
  try { localStorage.setItem(CHAVE_SALVA, JSON.stringify(estado)); } catch { /* segue sem salvar */ }
}

// Cria elementos usando texto puro, para nomes nunca virarem HTML.
function el(tag, props = {}, ...filhos) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
}

function mostrar(tela) {
  estado.tela = tela;
  salvar();
  for (const t of ['jogadores', 'times', 'chave', 'placar']) $('tela-' + t).hidden = t !== tela;
  ({ jogadores: telaJogadores, times: telaTimes, chave: telaChave, placar: telaPlacar })[tela]();
}

function telaJogadores() {
  $('nomes').value = estado.nomes;
  atualizarContagem();
}

function atualizarContagem() {
  const jogadores = V.lerJogadores($('nomes').value);
  const opcoes = V.opcoesDeTimes(jogadores.length);
  const anterior = Number($('qtd').value);
  $('qtd').replaceChildren(...opcoes.map((k) => el('option', { textContent: k })));
  if (opcoes.includes(anterior)) $('qtd').value = anterior;
  $('campo-qtd').hidden = opcoes.length < 2;
  $('sortear').disabled = opcoes.length === 0;
  $('contagem').textContent = `${jogadores.length} jogador(es). ` +
    (opcoes.length ? '' : 'Não dá para formar pelo menos 2 times de 4 ou 5.');
}

function sortear() {
  const jogadores = V.lerJogadores(estado.nomes);
  const k = Number($('qtd').value) || V.opcoesDeTimes(jogadores.length)[0];
  estado.times = V.sortearTimes(jogadores, k);
  mostrar('times');
}

function telaTimes() {
  $('erro-times').textContent = '';
  $('meta').value = estado.meta;
  $('troca').value = estado.troca;
  $('times').replaceChildren(...estado.times.map((t) => el('div', { className: 'cartao' },
    el('input', { value: t.nome, ariaLabel: 'Nome do time', oninput(e) { t.nome = e.target.value; salvar(); } }),
    el('textarea', { rows: 5, value: t.jogadores.join('\n'), ariaLabel: 'Jogadores do time',
      oninput(e) {
        t.jogadores = e.target.value.split('\n').map((n) => n.trim()).filter(Boolean);
        salvar();
      } }))));
}

function gerar() {
  const errado = estado.times.find((t) => t.jogadores.length < 4 || t.jogadores.length > 5);
  if (errado) {
    $('erro-times').textContent = `${errado.nome} está com ${errado.jogadores.length} jogador(es).`;
    return;
  }
  estado.meta = Number($('meta').value);
  estado.troca = Number($('troca').value);
  estado.rodadas = V.gerarChave(estado.times.length);
  mostrar('chave');
}

const nomeDoTime = (i) => (i === null ? 'A definir' : estado.times[i].nome || `Time ${i + 1}`);

function nomeDaRodada(r) {
  const faltam = estado.rodadas.length - r;
  return ['Final', 'Semifinal', 'Quartas de final'][faltam - 1] || `Rodada ${r + 1}`;
}

function cartaoPartida(p, r, i) {
  const cartao = el('div', { className: 'cartao' });
  p.times.forEach((t, lado) => {
    if (p.folga && t === null) return;
    cartao.append(el('div', { className: 'lado' + (p.vencedor === lado ? ' venceu' : '') },
      el('span', { textContent: nomeDoTime(t) }),
      el('span', { textContent: p.folga ? '' : p.pontos[lado] })));
    if (t !== null) cartao.append(el('small', { textContent: estado.times[t].jogadores.join(', ') }));
  });
  const abrir = () => { estado.atual = [r, i]; mostrar('placar'); };
  if (p.folga) {
    cartao.append(el('small', { textContent: 'Folga: avança direto' }));
  } else if (p.vencedor === null && !p.times.includes(null)) {
    cartao.append(el('button', { textContent: 'Marcar placar', onclick: abrir }));
  } else if (V.podeReabrir(estado.rodadas, r, i)) {
    cartao.append(el('button', { textContent: 'Corrigir', className: 'secundario',
      onclick() { V.reabrir(estado.rodadas, r, i); abrir(); } }));
  }
  return cartao;
}

function telaChave() {
  $('chave').replaceChildren(...estado.rodadas.map((rodada, r) => el('div', { className: 'rodada' },
    el('h2', { textContent: nomeDaRodada(r) }),
    ...rodada.map((p, i) => cartaoPartida(p, r, i)))));
  const final = estado.rodadas.at(-1)[0];
  $('campeao').hidden = final.vencedor === null;
  if (final.vencedor !== null) {
    const t = final.times[final.vencedor];
    $('campeao').replaceChildren('🏆 Campeão', el('strong', { textContent: nomeDoTime(t) }),
      estado.times[t].jogadores.join(', '));
  }
}

function telaPlacar() {
  const [r, i] = estado.atual;
  const p = estado.rodadas[r][i];
  const vencedor = V.ladoVencedor(p.pontos, estado.meta);
  $('info').textContent = `${nomeDaRodada(r)}: até ${estado.meta}, com 2 pontos de vantagem`;
  $('placar').replaceChildren(...p.times.map((t, lado) => el('div', { className: 'cartao' },
    el('div', { textContent: nomeDoTime(t) }),
    el('div', { className: 'pontos', textContent: p.pontos[lado] }),
    el('button', { textContent: '+1', className: 'mais', disabled: vencedor !== null,
      onclick() { p.pontos[lado]++; mostrar('placar'); } }),
    el('button', { textContent: '-1', className: 'secundario', disabled: p.pontos[lado] === 0,
      onclick() { p.pontos[lado]--; mostrar('placar'); } }))));
  const soma = p.pontos[0] + p.pontos[1];
  $('aviso').textContent = vencedor !== null
    ? `Fim de jogo: ${nomeDoTime(p.times[vencedor])} venceu!`
    : estado.troca && soma && soma % estado.troca === 0 ? 'Troca de lado!' : '';
  $('confirmar').hidden = vencedor === null;
}

$('nomes').oninput = () => { estado.nomes = $('nomes').value; salvar(); atualizarContagem(); };
$('sortear').onclick = sortear;
$('resortear').onclick = () => {
  const k = estado.times.length;
  const jogadores = V.lerJogadores(estado.nomes);
  estado.times = V.sortearTimes(jogadores, k);
  mostrar('times');
};
$('voltar').onclick = () => mostrar('jogadores');
$('gerar').onclick = gerar;
$('fechar').onclick = () => mostrar('chave');
$('confirmar').onclick = () => {
  V.confirmarVencedor(estado.rodadas, ...estado.atual, estado.meta);
  mostrar('chave');
};
$('novo').onclick = () => {
  if (!confirm('Apagar o torneio atual? A lista de nomes será mantida.')) return;
  estado.times = [];
  estado.rodadas = [];
  estado.atual = null;
  mostrar('jogadores');
};

mostrar(estado.tela);
