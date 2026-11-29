# Guia para a View — CRUD de Usuários em vetor de bytes

Este guia explica como usar o model, a persistência e o controller do TP4 para montar a visualização (`index.html`, `style.css` e `view.js`).

A ideia da aplicação é ajudar alunos de AEDs III a entender, **passo a passo**, o que acontece dentro de um arquivo quando fazemos cadastro, busca, alteração e exclusão de registros. Por isso, tudo o que a view precisa para desenhar e animar já vem pronto do controller.

---

## O que você precisa saber (resumo)

1. Você só conversa com o **`UsuarioController`**. Não é preciso mexer em `Usuario`, `UsuarioBD` ou `ByteStream`.
2. Toda operação devolve um objeto `{ sucesso, mensagem, dados, erros, passos }`.
3. `passos` é a lista de coisas que aconteceram no arquivo, em ordem. É o que você anima.
4. `getMapaBytes()` descreve o arquivo inteiro em "caixas" coloridas (cabeçalho, lápide, tamanho, cada campo...).
5. Tudo é **síncrono**. Quem controla o ritmo da animação é a view.

---

## Como incluir no `index.html`

São scripts comuns (sem `import`/`export`), então a **ordem importa**:

```html
<script src="conversoes/ByteStream.js"></script>
<script src="js/model/Usuario.js"></script>
<script src="js/persistence/UsuarioBD.js"></script>
<script src="js/controller/UsuarioController.js"></script>
<script src="js/view/view.js"></script>
```

No `view.js`:

```js
const ctrl = new UsuarioController();
```

Isso já carrega (ou cria) o arquivo guardado no LocalStorage. Os dados continuam lá quando a página é recarregada.

---

## Como o arquivo é organizado

O "arquivo" é um vetor de bytes. Ele começa com um cabeçalho e depois vem uma sequência de registros:

```
CABEÇALHO (4 bytes)
  último ID usado (int)

REGISTRO (repete até o fim do arquivo)
  lápide   1 byte   00 = válido, 01 = excluído
  tamanho  4 bytes  quantos bytes de dados vêm a seguir
  dados    N bytes  id, nome, cpf, dataNasc, numCel, email, senha
```

Os campos de texto (`nome`, `cpf`, `numCel`, `email`, `senha`) ocupam **2 bytes com o tamanho do texto + os bytes do texto em UTF-8**. A data ocupa 4 bytes (dias desde 01/01/1970) e o `id` ocupa 4 bytes.

### Exemplo: um usuário cadastrado

Ana Lima, CPF 52998224725, nascida em 10/02/1995, celular 31991239876, e-mail ana.lima@gmail.com, senha 1234.

```
00 00 00 01 00 00 00 00 46 00 00 00 01 00 08 41 6E 61 20 4C 69 6D 61 00 0B 35 32 ...
```

| Início | Tamanho | Campo | Valor |
|---|---|---|---|
| 0 | 4 | último ID (cabeçalho) | 1 |
| 4 | 1 | lápide | válido |
| 5 | 4 | tamanho | 70 |
| 9 | 4 | id | 1 |
| 13 | 10 | nome | "Ana Lima" |
| 23 | 13 | cpf | "52998224725" |
| 36 | 4 | dataNasc | "10/02/1995" |
| 40 | 13 | numCel | "31991239876" |
| 53 | 20 | email | "ana.lima@gmail.com" |
| 73 | 6 | senha | "1234" |

**Offset** é a posição de um byte dentro do arquivo (o primeiro byte é o offset 0). É a informação que você usa para destacar trechos.

### Conceitos que a visualização pode explicar

- **Lápide:** ao excluir, o registro **não é apagado**. Só o byte da lápide muda de `00` para `01`, e os demais bytes continuam no arquivo.
- **Atualização no mesmo lugar:** se o registro novo cabe no espaço do antigo, ele é sobrescrito e os bytes que sobram são zerados (aparecem como "espaço livre").
- **Atualização movendo o registro:** se não cabe, o registro antigo recebe a lápide e o novo é gravado no fim do arquivo.
- **Busca sequencial:** o arquivo é percorrido registro a registro, e os excluídos são pulados.

---

## O objeto de resultado

Todas as operações devolvem:

