# Marca NEQST

Fonte da verdade da identidade visual. O original é o [guia da marca](guia-da-marca.pdf), de 17/12/2026. Substitui a paleta malva/ocre, a Bebas Neue + Archivo e o logo cursivo.

## Cores

| Nome | Token | HEX | RGB | CMYK |
|---|---|---|---|---|
| Verde escuro | `--neqst-verde-escuro` | `#0F271D` | 15 39 29 | 87 56 74 76 |
| Verde | `--neqst-verde` | `#173F2E` | 23 63 46 | 87 47 77 58 |
| Verde claro | `--neqst-verde-claro` | `#2C7A50` | 44 122 80 | 82 28 78 15 |
| Areia | `--neqst-areia` | `#F6F1E6` | 246 241 230 | 5 5 12 0 |
| Limão | `--neqst-limao` | `#95D800` | 149 216 0 | 49 0 100 0 |
| Laranja | `--neqst-laranja` | `#CE5D35` | 206 93 53 | 15 72 83 4 |

### Contraste

Calculado pela fórmula da WCAG; não consta no guia. O mínimo AA é 4,5:1 para texto comum e 3:1 para texto grande e ícones.

| Combinação | Contraste | Uso |
|---|---|---|
| Areia sobre verde escuro | 14,0 | Qualquer texto |
| Areia sobre verde | 10,4 | Qualquer texto |
| Limão sobre verde escuro | 9,1 | Qualquer texto |
| Limão sobre verde | 6,8 | Qualquer texto |
| Branco sobre verde claro | 5,2 | Qualquer texto |
| Verde claro sobre areia | 4,65 | Texto, no limite |
| Laranja com branco, areia ou verde escuro | 3,6 a 4,0 | Só texto grande e ícones |
| Limão sobre verde claro | 3,0 | Só texto grande e ícones |
| Limão sobre areia ou branco | 1,5 a 1,7 | Nunca em texto ou ícone |

## Pisos e estados da quadra

Decisão do time em 28/12/2026, complementar ao guia.

| Piso | Cor |
|---|---|
| Saibro | Laranja, `--neqst-piso-saibro` |
| Grama | Verde claro, `--neqst-piso-grama` |
| Rápida | Azul `#39678C`, `--neqst-piso-rapida`. Só para piso; não está no guia |

| Estado | Cor |
|---|---|
| Em jogo | Areia sobre verde escuro |
| Sua vez | Limão sobre verde escuro |
| Livre | Verde claro sobre areia |
| Pausa | Laranja sobre verde escuro, só em número grande e ícone |

O laranja é saibro e também pausa, então a pausa sempre leva o ícone e a palavra escrita. O limão em destaque é de "sua vez" e de quem é o próximo; botão comum não usa limão. A bolinha pode ser limão em fundo escuro, como no logo.

## Tipografia

Outfit Medium (500), licença OFL, em [`fonte/`](fonte). É o único peso definido no guia. Vale também para o placar e o cronômetro, com algarismos de largura fixa (`font-variant-numeric: tabular-nums`).

## Logo

| Versão | Fundo no guia | Arquivos |
|---|---|---|
| Verde e limão | Areia | `logo-verde-e-limao`, `simbolo-verde-e-limao` |
| Areia e limão | Verde escuro | `logo-areia-e-limao`, `simbolo-areia-e-limao` |
| Branco e limão | Verde claro | `logo-branco-e-limao`, `simbolo-branco-e-limao` |
| Uma cor: verde | Areia | `logo-verde`, `simbolo-verde` |
| Uma cor: areia | Verde | `logo-areia`, `simbolo-areia` |
| Uma cor: branco | Verde escuro | `logo-branco`, `simbolo-branco` |
| Uma cor: preto | Branco | `logo-preto`, `simbolo-preto` |

### Logo completo ou símbolo

Decisão do time em 29/12/2026, complementar ao guia.

| Situação | O que usar | Onde está |
|---|---|---|
| A marca está sozinha, sem outro texto na linha | Logo completo, com pelo menos 100 px | Tela inicial, login, e-mails, capa de slide, produtos |
| Divide a linha com outro texto, ou o espaço é pequeno | Símbolo | Totem e fila no celular (ao lado do nome da quadra), rodapé de slide |
| A plataforma pede um quadrado | Arquivos de `icone/` | Ícone do app, favicon, notificação |
| A tela tem seta de voltar, ou é folha, aviso ou diálogo | Nenhum | Parque, quadra, perfil, administração |

Uma vez por tela, sempre no canto superior esquerdo. Logo completo e símbolo nunca aparecem juntos. No app, use o componente `Logo` (`web/src/components/Logo.tsx`).

### A bolinha como status, só no app

Decisão do time em 28/12/2026, complementar ao guia. No símbolo do topo do app, a bolinha acompanha a pessoa. No logo completo, a bolinha muda do mesmo jeito.

| Situação | Bolinha | Arquivo |
|---|---|---|
| Esperando na fila | Laranja | `simbolo-verde-e-laranja.svg` |
| Em jogo | Limão | `simbolo-verde-e-limao.svg` |
| Fora da fila | Limão | `simbolo-verde-e-limao.svg` |

