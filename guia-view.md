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