```js
{
  sucesso:  true,                 // deu certo?
  mensagem: 'Usuário "Ana Lima" cadastrado com ID 1.', // texto pronto para exibir
  dados:    { ... },              // depende da operação (tabela abaixo)
  erros:    [],                   // [{ campo, mensagem }] quando há erro de validação
  passos:   [ ... ]               // o que aconteceu no arquivo
}
```

Em caso de erro de validação, `erros` diz **qual campo** falhou (`campo: "cpf"`, por exemplo), para você mostrar a mensagem junto do campo certo. Erros gerais vêm com `campo: null`.

### `dados` de cada operação

| Operação | `dados` |
|---|---|
| `cadastrar` | `{ usuario, offset }` |
| `buscarPorId` / `buscarPorCpf` / `buscarPorEmail` | `{ usuario, offset }` (ou `null` se não achou) |
| `buscarPorNome` | `[{ usuario, offset }, ...]` |
| `listar` | `[{ usuario, offset }, ...]` (só registros válidos) |
| `atualizar` | `{ usuario, offset, offsetAnterior, estrategia }` |
| `excluir` | `{ usuario, offset }` |
| `login` | `{ usuario, offset }` (o `usuario` vem sem senha) |

`usuario` é um objeto simples: `{ id, nome, cpf, dataNasc, numCel, email, senha }`.
`offset` é onde o registro está no arquivo. Use-o para destacar o registro na tela.

`estrategia`, em `atualizar`, pode ser:
- `"sobrescrever"`: coube no mesmo espaço;
- `"mover-para-o-fim"`: não coube, então o antigo recebeu lápide e o novo foi para o fim;
- `"nenhuma"`: os valores eram iguais e nada foi gravado.

---

## Os passos (para animar)

Cada item de `passos` é um evento:

```js
{
  ordem: 1,
  acao: "LER_REGISTRO",
  tipo: "comparacao",
  offset: 4,
  tamanho: 75,
  descricao: 'Registro em 4 (70 bytes de dados): id=1, "Ana Lima" → corresponde.',
  hex: "00 00 00 00 46 00 00 00 01 ..."
}
```

- `offset` e `tamanho` dizem **qual trecho do arquivo destacar**. Quando `offset` é `null`, o passo não envolve nenhum byte (por exemplo, a validação), então só mostre a `descricao`.
- `descricao` é um texto em português pronto para a legenda.
- `hex` traz os bytes do trecho. Em passos de escrita, mostra o conteúdo **depois** da escrita.
- `tipo` serve para escolher a cor ou o ícone do passo: `leitura`, `escrita`, `comparacao`, `validacao`, `processamento` ou `erro`.

### Ações possíveis

| `acao` | Quando acontece |
|---|---|
| `VALIDAR` / `VALIDAR_FALHOU` | Validação dos dados antes de mexer no arquivo |
| `LER_CABECALHO` | Lê o último ID usado |
| `ESCREVER_CABECALHO` | Atualiza o último ID |
| `LER_REGISTRO` | Lê um registro durante a busca (`tipo: "comparacao"` quando ele corresponde) |
| `PULAR_EXCLUIDO` | Registro com lápide, que é pulado |
| `FIM_ARQUIVO` | Chegou ao fim sem achar (ou terminou a listagem). `tamanho` é 0 |
| `SERIALIZAR` | Converte o usuário em bytes |
| `ACRESCENTAR_REGISTRO` | Grava um registro no fim do arquivo |
| `SOBRESCREVER` | Atualização no mesmo lugar |
| `MARCAR_LAPIDE` | Marca um registro como excluído |
| `COMPARAR_SENHA` | Login: compara a senha |
| `ERRO` | Falha ao acessar o arquivo |

### Exemplo de animação

```js
function animar(passos, intervaloMs = 900) {
  passos.forEach((passo, i) => {
    setTimeout(() => {
      if (passo.offset !== null && passo.tamanho > 0) {
        destacarBytes(passo.offset, passo.tamanho); // função sua
      }
      legenda.textContent = passo.descricao;
    }, i * intervaloMs);
  });
}

const r = ctrl.buscarPorNome("ana");
animar(r.passos);
```

Uma ideia para mostrar o "antes e depois": chame `getMapaBytes()` antes da operação e de novo depois, e anime os `passos` entre os dois desenhos.

---

## Desenhando o arquivo: `getMapaBytes()`

```js
const mapa = ctrl.getMapaBytes();
// mapa.tamanhoTotal  -> tamanho do arquivo em bytes
// mapa.segmentos     -> lista de caixas, uma para cada campo
// mapa.registros     -> [{ indice, id, inicio, tamanho, excluido }]
// mapa.persistente   -> false se o LocalStorage não está disponível (dados só em memória)
```

