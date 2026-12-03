# Guia: como pedir a uma IA um DXF que o Planta AR entende

Copie o bloco abaixo como instrução (prompt) para a IA que gera o DXF. Depois descreva a casa: cômodos, medidas, portas, janelas e móveis.

Se a IA escreve código (Python), peça que use a biblioteca **ezdxf** e que entregue o arquivo `.dxf`. Ela acerta muito mais assim do que escrevendo o texto do DXF à mão.

---

```text
Gere uma planta baixa em DXF seguindo estas regras (o arquivo será lido por um app de realidade aumentada):

ARQUIVO
- DXF ASCII, versão R2000 (AC1015) ou mais nova. Se usar Python, use a biblioteca ezdxf.
- Unidade em METROS: header $INSUNITS = 6. Todas as medidas em metros (1 unidade = 1 m).
- Desenhe tudo no Model Space, em planta (vista de cima): X para a direita, Y para cima, Z = altura.
- A frente do lote/casa fica na parte de baixo do desenho (Y menor). Escreva o texto "FRENTE"
  fora da casa, do lado da rua, e "FUNDO" do lado oposto.
- Não use extrusão diferente da padrão (códigos 210/220/230 devem ficar 0,0,1).

CAMADAS (layers) – use exatamente estes nomes
- PAREDES     – paredes
- ESQUADRIAS  – etiquetas e linhas de portas e janelas
- MOBILIARIO  – móveis e equipamentos
- TEXTOS      – nomes e áreas dos cômodos, "FRENTE", "FUNDO"
- PISOS       – (opcional) contorno fechado de cada cômodo
- COTAS       – cotas (o app oculta)
- FOLHA       – carimbo, moldura e quadro de esquadrias (o app oculta, mas lê o quadro)
- LOTE        – (opcional) divisas do terreno

PAREDES
- Cada trecho de parede é um retângulo cheio: entidade SOLID (preferida) ou LWPOLYLINE fechada,
  com a espessura real da parede (ex.: 0,15 m). Alternativa: as duas faces da parede como LINE.
- Nas portas e janelas a parede é INTERROMPIDA: deixe o vão aberto, com o trecho de parede
  terminando de cada lado (as duas pontas ficam frente a frente, a distância = largura do vão).
- Não desenhe a parede por cima do vão.

PORTAS E JANELAS
- Ao lado de cada vão, na camada ESQUADRIAS, um TEXT curto com o código: J1, J2… (janelas),
  P1, P2… (portas), PV1… (porta de vidro/correr), V1… (vão livre).
- Na camada FOLHA, um quadro de esquadrias com uma linha por código, cada coluna um TEXT
  separado na mesma altura Y, nesta ordem:
    código | tipo | L x H | peitoril
  exemplos:  J1 | Janela de correr | 1,20 x 1,00 | 1,10
             P1 | Porta de abrir   | 0,80 x 2,10 | -
             V1 | Vão livre (sem porta) | 0,90 x 2,10 | -
  L = largura, H = altura, em metros com vírgula decimal. Peitoril só para janelas.
- A largura L do quadro deve ser igual à largura do vão desenhado.

CÔMODOS
- No centro de cada cômodo, na camada TEXTOS: um TEXT com o nome (ex.: "SALA", "COZINHA")
  e logo abaixo outro TEXT com a área no formato "A = 14,23 m²".
- Opcional: na camada PISOS, uma LWPOLYLINE fechada com o contorno interno do cômodo.

VÁRIOS PAVIMENTOS
- Desenhe cada pavimento ao lado do outro (ex.: térreo em X 0–20, superior em X 30–50),
  com pelo menos 5 m de espaço entre eles.
- Abaixo de cada um, um TEXT com o título: "PAVIMENTO TÉRREO", "PAVIMENTO SUPERIOR".
- Repita em todos os pavimentos, na MESMA posição relativa, os textos de referência
  ("FRENTE", "FUNDO", "RECUO FRONTAL"): o app usa esses textos para sobrepor os pavimentos.

MÓVEIS EM 3D (volumes reais; altura em Z, em metros)
Use uma destas formas, todas na camada MOBILIARIO:
1. Caixa simples: LWPOLYLINE fechada com o contorno do móvel, elevação (código 38) = altura
   da base e espessura (código 39) = altura do móvel.
   Ex.: cama: contorno 1,40 x 1,90, elevação 0, espessura 0,45.
        armário aéreo: elevação 1,50, espessura 0,70.
        tampo de mesa: elevação 0,72, espessura 0,04.
2. Cilindro: CIRCLE com espessura (39) e elevação no Z do centro (ex.: pernas de mesa, vasos).
3. SOLID com espessura (39): prisma de 3 ou 4 lados.
4. Formas livres: 3DFACE (faces de 3 ou 4 cantos com X, Y, Z),
   POLYLINE "polyface mesh" (flag 70 = 64) ou MESH.
5. Blocos: defina o móvel uma vez num BLOCK (base em 0,0,0) e insira com INSERT; o Z do
   INSERT (código 30) e a escala Z (código 43) são respeitados.
- Um móvel sem espessura e sem Z aparece só como desenho no chão.
- As paredes NÃO precisam de altura: o app gera paredes de 1 m ou 2,7 m. Se quiser uma
  altura específica (mureta, por exemplo), use espessura (39) na própria parede.

TEXTOS
- Use TEXT ou MTEXT. Acentos podem ir direto (UTF-8) ou como \U+00E1.
- Altura do texto (código 40) em metros: 0,15 a 0,25 para nomes, áreas e etiquetas.

NÃO USE (o app ignora)
- 3DSOLID, REGION, BODY, SURFACE (sólidos ACIS), SPLINE, ELLIPSE, HATCH, cotas como objeto
  geométrico, imagens, XREF, objetos em Paper Space (layouts).
- Se o programa só tiver sólidos ACIS, converta para malha (MESH ou 3DFACE) antes de exportar.
```

---

## Conferência rápida depois de gerar

Abra o arquivo no app e confira na tela inicial:

- **Planta: L × P m** com as medidas certas. Se aparecer o seletor de unidade, faltou `$INSUNITS = 6`.
- **N ambiente(s)** com a soma das áreas. Se faltar cômodo, falta o texto "A = … m²" perto do nome.
- **Esquadrias: N janela(s), M porta(s)/vão(s)**. Se faltar, o vão não ficou aberto na parede ou a etiqueta está longe do vão.
- **Camadas do desenho**: os nomes acima, com a contagem de itens.

O arquivo `exemplos/teste-3d.dxf` (botão "Exemplo 3D") tem um exemplo de cada forma de móvel em 3D.
