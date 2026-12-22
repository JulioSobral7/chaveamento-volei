# Chaveamento de Vôlei de Areia - Checklist

## Regras definidas
- Vôlei de areia, times de 4 ou 5 jogadores
- Lista com 12 a 20 nomes, em geral
- Um jogo por confronto, até 15 ou 12, com 2 pontos de vantagem
- Hospedagem: GitHub Pages (HTML, CSS e JavaScript puros)

## A confirmar (o que o app faz hoje)
- [ ] Formato do torneio (eliminatória simples, folgas sorteadas)
- [ ] Acompanhamento ao vivo em vários celulares? (não, um aparelho só)
- [ ] Troca de lado (aviso a cada 5 pontos, ajustável)
- [ ] Há disputa de 3º lugar? (não)

## Estrutura
- [x] Criar `index.html`, `style.css` e `script.js`
- [x] Layout que funcione bem no celular

## Formação de equipes
- [x] Cadastrar e remover jogadores
- [x] Informar o nível de cada jogador (opcional)
- [x] Sortear times de 4, equilibrando por nível
- [x] Ajustar times e nomes à mão

## Chaveamento
- [x] Gerar a chave a partir dos times
- [x] Tratar número ímpar de times (folgas)
- [x] Mostrar a chave na tela
- [x] Avançar o vencedor automaticamente

## Placar
- [x] Escolher partida até 15 ou 12
- [x] Botões grandes de +1 e -1
- [x] Detectar o fim da partida e confirmar o vencedor
- [x] Avisar a troca de lado (ajustável)

## Resultado
- [x] Tela de campeão
- [x] Botão para começar um novo torneio

## Dados
- [x] Salvar o torneio no navegador (`localStorage`)

## Publicação
- [ ] Testar no computador e no celular
- [ ] Tornar o repositório público (exigido pelo Pages no plano gratuito)
- [ ] Ativar o GitHub Pages

## Testes
- Abrir `test.html` no navegador