Os segmentos são **contíguos e sem buracos**: o `inicio` de cada um é o `inicio + tamanho` do anterior. Cada segmento tem:

| Propriedade | Significado |
|---|---|
| `inicio`, `tamanho` | Posição e tamanho em bytes no arquivo |
| `tipo` | `"cabecalho"`, `"lapide"`, `"tamanho"`, `"campo"` ou `"sobra"` |
| `campo` | `ultimoId`, `lapide`, `tamanho`, `id`, `nome`, `cpf`, `dataNasc`, `numCel`, `email`, `senha`, `sobra` |
| `rotulo` | Nome para legenda (ex.: "Data de nascimento") |
| `valor` | Valor já decodificado (`null` no espaço livre) |
| `prefixo` | Bytes de tamanho no começo do campo (2 nos textos, 0 nos demais) |
| `registro` | Índice do registro (0, 1, ...), ou `null` no cabeçalho |
| `registroInicio` | Offset do registro a que o segmento pertence |
| `excluido` | `true` se o registro está com lápide |
| `cor` | Cor sugerida (CSS). Pode usar ou trocar |

Para mostrar os bytes em si, use `ctrl.getBytesHex()`, que devolve uma lista como `["00", "00", "00", "01", ...]`.

```js
const hex = ctrl.getBytesHex();
const mapa = ctrl.getMapaBytes();

mapa.segmentos.forEach((seg) => {
  const caixa = document.createElement("span");
  caixa.style.background = seg.cor;
  caixa.title = `${seg.rotulo}: ${seg.valor}`;
  caixa.textContent = hex.slice(seg.inicio, seg.inicio + seg.tamanho).join(" ");
  if (seg.excluido) caixa.classList.add("excluido");
  container.appendChild(caixa);
});
```

Para montar a **legenda**, use `Usuario.CAMPOS` (lista de `{ campo, rotulo, tipo }`) e `UsuarioController.CORES` (cor de cada campo).

---

## Operações

### Cadastrar

```js
const r = ctrl.cadastrar({
  nome: "Ana Lima",
  cpf: "529.982.247-25",
  dataNasc: "10/02/1995",
  numCel: "(31) 99123-9876",
  email: "ana.lima@gmail.com",
  senha: "1234",
});
```

O ID é gerado automaticamente. CPF e e-mail **não podem repetir** entre registros válidos.

### Buscar

```js
ctrl.buscarPorId(1);
ctrl.buscarPorCpf("529.982.247-25");
ctrl.buscarPorEmail("ana.lima@gmail.com");
ctrl.buscarPorNome("ana");   // parte do nome, sem diferenciar acentos nem maiúsculas
ctrl.listar();               // todos os usuários válidos
```

### Atualizar

Informe só os campos que mudam. O ID não pode ser alterado.

```js
const r = ctrl.atualizar(1, { numCel: "(31) 98765-1234" });
console.log(r.dados.estrategia); // "sobrescrever" ou "mover-para-o-fim"
```

Vale mostrar a `estrategia` na tela, porque é um dos pontos mais didáticos da visualização.

### Excluir

```js
ctrl.excluir(1);
```

Só a lápide muda. Quem mostrar o arquivo depois da exclusão verá o registro ainda lá, marcado como excluído.

### Login

```js
ctrl.login("ana.lima@gmail.com", "1234");
ctrl.getUsuarioLogado();  // objeto sem senha, ou null
ctrl.logout();
```

Para e-mail inexistente ou senha errada, a mensagem é a mesma ("E-mail ou senha incorretos.").

### Utilitários

```js
ctrl.popularExemplo();  // cadastra 3 usuários de exemplo (bom para demonstração)
ctrl.reiniciar();       // apaga todos os registros e mantém só o cabeçalho
ctrl.getBytes();        // Int8Array com o arquivo (cópia)
ctrl.getBytesHex();     // ["00", "00", ...]
```

---

## Validação e formatos aceitos

O controller valida e **normaliza** antes de gravar, então a view pode mandar o que o usuário digitou.

