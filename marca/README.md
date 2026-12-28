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

## Tipografia

Outfit Medium (500), licença OFL, em [`fonte/`](fonte). É o único peso definido no guia.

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

- Área de proteção: no logo, a altura do símbolo em volta; no símbolo, metade dela.
- Tamanho mínimo: logo com 100 px ou 25 mm de largura; símbolo com 16 px ou 6 mm de altura.
- Use os arquivos de [`logo/`](logo) e [`icone/`](icone). Não redesenhe o logo nem o escreva com a fonte.

## Ainda sem definição

O guia não cobre os itens abaixo. Pergunte antes de decidir e registre aqui a decisão.

- Cores de piso: saibro, rápida e grama.
- Cores de estado: livre, em jogo, sua vez, pausa e erro.
- Outros pesos da Outfit, escala de texto e fonte do placar e do cronômetro.
- Espaçamento, raios, sombras e componentes.

## Impressão

Os arquivos CMYK (EPS e PDF) e os do Illustrator não estão aqui, porque este repositório é público. Ficam no pacote original, `Neqst - Logotipo.rar`.