A versão laranja não é uma versão do logo: não use em slides, produtos, ícone do app nem no totem, que é uma tela de todos. A situação também aparece escrita na tela, nunca só na cor.

### Regras de uso

- Área de proteção: no logo, a altura do símbolo em volta; no símbolo, metade dela.
- Tamanho mínimo: logo com 100 px ou 25 mm de largura; símbolo com 16 px ou 6 mm de altura.
- Use os arquivos de [`logo/`](logo) e [`icone/`](icone). Não redesenhe o logo nem o escreva com a fonte.

## Interface

Decisão do time em 28/12/2026, complementar ao guia. Vale para app, painel, slide, PDF e planilha.

### Espaçamento e cantos

Só múltiplos da escala: 4, 8, 12, 16, 20, 32, 48, 64, 128 (`--neqst-esp-*`). O que é do mesmo assunto fica mais perto, e o espaço de fora nunca é menor que o de dentro. Se não couber, corte texto; não aperte.

| Onde | Margem | Entre blocos | Dentro do cartão | Entre itens |
|---|---|---|---|---|
| App | 20 | 20 | 16 | 12 |
| Slide 1920×1080 | 128 | 64 | 48 | 32 |
| Documento A4 | 20 mm | 32 | 16 | 12 |

Cantos: 4 em etiqueta e barra de gráfico, 6 em botão, campo e cartão, 12 em folha e slide. Sem sombra e sem degradê: o que separa os níveis é areia, branco e verde escuro.

### Ícones

Os de [`icones/`](icones), em grade de 24 com traço de 2. No app, os mesmos desenhos estão em `web/src/components/icons.tsx`. Verde escuro sobre claro, areia sobre escuro. Tamanho 20 ao lado de texto, 24 sozinho, 48 em slide. Se faltar um, desenhe na mesma grade.

### Botões

| Tipo | Sobre claro | Sobre verde ou verde escuro |
|---|---|---|
| Principal, um por tela | Verde claro, texto branco | Areia, texto verde escuro |
| Secundário | Contorno de 2 verde escuro | Contorno de 2 areia |
| Desligado | Contorno tracejado, sem fundo | Contorno tracejado, sem fundo |

Altura de 52, ou 60 na ação da tela; toque nunca menor que 44. Limão e laranja não são cor de botão.

### Sobreposições

| Tipo | Como é |
|---|---|
| Aviso | Verde com texto areia |
| Folha e diálogo | Areia, sobre o véu `--neqst-veu` |
| Tela cheia (sua vez, começou) | Verde escuro |

### Tabelas

Cabeçalho verde com texto areia, linhas em branco com divisória de 1 verde claro. Número à direita, com algarismos de largura fixa. No máximo uma linha em destaque, em verde claro com texto branco. Total em areia, com linha de 2 em cima.

### Gráficos

| Item | Sobre claro | Sobre escuro |
|---|---|---|
| Barras | Verde escuro | Areia |
| A barra que importa | Verde claro | Limão |

Linhas: até três séries, em verde escuro, verde claro e laranja, com o nome escrito na ponta. Mapa de calor, do menor para o maior: areia, verde claro, verde, verde escuro. O valor vai sempre escrito. Número de exemplo leva a etiqueta “Exemplo ilustrativo”.

## Raquete do jogador

Decisão do Gabriel em 28/12/2026. É do jogador, não da marca: a paleta abaixo vale só para a raquete, nunca para tela, botão, gráfico ou slide.

| Cor | HEX |
|---|---|
| Areia | `#F6F1E6` |
| Branco | `#FFFFFF` |
| Preto | `#111111` |
| Verde escuro | `#0F271D` |
| Verde | `#173F2E` |
| Verde claro | `#2C7A50` |
| Limão | `#95D800` |
| Amarelo | `#F2C230` |
| Laranja | `#CE5D35` |
| Vermelho | `#B5252B` |
| Vinho | `#6A1E33` |
| Rosa | `#EE9BB0` |
| Roxo | `#5C3D8F` |
| Azul marinho | `#1C2C54` |
| Azul | `#39678C` |
| Azul claro | `#8CC4E4` |

O fundo é sempre um dos três pisos: saibro, grama ou rápida. Quem entrou sem conta tem a raquete neutra, areia sobre verde escuro. Cor chapada, sem brilho nem degradê; a que some no piso ganha contorno sozinha. O desenho está em `web/src/components/Racket.tsx`, em milímetros: mude a proporção por lá, sem esticar o SVG.

## Ainda sem definição

O guia não cobre os itens abaixo. Pergunte antes de decidir e registre aqui a decisão.

- Cor de erro.
- Outros pesos da Outfit.
- Tema escuro e fotografia.

## Impressão

Os arquivos CMYK (EPS e PDF) e os do Illustrator não estão aqui, porque este repositório é público. Ficam no pacote original, `Neqst - Logotipo.rar`.