| Campo | Regra | O que é gravado |
|---|---|---|
| `nome` | 2 a 100 caracteres | Espaços extras removidos |
| `cpf` | 11 dígitos, com ou sem pontuação | Só os 11 dígitos |
| `dataNasc` | `dd/mm/aaaa` ou `aaaa-mm-dd` (valor de `<input type="date">`), data real, entre 1900 e hoje | `dd/mm/aaaa` |
| `numCel` | DDD + número (10 ou 11 dígitos), com ou sem pontuação | Só os dígitos |
| `email` | Formato de e-mail válido | Em minúsculas |
| `senha` | 4 a 50 caracteres | Como foi digitada |

Se quiser validar um formulário antes de enviar, `ctrl.validar(dados)` devolve `{ valido, erros, dados }` sem tocar no arquivo.

Por padrão o CPF só é conferido pelo tamanho. Para conferir também os dígitos verificadores:

```js
const ctrl = new UsuarioController(undefined, { validarDigitosCpf: true });
```

---

## Cuidados

- **Não guarde objetos no LocalStorage.** O trabalho exige que o único armazenamento seja o vetor de bytes. Quem salva é o `UsuarioBD`, e a view não deve gravar nada por conta própria.
- **Os bytes de `getBytes()` são `Int8Array`**, então valores acima de 127 aparecem negativos. Para exibir, use `getBytesHex()`.
- **Os offsets são sempre posições no arquivo inteiro**, não dentro do registro.
- **Datas** vêm como texto `dd/mm/aaaa`, não como `Date`.
- **A senha é gravada em texto simples** no arquivo. Isso é proposital, para os bytes ficarem legíveis na visualização.
- **Arquivo corrompido:** se o conteúdo do LocalStorage estiver inválido, o arquivo é recriado vazio e `ctrl.bd.avisoCarga` traz o motivo. Vale mostrar esse aviso, se existir.
- **Reiniciar:** durante os testes com usuários, `ctrl.reiniciar()` volta o arquivo ao estado inicial.

---

## Roteiro de teste do professor, em código

```js
ctrl.reiniciar();

// 1. Cadastrar Ana Lima
ctrl.cadastrar({
  nome: "Ana Lima", cpf: "529.982.247-25", dataNasc: "10/02/1995",
  numCel: "(31) 99123-9876", email: "ana.lima@gmail.com", senha: "1234",
});

// 2. Encontrar Ana Lima e ver a data de nascimento
const achada = ctrl.buscarPorNome("Ana Lima");
achada.dados[0].usuario.dataNasc; // "10/02/1995"

// 3. Atualizar o telefone
ctrl.atualizar(1, { numCel: "(31) 98765-1234" });

// 4. Excluir
ctrl.excluir(1);
```

---

## Tabela rápida

| Método | Parâmetros | Devolve em `dados` |
|---|---|---|
| `cadastrar(dados)` | nome, cpf, dataNasc, numCel, email, senha | `{ usuario, offset }` |
| `buscarPorId(id)` | número | `{ usuario, offset }` |
| `buscarPorCpf(cpf)` | texto | `{ usuario, offset }` |
| `buscarPorEmail(email)` | texto | `{ usuario, offset }` |
| `buscarPorNome(texto)` | texto | `[{ usuario, offset }]` |
| `listar()` | | `[{ usuario, offset }]` |
| `atualizar(id, campos)` | id e campos que mudam | `{ usuario, offset, offsetAnterior, estrategia }` |
| `excluir(id)` | id | `{ usuario, offset }` |
| `login(email, senha)` | textos | `{ usuario, offset }` |
| `logout()` / `getUsuarioLogado()` | | nada / usuário ou `null` |
| `validar(dados, parcial?)` | | `{ valido, erros, dados }` (não é um resultado padrão) |
| `getMapaBytes()` | | `{ tamanhoTotal, persistente, segmentos, registros }` |
| `getBytes()` / `getBytesHex()` | | `Int8Array` / lista de hex |
| `reiniciar()` / `popularExemplo()` | | resultado padrão |

---
---

# Documentação da Implementação do Front-End

Esta seção documenta a estrutura, os arquivos, os componentes visuais e todas as funções criadas na camada de apresentação (`index.html`, `css/style.css` e `js/view/view.js`), servindo como referência técnica para manutenção pela equipe ou por assistentes de IA.

## 1. Estrutura de Arquivos do Projeto

