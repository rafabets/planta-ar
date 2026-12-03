# Planta AR – protótipo

Página WebXR (Chrome no Android) que projeta uma **planta existente** em realidade aumentada, em escala reduzida (mesa) ou real (quarto, terreno).

## Rodar no PC
Na pasta `E:\Pessoal\Casa`:

```powershell
python -m http.server 8080 --bind 0.0.0.0 --directory prototipo
```

No PC, abra `http://localhost:8080` e use **"Prévia sem AR"** (clique = marcar ponto, botão direito arrastando = girar a vista, roda = zoom).

## Abrir no celular Android (mesma rede Wi‑Fi)
O AR só funciona em página "segura" (HTTPS). Para testar em rede local sem certificado:

1. No Chrome do celular, abra `chrome://flags/#unsafely-treat-insecure-origin-as-secure`
2. Ative a opção e escreva no campo: `http://192.168.18.2:8080`  (IP do PC)
3. Toque em **Relaunch** (reiniciar o Chrome).
4. Abra `http://192.168.18.2:8080`.

Se não abrir: o Firewall do Windows pode estar bloqueando o Python. Permita o acesso em rede privada.
O celular precisa ter o app **"Google Play Services for AR"** (ARCore), que é instalado pela Play Store.

## Como usar
1. **Abrir planta (DXF)**, ou **DXF de exemplo**.
2. **Pontos de referência**: no mapa da planta, toque num canto para definir **A** e depois **B**. Por padrão, A é o canto da frente à esquerda e B é o canto do fundo à esquerda. O painel mostra a distância A→B real e quanto ela mede na escala escolhida.
3. Escolha a **escala**: 1:20 por padrão (10 cm na mesa = 2 m reais). Use 1:1 para tamanho real.
4. **Iniciar AR** e mova o celular devagar até aparecer o anel.
5. **Toque onde fica o ponto A.**
6. Mova a mira na direção do B. Aparece a **régua** saindo de A, com marcação a cada metro real e números a cada 5 m (1 m na escala 1:1). O **anel verde** mostra onde o B deve cair. O painel mostra o comprimento atual, o alvo e quanto falta ou passou. A régua fica verde quando está na medida. **A planta acompanha a mira** em direção e tamanho: o A fica fixo e o B da planta vai até onde você aponta. O painel mostra a escala do momento e quanto a planta ocupa (ex.: 1:22,4 · 45,9 × 53,0 cm), para você ver se ela cabe na mesa.
7. **Toque no ponto B.** A planta é plotada **exatamente entre A e B**: o A da planta fica sobre o A marcado e o B da planta sobre o B marcado. O tamanho da planta vem da distância A–B que você marcou, e a **escala resultante** aparece no painel (ex.: 1:21,3). O painel também compara com a escala escolhida (ex.: "pedia 46,5 cm, planta menor 6,5%").

Depois de plotar:
- **Escala**: fica travada na escala resultante. Para mudar, use "Refazer A e B".
- **Paredes**: sem, baixas (1 m) ou altas (2,7 m). As paredes são maciças (opacas, com tampo): cada trecho de parede desenhado como contorno fechado (SOLID ou polilinha fechada) vira um bloco cheio.
- **Pavimento: Térreo ▸** (quando o arquivo tem mais de um pavimento): troca pelo outro pavimento no mesmo lugar e na mesma escala. O alinhamento entre os pavimentos é calculado pelos textos que se repetem nas duas plantas (ex.: "FRENTE", "RECUO FRONTAL"). Sem textos repetidos, o app usa o canto do contorno de cada desenho. Na tela inicial, o seletor "Mostrar" faz a mesma troca e mantém A e B nos mesmos cantos.
- **✂ Corte**: quando ligado, toda parede a menos de 2,5 m (em medida real) de onde o celular está fica com 1 m de altura. O círculo de corte anda com você pelo cômodo, não depende da mira, e funciona em qualquer escala. Na mesa, os 2,5 m viram poucos centímetros: o corte só aparece com o celular por cima da planta. Faz mais diferença com "Paredes: altas".
- **👁 Ocultar** (aparece quando o arquivo tem móveis com volume): com ele ligado, mire num móvel (ele fica laranja) e toque para ocultá-lo. No lugar fica só a sombra no chão. Mire na sombra e toque para trazer o móvel de volta. Peças de um mesmo móvel (tampo e pernas, bancada e cooktop) somem juntas. O botão mostra quantos estão ocultos, e "☰ Camadas → Reexibir móveis ocultos" traz todos de volta.
- **☰ Camadas**: liga e desliga, na hora, cada camada do arquivo (paredes, mobiliário, esquadrias, paisagismo, lote, escada…) e os nomes e áreas dos cômodos. Atalhos: "Mostrar tudo" e "Só paredes". A planta não sai do lugar, e a escolha vale também para a tela inicial.
- **Mira em / Você está em**: nome e área do ambiente.
- **Refazer A e B**: recomeça a marcação.

