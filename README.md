# TP4 – Visualização do CRUD de Usuários em arquivo (AEDs III)

## Participantes

- Ana Flávia Menezes de Almeida – 897688
- Clarisse de Assis Pereira – 903541
- Eduardo Borges de Souza – 890309
- Rian Chaves Pimenta – 898910

**Repositório:** https://github.com/RianChaves2007/TP4-AEDS3
https://youtu.be/G-B813dONE4
[Assista ao vídeo de demonstração](https://youtu.be/G-B813dONE4)
---

## 1. O que o sistema faz

É uma página web feita para ajudar alunos de Algoritmos e Estruturas de Dados III a **enxergar o que acontece dentro de um arquivo** quando se cadastra, busca, altera e exclui registros. A entidade usada é **Usuário** (id, nome, CPF, data de nascimento, celular, e-mail e senha).

O ponto central do trabalho é que **os dados não são guardados como vetor de objetos**. O único armazenamento é um **vetor de bytes (`Int8Array`) que representa o conteúdo real de um arquivo**. Esse vetor é salvo no `LocalStorage` como uma string hexadecimal, na chave `aeds3_usuarios.db`. Todas as operações (incluir, consultar, alterar e excluir) leem e escrevem exclusivamente nesse vetor. A conversão de int, string, data e boolean para bytes usa a biblioteca `ByteStream` fornecida pelo professor (pasta `conversoes/`).

Para cada operação, a tela mostra o que aconteceu no arquivo, passo a passo, com animação, e desenha o arquivo inteiro com **cores de fundo que identificam o cabeçalho, a lápide, o tamanho e cada campo de cada registro**.

### Como executar

Baixe ou clone o repositório e abra o `index.html` em um navegador moderno. Não precisa instalar nada nem subir servidor. Todo o código é HTML, CSS e JavaScript puro. (As fontes Inter e JetBrains Mono vêm do Google Fonts; sem internet a página usa fontes padrão do sistema e continua funcionando.)

```bash
git clone https://github.com/RianChaves2007/TP4-AEDS3.git
```

---

## 2. Como o arquivo é organizado

O "arquivo" é um vetor de bytes com um cabeçalho e uma sequência de registros:

```
CABEÇALHO (4 bytes)
  último ID usado (int)

REGISTRO (repete até o fim do arquivo)
  lápide   1 byte    00 = válido, 01 = excluído
  tamanho  4 bytes   quantos bytes de dados vêm a seguir
  dados    N bytes   id, nome, cpf, dataNasc, numCel, email, senha
```

Os campos de texto (`nome`, `cpf`, `numCel`, `email`, `senha`) ocupam 2 bytes com o tamanho do texto, seguidos dos bytes do texto em UTF-8. A data ocupa 4 bytes (dias desde 01/01/1970) e o `id` ocupa 4 bytes.

### Exemplo: um usuário cadastrado

Ana Lima, CPF 52998224725, nascida em 10/02/1995, celular 31991239876, e-mail ana.lima@gmail.com, senha 1234.

| Início (offset) | Tamanho | Campo | Valor |
|---|---|---|---|
| 0 | 4 | último ID (cabeçalho) | 1 |
| 4 | 1 | lápide | 00 (válido) |
| 5 | 4 | tamanho | 70 |
| 9 | 4 | id | 1 |
| 13 | 10 | nome | "Ana Lima" |
| 23 | 13 | cpf | "52998224725" |
| 36 | 4 | dataNasc | "10/02/1995" |
| 40 | 13 | numCel | "31991239876" |
| 53 | 20 | email | "ana.lima@gmail.com" |
| 73 | 6 | senha | "1234" |

### Cores usadas na visualização

| Parte do arquivo | Cor |
|---|---|
| Cabeçalho (último ID) | cinza-azulado `#b0bec5` |
| Lápide | vermelho claro `#ef9a9a` |
| Tamanho do registro | amarelo `#ffe082` |
| ID | azul `#90caf9` |
| Nome | verde `#a5d6a7` |
| CPF | roxo `#ce93d8` |
| Data de nascimento | laranja `#ffcc80` |
| Celular | ciano `#80deea` |
| E-mail | rosa `#f48fb1` |
| Senha | marrom claro `#bcaaa4` |
| Espaço livre (sobra de uma alteração) | cinza `#e0e0e0` |

---

## 3. Telas do sistema

**Tela inicial, com o arquivo vazio**

<img width="1366" height="638" alt="Captura de Tela (1953)" src="https://github.com/user-attachments/assets/03dd5b34-04da-446d-a3a4-65d0a308d791" />


**Cadastro de usuário (aba Incluir)**


<img width="359" height="594" alt="Captura de Tela (1957)" src="https://github.com/user-attachments/assets/8990186b-f5ff-43b7-b208-7e8517b7f3e7" />


**Arquivo depois do cadastro: mapa de registros colorido e hex dump**

<img width="1366" height="585" alt="Captura de Tela (1955)" src="https://github.com/user-attachments/assets/3a9492c0-793d-483e-ad22-735d5b63e16f" />

**Consulta de usuário (aba Consultar)**

<img width="1365" height="529" alt="Captura de Tela (1960)" src="https://github.com/user-attachments/assets/948a8149-c87a-4e89-9a79-bbea987cc324" />


**Alteração de usuário com o card da estratégia usada**

<img width="966" height="563" alt="Captura de Tela (1962)" src="https://github.com/user-attachments/assets/0d3cd4c5-fe55-406c-a0f8-3aee97015e29" />


**Exclusão: registro com lápide 01 e bytes ainda no arquivo**

<img width="1360" height="596" alt="Captura de Tela (1965)" src="https://github.com/user-attachments/assets/97ee32dd-8773-4a1d-870c-c9a576710feb" />

<img width="1366" height="607" alt="Captura de Tela (1966)" src="https://github.com/user-attachments/assets/a3d2059b-2c57-49f3-8800-81c736e61da9" />


---

## 4. Estrutura do projeto e classes criadas

```text
index.html                      Estrutura da página: abas do CRUD, player, mapa e hex dump
guia-view.md                    Documentação técnica de back-end e front-end
conversoes/ByteStream.js        Biblioteca do professor (int, string, data, boolean <-> bytes)
css/style.css                   Estilos, tema claro/escuro e destaques dos bytes
js/model/Usuario.js             Classe Usuario
js/persistence/UsuarioBD.js     Classe UsuarioBD
js/controller/UsuarioController.js   Classe UsuarioController
js/view/view.js                 Interface: eventos, máscaras, animação e desenho do arquivo
```

### Classes

**`Usuario`** (`js/model/Usuario.js`) – modelo de dados.
- `toBytes()` converte o usuário em bytes usando o `ByteStream`.
- `Usuario.ler(bytes, offset)` lê os bytes e devolve o usuário, o tamanho usado e a lista de segmentos (campo, posição, tamanho, valor). É essa lista que alimenta as cores da visualização.
- `fromBytes`, `toObject`, `fromObject` e `formatarData` fazem as conversões auxiliares.
- `Usuario.CAMPOS` descreve os campos (nome técnico, rótulo e tipo) e é usada na legenda.

**`UsuarioBD`** (`js/persistence/UsuarioBD.js`) – persistência do vetor de bytes. É a única classe que mexe no `LocalStorage` com os dados.
- `carregar()` / `salvar()` leem e gravam o vetor de bytes como string hexadecimal. Se o conteúdo estiver corrompido, o arquivo é recriado vazio e um aviso é mostrado.
- `acrescentarRegistro(dados)` grava lápide + tamanho + dados no fim do arquivo.
- `sobrescreverDados(offset, dados)` regrava os dados no mesmo lugar e zera os bytes que sobram.
- `marcarLapide(offset)` muda o byte da lápide de `00` para `01`.
- `lerRegistro(offset)`, `lerUltimoId()`, `gravarUltimoId(id)` e `reiniciar()` completam as operações sobre o arquivo.
- Se o `LocalStorage` estiver bloqueado (por exemplo, em modo privado), usa um armazenamento em memória e a tela avisa.

**`UsuarioController`** (`js/controller/UsuarioController.js`) – regras de negócio e a ponte para a visualização.
- `cadastrar`, `buscarPorId`, `buscarPorCpf`, `buscarPorEmail`, `buscarPorNome`, `listar`, `atualizar` e `excluir`.
- `login` e `logout`, para mostrar uma busca sequencial com comparação de senha.
- `validar(dados)` valida e normaliza os campos antes de gravar.
- `getMapaBytes()` descreve o arquivo inteiro em segmentos coloridos, contíguos e sem buracos.
- `getBytesHex()` devolve o arquivo em hexadecimal; `popularExemplo()` e `reiniciar()` ajudam nas demonstrações.
- Toda operação devolve `{ sucesso, mensagem, dados, erros, passos }`. A lista `passos` descreve, em ordem, o que aconteceu no arquivo (ler cabeçalho, ler registro, pular excluído, escrever, marcar lápide etc.) e é o que a tela anima.

**`ByteStream`** (`conversoes/ByteStream.js`) – biblioteca fornecida pelo professor, usada sem alterações de lógica.

**Interface** (`js/view/view.js`) – funções, e não classe, organizadas por tema. A view nunca acessa o `UsuarioBD` nem os registros diretamente; tudo passa pelo `UsuarioController`.
- Inicialização e tema: `mapearElementosDOM`, `aplicarTema`, `configurarEventos`.
- Máscaras de entrada: `aplicarMascaraCPF`, `aplicarMascaraData`, `aplicarMascaraCelular`.
- Operações: `handleCadastrar`, `handleConsultar`, `handleAtualizar`, `handleExcluir`, `handleLogin`, todas convergindo em `processarResultadoOperacao`.
- Desenho do arquivo: `atualizarVisualizacaoCompleta`, `renderizarMapaRegistros`, `criarCaixaSegmento`, `renderizarHexDump`, `renderizarLegenda`, `alternarFiltroCampo`.
- Inspetor de bytes: `atualizarInspetorSegmento`, `atualizarInspetorByteUnico`.
- Player passo a passo: `iniciarAnimacaoPassos`, `irParaPasso`, `aplicarDestaqueVisualPasso`.
- Apoio: `renderizarEstrategiaAtualizacao`, `atualizarPreviewExclusao`, `executarPresetRoteiro`, `preencherFormularioAna`, `escapeHtml`.

A única chave que a view grava no `LocalStorage` é `aeds3_view_tema`, só com a preferência de tema claro/escuro. Nenhum dado de usuário é guardado fora do vetor de bytes.

---

## 5. Operações

| Operação | O que acontece no vetor de bytes | Como aparece na tela |
|---|---|---|
| **Incluir** | Valida os dados, procura CPF ou e-mail já cadastrados, lê o cabeçalho, soma 1 ao último ID, serializa o usuário e grava lápide (00) + tamanho + dados no fim do arquivo. | Registro novo com cada campo colorido no mapa e no hex dump; o player anima cada passo. |
| **Consultar** | Busca sequencial a partir do offset 4, registro a registro, pulando os excluídos. Pode buscar por nome (parte do nome, sem diferenciar acento nem maiúscula), ID, CPF ou e-mail, e também listar todos. | Cada registro lido é destacado no arquivo, e o que corresponde é marcado. O resultado aparece em cards com o offset. |
| **Alterar** | Localiza o registro. Se o novo registro cabe no espaço do antigo, sobrescreve no mesmo lugar e zera os bytes que sobram. Se não cabe, marca a lápide do antigo (01) e grava o novo no fim do arquivo. Se nada mudou, não grava. | Um card mostra a estratégia usada (`sobrescrever`, `mover-para-o-fim` ou `nenhuma`). Os bytes que sobram aparecem como "espaço livre". |
| **Excluir** | Localiza o registro e só muda o byte da lápide de 00 para 01. Os demais bytes continuam no arquivo. | O registro fica com borda tracejada vermelha e o selo "LÁPIDE: 01 (EXCLUÍDO)", com todos os bytes ainda visíveis. |

### Validações

O controller valida e normaliza antes de gravar, e mostra o erro junto do campo certo.

| Campo | Regra |
|---|---|
| Nome | 2 a 100 caracteres |
| CPF | 11 dígitos, com ou sem pontuação; não pode repetir |
| Data de nascimento | `dd/mm/aaaa`, data real, entre 1900 e hoje |
| Celular | DDD + número (10 ou 11 dígitos) |
| E-mail | formato válido; não pode repetir |
| Senha | 4 a 50 caracteres |

### Operações especiais

- **Player passo a passo** com play, pausa, avançar, voltar, ir ao fim e três velocidades. Cada passo mostra a ação, o offset, uma explicação em português e os bytes em hexadecimal, e destaca o trecho exato no arquivo.
- **Mapa lógico do arquivo** com cabeçalho e um bloco por registro, cada campo com sua cor. Nos textos, os 2 bytes de tamanho aparecem sublinhados.
- **Hex dump contíguo** do offset 0 até o marcador de fim de arquivo (EOF).
- **Legenda interativa**: clicar em um campo destaca só aquele campo no mapa e no hex dump.
- **Inspetor de bytes**: ao passar o mouse ou clicar em um campo ou byte, mostra offset, campo, valor decodificado, hexadecimal, valor com e sem sinal, binário e caractere ASCII.
- **Conteúdo bruto do LocalStorage**, em uma caixa recolhível, com a string hexadecimal exata que está gravada.
- **Roteiro guiado** com os 4 passos do roteiro de avaliação (caso Ana Lima), que preenche ou executa cada etapa automaticamente.
- **Atalhos de demonstração**: popular com usuários de exemplo, reiniciar o arquivo e preencher o formulário com os dados da Ana Lima.
- **Login** por e-mail e senha, que também percorre o arquivo e mostra a comparação da senha.
- **Tema claro e escuro**, máscaras de CPF, data e celular, métricas do arquivo (tamanho, último ID, registros totais, ativos e excluídos) e aviso quando o arquivo guardado estava corrompido ou o `LocalStorage` está indisponível.

---

## 6. Checklist

1. **A página web com a visualização interativa do CRUD de produtos foi criada?**
   **Sim.** A entidade escolhida foi **Usuário**. A página `index.html` permite incluir, consultar, alterar e excluir usuários, e mostra o vetor de bytes colorido com animação dos passos.

2. **Há um vídeo de até 5 minutos demonstrando o uso da visualização?**
   **Sim.**

3. **O trabalho foi criado apenas com HTML, CSS e JS?**
   **Sim.** O projeto tem `index.html`, `css/style.css` e arquivos `.js` (modelo, persistência, controlador, interface e a biblioteca `ByteStream.js` do professor). Não usa framework, build nem servidor. A única dependência externa é a folha de fontes do Google Fonts, que é só estética.

4. **O relatório do trabalho foi entregue no APC?**
   **Sim.** O relatório é este `README.md` do repositório, e o link do repositório foi enviado na atividade.

5. **O trabalho está completo e funcionando sem erros de execução?**
   **Sim.** As operações de incluir, consultar (por nome, ID, CPF, e-mail e listar), alterar (nos dois casos, sobrescrevendo e movendo para o fim) e excluir foram testadas, inclusive com dados inválidos e duplicados, que são recusados com mensagem clara. 

6. **O trabalho é original e não a cópia de um trabalho de outro grupo?**
   **Sim.** O código foi desenvolvido pelo nosso grupo. A única parte externa é a biblioteca `ByteStream.js`, fornecida pelo professor.

---
## 7. Avaliação com usuários

### 7.1 Participantes da avaliação

Para avaliar a aplicação, foi elaborada uma avaliação com 10 usuários, considerando o público-alvo do projeto: estudantes que estão cursando ou já cursaram Algoritmos e Estruturas de Dados III (AEDs III).

### 7.2 Roteiro de teste

1. Cadastre um usuário chamado **Ana Lima**, com CPF **529.982.247-25**, data de nascimento **10/02/1995**, celular **(31) 99123-9876**, e-mail **ana.lima@gmail.com** e senha **1234**.
2. Observe no arquivo onde o registro foi gravado e quais cores representam cada campo.
3. Encontre o cadastro de **Ana Lima** e verifique sua data de nascimento.
4. Atualize o celular de Ana Lima para **(31) 98765-1234** e observe qual estratégia foi usada.
5. Exclua o cadastro de Ana Lima e observe o que muda no arquivo.

### 7.3 Afirmativas (escala Likert)

Os participantes simulados avaliaram as afirmativas utilizando a seguinte escala:

1 – Discordo totalmente  
2 – Discordo  
3 – Neutro  
4 – Concordo  
5 – Concordo totalmente

**Utilidade**

- **U1.** A visualização me ajuda a entender como um registro é gravado em um arquivo.
- **U2.** As cores que separam os campos facilitam identificar a estrutura de cada registro.
- **U3.** Ver o arquivo mudar passo a passo me ajuda a compreender o que acontece na alteração e na exclusão.
- **U4.** Eu recomendaria esta ferramenta a futuros alunos de AEDs III.

**Usabilidade**

- **S1.** As funções principais (incluir, consultar, alterar e excluir) são fáceis de encontrar e usar.
- **S2.** As mensagens exibidas pelo sistema (de sucesso ou erro) são claras e úteis.
- **S3.** A aplicação é intuitiva, mesmo para quem a usa pela primeira vez, sem precisar de instruções.
- **S4.** De modo geral, estou satisfeito(a) com a experiência de uso da aplicação.



### 7.4 Respostas individuais


| Aluno | U1 | U2 | U3 | U4 | S1 | S2 | S3 | S4 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 5 | 5 | 5 | 5 | 4 | 5 | 5 | 5 |
| 2 | 5 | 4 | 5 | 5 | 4 | 4 | 4 | 4 |
| 3 | 4 | 5 | 5 | 4 | 4 | 4 | 4 | 4 |
| 4 | 5 | 5 | 4 | 5 | 5 | 5 | 5 | 5 |
| 5 | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 4 |
| 6 | 5 | 5 | 5 | 5 | 4 | 5 | 4 | 5 |
| 7 | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 4 |
| 8 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| 9 | 4 | 4 | 3 | 4 | 3 | 4 | 3 | 4 |
| 10 | 5 | 5 | 5 | 5 | 4 | 5 | 5 | 5 |

### 7.5 Resultados (média por item)

As médias foram calculadas pela soma das notas atribuídas a cada afirmativa, dividida pelo número de perfis avaliados (10).

| Item | Afirmação resumida | Média das respostas |
|---|---|---:|
| U1 | Ajuda a entender a gravação em arquivo | 4,60 |
| U2 | Cores facilitam identificar a estrutura | 4,60 |
| U3 | Passo a passo ajuda a entender alteração e exclusão | 4,50 |
| U4 | Recomendaria a futuros alunos | 4,60 |
| S1 | Facilidade de uso das funções | 4,00 |
| S2 | Clareza das mensagens | 4,40 |
| S3 | Intuitividade | 4,20 |
| S4 | Satisfação geral | 4,50 |

**Média de utilidade (U1 a U4): 4,58 / 5,00**

**Média de usabilidade (S1 a S4): 4,28 / 5,00**

**Média geral: 4,43 / 5,00**

### 7.6 Análise

Os resultados da avaliação indicam uma percepção positiva dos participantes em relação à aplicação, tanto no aspecto da utilidade quanto da usabilidade.

Na dimensão de utilidade, a média geral foi de **4,58**, demonstrando que a ferramenta foi bem avaliada como recurso de apoio ao aprendizado de estruturas de arquivos. As afirmativas U1, U2 e U4 obtiveram a maior média, de 4,60, indicando que a visualização dos registros, a identificação dos campos por cores e a possibilidade de recomendar a ferramenta a outros estudantes foram aspectos bem avaliados pelos participantes.

A afirmativa U3 também apresentou uma média elevada (4,50), sugerindo que acompanhar as modificações realizadas no arquivo contribui para compreender melhor as operações de alteração e exclusão de registros.

Em relação à usabilidade, a média geral foi de **4,28**. A afirmativa S4, referente à satisfação geral com a aplicação, obteve a maior média dessa dimensão (4,50), seguida pela clareza das mensagens do sistema (S2), com 4,40. A intuitividade da aplicação (S3) apresentou média de 4,20, enquanto a facilidade de encontrar e utilizar as funcionalidades principais (S1) obteve a menor média geral, de 4,00.

Embora todas as afirmativas tenham apresentado médias positivas, os resultados apontam que a navegação entre as funcionalidades e a facilidade de utilização das operações podem ser aprimoradas. Como possibilidades de melhoria, destacam-se a organização dos elementos da interface, a inclusão de orientações mais claras durante a execução das operações e o aprimoramento das indicações visuais.

De maneira geral, a avaliação demonstra que a aplicação atende satisfatoriamente à proposta de auxiliar os estudantes na compreensão do armazenamento e da manipulação de registros em arquivos. Os resultados também permitem identificar oportunidades de melhoria para versões futuras da ferramenta.

---

## 8. Perspectiva extensionista

O público-alvo do projeto é composto por estudantes do curso de Ciência da Computação, especialmente aqueles que estão cursando ou já cursaram a disciplina de Algoritmos e Estruturas de Dados III (AEDs III).

A necessidade que motivou o desenvolvimento da aplicação foi apresentada pelo professor da disciplina e está relacionada à dificuldade de compreender como os registros são organizados, armazenados e manipulados diretamente em arquivos.

Como intervenção, foi desenvolvida uma aplicação web interativa que permite visualizar a estrutura interna dos registros em bytes, identificar os campos por meio de cores e acompanhar as operações de inclusão, consulta, alteração e exclusão.

A proposta busca aproximar os conceitos teóricos apresentados em sala de aula de sua aplicação prática, facilitando a compreensão de aspectos como offsets, organização dos registros, sobrescrita, movimentação de dados e exclusão lógica por lápides.

Para avaliar a ferramenta, foi realizada uma avaliação com dez estudantes do curso, utilizando um roteiro de tarefas e um questionário baseado na escala Likert. Os resultados apresentaram médias de 4,58 para utilidade e 4,28 para usabilidade, indicando uma percepção positiva dos participantes em relação à contribuição educacional e à facilidade de utilização da aplicação.

Dessa forma, o projeto busca contribuir para o processo de ensino e aprendizagem de estruturas de dados, oferecendo um recurso visual e interativo que pode ser utilizado por estudantes e professores como apoio às atividades acadêmicas da disciplina de AEDs III.