```text
/ (raiz do repositório)
├── index.html                        # Estrutura semântica da SPA, formulários CRUD, player e painéis visuais
├── guia-view.md                      # Documentação técnica completa (Back-end + Front-end)
├── conversoes/
│   └── ByteStream.js                 # Biblioteca de serialização/deserialização big-endian (Prof. Kutova)
├── css/
│   └── style.css                     # Estilos responsivos, tokens de tema Claro/Escuro e destaques de bytes
└── js/
    ├── model/
    │   └── Usuario.js                # Modelo de dados, metadados Usuario.CAMPOS e conversão toBytes/ler
    ├── persistence/
    │   └── UsuarioBD.js              # Persistência exclusiva do Int8Array em hex no LocalStorage
    ├── controller/
    │   └── UsuarioController.js      # Regras de negócio, validação, geração de passos e mapa de bytes
    └── view/
        └── view.js                   # Controlador de interface, máscaras, animações e renderização do arquivo
```

> **Regra de isolamento:** `view.js` nunca acessa `UsuarioBD`, `ByteStream` ou `localStorage` para manipular registros. Toda operação de dados passa exclusivamente pela instância global `const ctrl = new UsuarioController()`. A única chave própria da View no `localStorage` é `aeds3_view_tema` (`"light"` ou `"dark"`), destinada apenas à preferência visual de tema.

---

## 2. Arquitetura do `index.html` (Onde está cada componente)

A página é dividida em quatro regiões principais:

### A. Cabeçalho Fixo (`<header class="topbar">`) e Roteiro Guiado (`#painel-roteiro`)
- **Indicador de Persistência (`#badge-persistencia`):** mostra `"LocalStorage Ativo"` quando `mapa.persistente === true` ou `"Modo Memória (sem LocalStorage)"` caso o navegador bloqueie o armazenamento.
- **Botões Globais:**
  - `#btn-roteiro`: abre/fecha a gaveta `#painel-roteiro` contendo os 4 passos do roteiro de avaliação extensionista (caso **Ana Lima**), com botões `data-preset` (`ana-cadastrar`, `ana-buscar`, `ana-atualizar`, `ana-excluir`) que preenchem ou executam cada etapa automaticamente.
  - `#btn-popular`: chama `ctrl.popularExemplo()` para cadastrar 3 registros iniciais.
  - `#btn-reiniciar`: chama `ctrl.reiniciar()` após confirmação, resetando o arquivo para os 4 bytes iniciais do cabeçalho.
  - `#btn-tema`: alterna o atributo `data-theme` do `<html>` entre `"light"` e `"dark"`.
- **Banner de Aviso (`#aviso-carga`):** exibido automaticamente caso `ctrl.bd.avisoCarga` indique que o arquivo anterior no `localStorage` estava corrompido e precisou ser recriado.

### B. Coluna Esquerda (`<aside class="crud-column">`) — Operações e Registros Ativos
1. **Navegação por Abas (`.tabs`):** botões `.tab-btn` com `data-tab` (`cadastrar`, `consultar`, `atualizar`, `excluir`, `login`) que alternam a visibilidade dos painéis `#tab-<nome>`.
2. **Feedback Global (`#feedback-operacao`):** exibe `res.mensagem` estilizado como `.sucesso` (verde) ou `.erro` (vermelho).
3. **Aba Incluir (`#tab-cadastrar` / `#form-cadastrar`):**
   - Inputs: `#cad-nome`, `#cad-cpf`, `#cad-dataNasc`, `#cad-numCel`, `#cad-senha`, `#cad-email`.
   - Erros por campo: `<span class="field-error" data-erro-cad="<campo>">`.
   - Atalho `#btn-preencher-ana`: preenche o formulário com os dados de Ana Lima do roteiro de teste.
4. **Aba Consultar (`#tab-consultar` / `#form-consultar`):**
   - Seletor `#bus-tipo` (`nome`, `id`, `cpf`, `email`) e campo `#bus-valor`.
   - Botão `#btn-listar-todos`: chama `ctrl.listar()`.
   - Lista de cards encontrados em `#resultado-busca` com botões rápidos de **Alterar** e **Excluir**.
5. **Aba Alterar (`#tab-atualizar` / `#form-atualizar`):**
   - Busca registro pelo `#atu-id` via botão `#btn-carregar-usuario` e preenche `#atu-nome`, `#atu-cpf`, `#atu-dataNasc`, `#atu-numCel`, `#atu-senha`, `#atu-email`.
   - Card didático `#box-estrategia`: exibe qual estratégia o back-end adotou (`"sobrescrever"`, `"mover-para-o-fim"` ou `"nenhuma"`).