## Formato DXF
O DXF é o formato aberto de troca do AutoCAD, e quase todo programa de CAD exporta nele: AutoCAD, LibreCAD, QCAD, SketchUp, Revit, ArchiCAD. Arquivos DWG não são lidos: no programa, use "Salvar como / Exportar → DXF".

- **Unidade**: quando o arquivo informa a unidade (`$INSUNITS`), o app usa essa e não pergunta nada. Quando não informa, o app estima pelo tamanho e mostra um seletor para corrigir, caso as medidas pareçam erradas.
- **Camadas**: escolha o que aparece (**Ver**) e quais linhas viram **Parede 3D**. Camadas de cota e hachura começam ocultas. As de nome "parede/wall/alvenaria/muro" começam como parede.
- **Ambientes**: o nome de um cômodo (ex.: "COZINHA") é reconhecido de dois jeitos: quando está dentro de uma polilinha fechada de camada de ambientes ou pisos (ganha contorno colorido e área), ou quando tem um texto de área ao lado ("A = 14,23 m²"; mostra o nome e a área do projeto).
- **Portas e janelas**: o app acha os vãos entre os trechos de parede e liga cada um à etiqueta mais próxima (J3, P1, PV2…). No **quadro de esquadrias** do arquivo, lê o tipo, L × H e o peitoril de cada código. No 3D, a janela ganha parede abaixo do peitoril, vidro e parede acima. A porta ganha parede acima da altura dela. Sem quadro, vale o prefixo da etiqueta (J = janela) ou as linhas de caixilho no vão, com padrão de peitoril 1,00 m, janela até 2,10 m e porta de 2,10 m.
- **Vários desenhos no mesmo arquivo** (ex.: pavimento térreo e superior lado a lado): o app separa os desenhos e mostra "Mostrar: [Pavimento térreo ▾]" para escolher.
- **A e B padrão**: se o desenho tem os textos "FRENTE" e "FUNDO", o app usa esses textos para saber de que lado é a frente. Sem eles, a frente é a parte de baixo do desenho.
- Camadas de folha, carimbo, cotas, hachuras e cobertura começam ocultas.
- **Volumes 3D do arquivo** (móveis, muretas…): aparecem como estão no DXF, na camada deles, sem altura inventada. São lidos: espessura (código 39) e elevação (38/30) de linhas, polilinhas, círculos, arcos e SOLID; 3DFACE; malhas poliface e MESH; polilinha 3D; blocos inseridos com Z e escala Z. Uma parede que já tem espessura própria não recebe a altura de "Paredes: baixas/altas". Móvel sem volume no arquivo aparece só como desenho no chão.

Lidos: LINE, LWPOLYLINE (com arcos), POLYLINE (inclusive 3D e poliface), ARC, CIRCLE, SOLID (paredes preenchidas), 3DFACE, MESH, TEXT, MTEXT e blocos (INSERT). Não lidos: SPLINE, ELLIPSE, HATCH, cotas, sólidos ACIS (3DSOLID, REGION, BODY).

Exemplos: `exemplos/planta-opcao-08.dxf` (botão "DXF de exemplo") e `exemplos/teste-3d.dxf` (botão "Exemplo 3D": sala com móveis em cada forma de volume).

Para gerar um DXF com outra IA, use o prompt de `GUIA-DXF-PARA-IA.md`.