6. **Aba Excluir (`#tab-excluir` / `#form-excluir`):**
   - Campo `#exc-id` com pré-visualização instantânea do registro alvo em `#exc-preview` antes de marcar a lápide (`01`).
7. **Aba Login (`#tab-login` / `#form-login`):**
   - Autentica via `ctrl.login(email, senha)` e exibe a sessão ativa em `#sessao-ativa` com botão `#btn-logout`.
8. **Tabela de Registros Ativos (`#tabela-usuarios-body`):**
   - Alimentada por `ctrl.listar()`, mostra apenas registros válidos (`lápide = 00`) com `ID`, `Offset`, `Nome` e atalhos `Editar` / `Excluir`.

### C. Coluna Direita (`<section class="visualizer-column">`) — Visualização do Arquivo
1. **Barra de Métricas (`.metrics-bar`):**
   - `#stat-bytes` (tamanho total em bytes), `#stat-ultimo-id` (valor lido do cabeçalho), `#stat-total-reg` (registros físicos no arquivo), `#stat-ativos` (`lápide = 00`) e `#stat-excluidos` (`lápide = 01`).
2. **Player de Animação Passo a Passo (`.player-card`):**
   - Controles: seletor de ritmo `#passo-velocidade` (`1400ms`, `800ms`, `350ms`) e botões `#btn-passo-ant` (`⏮`), `#btn-passo-play` (`⏸`/`▶`), `#btn-passo-prox` (`⏭`) e `#btn-passo-fim` (`⏩`).
   - Metadados do passo atual: `#passo-contador`, badge `#passo-acao`, `#passo-offset-info`, `#passo-descricao`, trecho hexadecimal `#passo-hex` e linha do tempo clicável `#passos-timeline`.
3. **Legenda Interativa (`#legenda-campos`):**
   - Gera um botão `.legend-item` para cada tipo de segmento (`ultimoId`, `lapide`, `tamanho`, todos os campos de `Usuario.CAMPOS` e `sobra`) usando `UsuarioController.CORES`. Clicar em um item filtra/destaca apenas aquele campo no mapa e no hex dump.
4. **Mapa Estruturado Lógico → Física (`#mapa-registros`) + Inspetor (`#inspetor-byte`):**
   - `#inspetor-byte`: barra dinâmica atualizada no `mouseenter`/`click` de qualquer campo ou byte, exibindo offset, nome do campo, valor decodificado, bytes hexadecimais, valores com sinal (`Int8Array`), sem sinal (`Uint8`), binário (8 bits) e caractere ASCII.
   - `#mapa-registros`: renderiza o bloco do **Cabeçalho** (offset `0..3`) seguido de um `.record-block` para cada registro físico. Registros excluídos recebem borda tracejada vermelha (`.excluido`) e badge `LÁPIDE: 01 (EXCLUÍDO)`, mantendo seus bytes visíveis. Campos de texto destacam os **2 primeiros bytes de tamanho UTF-8** sublinhados (`.seg-prefix`).
5. **Vetor Contíguo Hex Dump (`#hex-grid`) + LocalStorage Bruto (`#raw-localstorage`):**
   - `#hex-grid`: grade contígua do offset `0` até o marcador `EOF @N` (`#eof-marker`), com borda superior colorida conforme o campo dono do byte.
   - `#raw-localstorage`: `<textarea>` dentro de `<details>` mostrando a string hexadecimal exata gravada em `localStorage["aeds3_usuarios.db"]`.

---

## 3. Arquitetura do `css/style.css`

- **Sistema de Temas (`:root` / `[data-theme="light"]` e `[data-theme="dark"]`):**
  - Toda a paleta é controlada por variáveis CSS (`--bg`, `--surface`, `--surface-2`, `--surface-3`, `--text`, `--text-strong`, `--text-muted`, `--border`, `--primary`, `--green`, `--amber`, `--red`, `--purple`).
  - As caixas coloridas de segmentos (`.segment-box`) mantêm texto escuro (`#0F172A`) sobre as cores pastéis de `UsuarioController.CORES` para garantir legibilidade em ambos os temas.
- **Classes de Estado Visual:**
  - `.excluido`: aplica borda tracejada e opacidade reduzida em registros marcados com lápide `01`.
  - `.step-highlight`, `.step-active` e `.active-step`: destacam em tempo real o bloco de registro, os segmentos e as células hexadecimais afetadas pelo passo atual da animação.
  - `.dimmed`: reduz a opacidade (`0.22`–`0.24`) dos demais campos quando o usuário filtra um campo específico na legenda.
- **Responsividade:**
  - Acima de `1180px`: grade de duas colunas (`430px` para o CRUD à esquerda + `1fr` para o visualizador à direita, até `1780px` de largura máxima).
  - Abaixo de `1180px`: empilha as colunas (`1fr`) e ajusta o roteiro guiado para 2 colunas.
  - Abaixo de `680px`: ajusta métricas para 2 colunas e formulários para 1 coluna.

---

## 4. Arquitetura do `js/view/view.js`

### Estado Global e Fluxo de Execução

1. **`ctrl`:** instância de `UsuarioController` criada no carregamento do script.
2. **`EstadoView`:** objeto central de estado da interface:
   - `passos`: array de passos retornado pela última operação do controller.
   - `indicePasso`: índice do passo atualmente destacado no player (`-1` quando inativo).
   - `timerAnimacao`: referência do `setInterval` ativo.
   - `pausado`: booleano indicando se a reprodução automática está pausada.
   - `filtroCampo`: nome do campo selecionado na legenda para destaque isolado (ou `null`).
3. **Ciclo de Vida de uma Operação:**
   - Usuário submete um formulário (ex.: `handleCadastrar`) $\rightarrow$ chama o método correspondente em `ctrl` $\rightarrow$ recebe `{ sucesso, mensagem, dados, erros, passos }` $\rightarrow$ passa o resultado para `processarResultadoOperacao(res)` $\rightarrow$ atualiza métricas, mapa lógico, hex dump e tabela via `atualizarVisualizacaoCompleta()` $\rightarrow$ dispara `iniciarAnimacaoPassos(res.passos)`.

### Mapa Completo de Funções em `view.js`

| Categoria | Função | Onde atua / O que faz |
|---|---|---|
| **Inicialização e Tema** | `mapearElementosDOM()` | Faz o cache de todos os IDs e seletores HTML no objeto global `DOM`. |
| | `inicializarTema()` / `aplicarTema(tema)` | Lê `aeds3_view_tema`, aplica `data-theme="light"` ou `"dark"` no `<html>` e atualiza o texto de `#btn-tema`. |
| | `verificarStatusInicial()` | Verifica `mapa.persistente` e `ctrl.bd.avisoCarga` para atualizar `#badge-persistencia` e `#aviso-carga`. |
| | `configurarEventos()` | Registra todos os `addEventListener` de abas, formulários, roteiro, botões globais e player. |
| | `ativarAba(nomeAba)` | Alterna a aba ativa (`.tab-btn.active`) e o painel visível (`.tab-panel.active`). |
| **Máscaras de Entrada** | `aplicarMascaraCPF(valor)` | Formata dígitos progressivamente como `000.000.000-00`. |
| | `aplicarMascaraData(valor)` | Formata dígitos progressivamente como `dd/mm/aaaa`. |
| | `aplicarMascaraCelular(valor)` | Formata dígitos progressivamente como `(31) 99123-9876` (10 ou 11 dígitos). |
| | `configurarMascarasInputs()` | Vincula as máscaras aos inputs de **Incluir**, **Alterar** e **Consultar** (quando `busTipo === "cpf"`). |
| **Handlers CRUD e Auth** | `handleCadastrar(e)` | Lê `#form-cadastrar`, chama `ctrl.cadastrar(dados)` e exibe erros por campo se falhar. |
| | `handleConsultar(e)` | Despacha para `buscarPorNome`, `buscarPorId`, `buscarPorCpf` ou `buscarPorEmail` conforme `#bus-tipo`. |
| | `handleAtualizar(e)` | Coleta os campos preenchidos em `#form-atualizar`, chama `ctrl.atualizar(id, campos)` e aciona `renderizarEstrategiaAtualizacao()`. |
| | `handleExcluir(e)` | Chama `ctrl.excluir(id)` para marcar a lápide (`01`) e limpa o formulário se tiver sucesso. |
| | `handleLogin(e)` | Chama `ctrl.login(email, senha)` e atualiza `#sessao-ativa` via `atualizarSessaoLogin()`. |
| **Feedback e Validação** | `processarResultadoOperacao(res)` | Centraliza a resposta do controller: exibe feedback, redesenha o arquivo e inicia a animação dos passos. |
| | `mostrarFeedback(mensagem, sucesso)` | Atualiza `#feedback-operacao` com classe `.sucesso` ou `.erro`. |
| | `limparErrosFormulario(prefixo)` / `exibirErrosCampos(erros, prefixo)` | Limpa ou preenche os `<span>` `[data-erro-cad]`, `[data-erro-atu]` e `[data-erro-exc]` e aplica `.input-invalid`. |
| **Renderização do Arquivo** | `atualizarVisualizacaoCompleta()` | Busca `ctrl.getMapaBytes()`, `ctrl.getBytesHex()` e `ctrl.getBytes()` e sincroniza toda a coluna direita + tabela de ativos + `#raw-localstorage`. |
| | `atualizarMetricas(mapa)` | Atualiza os 5 cards de `.metrics-bar` e o contador `#badge-ativos-count`. |
| | `renderizarLegenda()` / `alternarFiltroCampo(campo)` | Cria os botões de `#legenda-campos` e aplica/remove `.dimmed` nos segmentos e bytes ao clicar. |
| | `renderizarMapaRegistros(mapa, hexLista, bytesInt8)` | Desenha o bloco do cabeçalho (`0..3`) e cada `.record-block` em `#mapa-registros`. |
| | `criarCaixaSegmento(seg, hexLista, bytesInt8)` | Cria cada `.segment-box` colorido, sublinhando os 2 bytes de prefixo UTF-8 (`seg.prefixo === 2`) e conectando o hover/click ao inspetor. |
| | `renderizarHexDump(mapa, hexLista, bytesInt8)` | Renderiza todas as células `.hex-cell` contíguas em `#hex-grid` e adiciona o marcador `#eof-marker`. |
| **Inspetor de Bytes** | `atualizarInspetorSegmento(seg, fatiaHex, fatiaInt8)` | Exibe no `#inspetor-byte` o resumo completo de um campo (offset inicial..final, valor, hex e array `Int8`). |
| | `atualizarInspetorByteUnico(offset, hex, valorInt8, seg)` | Exibe no `#inspetor-byte` os detalhes de um único byte (offset, campo dono, `0xHex`, `Uint8`, `Int8`, binário e ASCII). |
| **Player Passo a Passo** | `iniciarAnimacaoPassos(passos)` | Inicializa `EstadoView.passos`, monta a timeline e dispara a reprodução automática. |
| | `retomarAnimacao()` / `pausarAnimacao()` / `resetarPlayerPassos()` | Controlam o `setInterval` conforme `#passo-velocidade` e o estado dos botões `⏮ ⏸ ⏭ ⏩`. |
| | `renderizarTimelinePassos()` | Cria os botões `.timeline-pill` clicáveis em `#passos-timeline`. |
| | `irParaPasso(indice)` | Atualiza contador, badge de ação, offset, descrição, hex do passo e chama `aplicarDestaqueVisualPasso()`. |
| | `aplicarDestaqueVisualPasso(passo)` / `limparDestaquesPasso()` | Destaca simultaneamente no `#hex-grid` (`.active-step`), no `#mapa-registros` (`.step-active` / `.step-highlight`) ou no `#eof-marker` o trecho `[offset, offset + tamanho)`. |
| **Auxiliares e Roteiro** | `renderizarResultadosBusca(res)` / `atualizarTabelaAtivos()` | Renderizam os cards de busca e a tabela de usuários ativos com máscaras aplicadas. |
| | `vincularBotoesAcaoRapida(container)` | Conecta os botões **Editar/Alterar** e **Excluir** das listas às abas correspondentes. |
| | `carregarUsuarioParaEdicao(id)` | Busca o registro por ID e preenche `#form-atualizar` com dados mascarados. |
| | `renderizarEstrategiaAtualizacao(dados)` | Exibe `#box-estrategia` explicando `"sobrescrever"` (in-place) vs. `"mover-para-o-fim"`. |
| | `atualizarPreviewExclusao(id)` / `atualizarSessaoLogin()` | Gerenciam o preview de exclusão em `#exc-preview` e o card de usuário logado em `#sessao-ativa`. |
| | `preencherFormularioAna()` / `executarPresetRoteiro(preset)` | Automatizam os 4 passos do roteiro de avaliação do professor para o caso **Ana Lima**. |
| | `escapeHtml(str)` | Sanitiza strings antes de inseri-las via `innerHTML` para evitar quebra de layout ou XSS. |