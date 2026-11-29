class UsuarioController {

  constructor(bd, opcoes = {}) {
    this.bd = bd || new UsuarioBD();
    this.opcoes = Object.assign({ validarDigitosCpf: false }, opcoes);
    this.usuarioLogado = null;
  }

  cadastrar(dados) {
    const passos = [];
    try {
      const v = this.validar(dados);
      if (!v.valido) return this._falhaValidacao(v, passos);
      this._passo(passos, "VALIDAR", "validacao", null, 0, "Dados validados e normalizados antes de gravar.");

      const dup = this._varrer(
        (u) => u.cpf === v.dados.cpf || u.email === v.dados.email,
        passos,
        "Procurando CPF ou e-mail já cadastrados",
      );
      if (dup.length > 0) {
        const erros = [];
        if (dup[0].usuario.cpf === v.dados.cpf) erros.push({ campo: "cpf", mensagem: "Já existe um usuário com este CPF." });
        if (dup[0].usuario.email === v.dados.email) erros.push({ campo: "email", mensagem: "Já existe um usuário com este e-mail." });
        return this._resultado(false, erros.map((e) => e.mensagem).join(" "), null, passos, erros);
      }

      const ultimoId = this._lerUltimoId(passos);
      const novoId = ultimoId + 1;
      this.bd.gravarUltimoId(novoId);
      this._passo(passos, "ESCREVER_CABECALHO", "escrita", 0, UsuarioBD.TAM_CABECALHO,
        `Atualiza o cabeçalho: último ID passa de ${ultimoId} para ${novoId}.`);

      const usuario = new Usuario({ id: novoId, ...v.dados });
      const bytes = usuario.toBytes();
      this._passo(passos, "SERIALIZAR", "processamento", null, 0,
        `Converte o usuário em ${bytes.length} bytes (id, nome, cpf, dataNasc, numCel, email, senha).`);

      const offset = this.bd.acrescentarRegistro(bytes);
      this._passo(passos, "ACRESCENTAR_REGISTRO", "escrita", offset, UsuarioBD.TAM_ENVELOPE + bytes.length,
        `Grava no fim do arquivo (offset ${offset}): lápide (1 byte) + tamanho (4 bytes) + ${bytes.length} bytes de dados.`);

      return this._resultado(true, `Usuário "${usuario.nome}" cadastrado com ID ${novoId}.`,
        { usuario: usuario.toObject(), offset }, passos);
    } catch (e) {
      return this._erroInterno(e, passos);
    }
  }

  buscarPorId(id) {
    const n = Number(id);
    if (!Number.isInteger(n)) return this._erroCampo("id", "Informe um ID numérico.");
    return this._buscarUnico((u) => u.id === n, `id = ${n}`);
  }

  buscarPorCpf(cpf) {
    const digitos = String(cpf ?? "").replace(/\D/g, "");
    if (!digitos) return this._erroCampo("cpf", "Informe o CPF.");
    return this._buscarUnico((u) => u.cpf === digitos, `CPF = ${digitos}`);
  }

  buscarPorEmail(email) {
    const e = String(email ?? "").trim().toLowerCase();
    if (!e) return this._erroCampo("email", "Informe o e-mail.");
    return this._buscarUnico((u) => u.email === e, `e-mail = ${e}`);
  }

  buscarPorNome(texto) {
    const passos = [];
    try {
      const alvo = UsuarioController._semAcento(texto);
      if (!alvo) return this._erroCampo("nome", "Informe parte do nome.");
      const achados = this._varrer((u) => UsuarioController._semAcento(u.nome).includes(alvo),
        passos, `nome contém "${String(texto).trim()}"`, false);
      const dados = achados.map((a) => ({ usuario: a.usuario.toObject(), offset: a.offset }));
      return this._resultado(true,
        dados.length ? `${dados.length} usuário(s) encontrado(s).` : "Nenhum usuário encontrado.", dados, passos);
    } catch (e) {
      return this._erroInterno(e, passos);
    }
  }

  listar() {
    const passos = [];
    try {
      const achados = this._varrer(() => true, passos, "Listando todos os usuários", false);
      const dados = achados.map((a) => ({ usuario: a.usuario.toObject(), offset: a.offset }));
      return this._resultado(true, `${dados.length} usuário(s) no arquivo.`, dados, passos);
    } catch (e) {
      return this._erroInterno(e, passos);
    }
  }

  atualizar(id, novosCampos) {
    const passos = [];
    try {
      const n = Number(id);
      if (!Number.isInteger(n)) return this._erroCampo("id", "Informe um ID numérico.");

      const fornecidos = {};
      for (const c of UsuarioController.CAMPOS_EDITAVEIS) {
        if (novosCampos && novosCampos[c] !== undefined && novosCampos[c] !== null) fornecidos[c] = novosCampos[c];
      }
      if (Object.keys(fornecidos).length === 0) {
        return this._erroCampo(null, "Informe pelo menos um campo para atualizar.");
      }
      const v = this.validar(fornecidos, true);
      if (!v.valido) return this._falhaValidacao(v, passos);
      this._passo(passos, "VALIDAR", "validacao", null, 0, "Novos valores validados e normalizados.");

      const achados = this._varrer((u) => u.id === n, passos, `id = ${n}`);
      if (achados.length === 0) {
        return this._resultado(false, `Usuário com ID ${n} não encontrado.`, null, passos,
          [{ campo: "id", mensagem: `Usuário com ID ${n} não encontrado.` }]);
      }
      const { offset, registro, usuario: antigo } = achados[0];

      const mudaram = Object.keys(v.dados).filter((c) => v.dados[c] !== antigo[c]);
      if (mudaram.length === 0) {
        return this._resultado(true, "Nenhuma alteração: os valores informados são iguais aos atuais.",
          { usuario: antigo.toObject(), offset, offsetAnterior: offset, estrategia: "nenhuma" }, passos);
      }

      if (mudaram.includes("cpf") || mudaram.includes("email")) {
        const dup = this._varrer(
          (u) => u.id !== n && ((mudaram.includes("cpf") && u.cpf === v.dados.cpf) ||
                               (mudaram.includes("email") && u.email === v.dados.email)),
          passos, "Procurando CPF ou e-mail já usados por outro usuário");
        if (dup.length > 0) {
          const erros = [];
          if (mudaram.includes("cpf") && dup[0].usuario.cpf === v.dados.cpf) erros.push({ campo: "cpf", mensagem: "Já existe outro usuário com este CPF." });
          if (mudaram.includes("email") && dup[0].usuario.email === v.dados.email) erros.push({ campo: "email", mensagem: "Já existe outro usuário com este e-mail." });
          return this._resultado(false, erros.map((e) => e.mensagem).join(" "), null, passos, erros);
        }
      }

      const novo = new Usuario({ ...antigo.toObject(), ...v.dados });
      const bytes = novo.toBytes();
      this._passo(passos, "SERIALIZAR", "processamento", null, 0,
        `Converte o usuário atualizado em ${bytes.length} bytes; o espaço do registro atual é de ${registro.tamanho} bytes.`);

      let estrategia, offsetNovo;
      if (bytes.length <= registro.tamanho) {
        this.bd.sobrescreverDados(offset, bytes);
        estrategia = "sobrescrever";
        offsetNovo = offset;
        this._passo(passos, "SOBRESCREVER", "escrita", offset + UsuarioBD.TAM_ENVELOPE, registro.tamanho,
          `Coube no espaço existente: sobrescreve os dados no mesmo lugar` +
          (bytes.length < registro.tamanho ? ` e zera os ${registro.tamanho - bytes.length} bytes que sobraram.` : "."));
      } else {
        this.bd.marcarLapide(offset, true);
        this._passo(passos, "MARCAR_LAPIDE", "escrita", offset, 1,
          `Não coube (${bytes.length} > ${registro.tamanho} bytes): marca a lápide do registro antigo como excluído.`);
        offsetNovo = this.bd.acrescentarRegistro(bytes);
        estrategia = "mover-para-o-fim";
        this._passo(passos, "ACRESCENTAR_REGISTRO", "escrita", offsetNovo, UsuarioBD.TAM_ENVELOPE + bytes.length,
          `Grava o registro atualizado no fim do arquivo (offset ${offsetNovo}).`);
      }

      if (this.usuarioLogado && this.usuarioLogado.id === n) this.usuarioLogado = novo.toObject(false);

      return this._resultado(true, `Usuário ${n} atualizado.`,
        { usuario: novo.toObject(), offset: offsetNovo, offsetAnterior: offset, estrategia }, passos);
    } catch (e) {
      return this._erroInterno(e, passos);
    }
  }

  excluir(id) {
    const passos = [];
    try {
      const n = Number(id);
      if (!Number.isInteger(n)) return this._erroCampo("id", "Informe um ID numérico.");
      const achados = this._varrer((u) => u.id === n, passos, `id = ${n}`);
      if (achados.length === 0) {
        return this._resultado(false, `Usuário com ID ${n} não encontrado.`, null, passos,
          [{ campo: "id", mensagem: `Usuário com ID ${n} não encontrado.` }]);
      }
      const { offset, usuario } = achados[0];
      this.bd.marcarLapide(offset, true);
      this._passo(passos, "MARCAR_LAPIDE", "escrita", offset, 1,
        `Marca a lápide do registro em ${offset} como excluído. Os demais bytes continuam no arquivo.`);
      if (this.usuarioLogado && this.usuarioLogado.id === n) this.usuarioLogado = null;
      return this._resultado(true, `Usuário "${usuario.nome}" excluído.`, { usuario: usuario.toObject(), offset }, passos);
    } catch (e) {
      return this._erroInterno(e, passos);
    }
  }

  login(email, senha) {
    const passos = [];
    const msg = "E-mail ou senha incorretos.";
    try {
      const e = String(email ?? "").trim().toLowerCase();
      if (!e || !senha) return this._erroCampo(null, "Informe e-mail e senha.");
      const achados = this._varrer((u) => u.email === e, passos, `e-mail = ${e}`);
      if (achados.length === 0) return this._resultado(false, msg, null, passos, [{ campo: null, mensagem: msg }]);

      const { offset, registro, usuario } = achados[0];
      const confere = usuario.senha === String(senha);
      this._passo(passos, "COMPARAR_SENHA", "comparacao", offset, UsuarioBD.TAM_ENVELOPE + registro.tamanho,
        confere ? "A senha informada confere com a gravada no registro." : "A senha informada não confere com a gravada no registro.");
      if (!confere) return this._resultado(false, msg, null, passos, [{ campo: null, mensagem: msg }]);

      this.usuarioLogado = usuario.toObject(false);
      return this._resultado(true, `Bem-vindo(a), ${usuario.nome}!`, { usuario: usuario.toObject(false), offset }, passos);
    } catch (err) {
      return this._erroInterno(err, passos);
    }
  }

  logout() {
    this.usuarioLogado = null;
  }

  getUsuarioLogado() {
    return this.usuarioLogado;
  }

  getMapaBytes() {
    const segmentos = [];
    const registros = [];
    const cores = UsuarioController.CORES;
    const total = this.bd.tamanho;

    segmentos.push({
      inicio: 0, tamanho: UsuarioBD.TAM_CABECALHO, tipo: "cabecalho", campo: "ultimoId",
      rotulo: "Último ID", valor: this.bd.lerUltimoId(), prefixo: 0,
      registro: null, registroInicio: null, excluido: false, cor: cores.cabecalho,
    });

    let offset = UsuarioBD.TAM_CABECALHO;
    let indice = 0;
    while (offset < total) {
      const reg = this.bd.lerRegistro(offset);
      const base = { registro: indice, registroInicio: offset, excluido: reg.excluido, prefixo: 0 };
      segmentos.push({
        ...base, inicio: offset, tamanho: 1, tipo: "lapide", campo: "lapide",
        rotulo: "Lápide", valor: reg.excluido ? "excluído" : "válido", cor: cores.lapide,
      });
      segmentos.push({
        ...base, inicio: offset + 1, tamanho: 4, tipo: "tamanho", campo: "tamanho",
        rotulo: "Tamanho", valor: reg.tamanho, cor: cores.tamanho,
      });

      const lido = Usuario.ler(reg.dados);
      const inicioDados = offset + UsuarioBD.TAM_ENVELOPE;
      for (const s of lido.segmentos) {
        segmentos.push({
          ...base, inicio: inicioDados + s.inicio, tamanho: s.tamanho, tipo: "campo", campo: s.campo,
          rotulo: s.rotulo, valor: s.valor, prefixo: s.prefixo, cor: cores[s.campo],
        });
      }
      if (lido.tamanhoUsado < reg.tamanho) {
        segmentos.push({
          ...base, inicio: inicioDados + lido.tamanhoUsado, tamanho: reg.tamanho - lido.tamanhoUsado,
          tipo: "sobra", campo: "sobra", rotulo: "Espaço livre", valor: null, cor: cores.sobra,
        });
      }

      registros.push({ indice, id: lido.usuario.id, inicio: offset, tamanho: reg.proximo - offset, excluido: reg.excluido });
      offset = reg.proximo;
      indice++;
    }

    return { tamanhoTotal: total, persistente: this.bd.persistente, segmentos, registros };
  }

  getBytes() {
    return this.bd.getBytes();
  }

  getBytesHex() {
    return UsuarioBD.bytesParaHexLista(this.bd.getBytes());
  }

  reiniciar() {
    this.bd.reiniciar();
    this.usuarioLogado = null;
    return this._resultado(true, "Arquivo reiniciado: só o cabeçalho foi mantido.", null, []);
  }

  popularExemplo() {
    const exemplos = [
      { nome: "Ana Lima", cpf: "529.982.247-25", dataNasc: "10/02/1995", numCel: "(31) 99123-9876", email: "ana.lima@gmail.com", senha: "ana123" },
      { nome: "Bruno Souza", cpf: "111.444.777-35", dataNasc: "23/07/1990", numCel: "(31) 98888-7777", email: "bruno.souza@gmail.com", senha: "bruno123" },
      { nome: "Carla Mendes", cpf: "123.456.789-09", dataNasc: "05/11/2001", numCel: "(31) 97777-6666", email: "carla.mendes@gmail.com", senha: "carla123" },
    ];
    const passos = [];
    let criados = 0;
    for (const e of exemplos) {
      const r = this.cadastrar(e);
      if (r.sucesso) criados++;
      passos.push(...r.passos);
    }
    passos.forEach((p, i) => (p.ordem = i + 1));
    return this._resultado(criados > 0, `${criados} usuário(s) de exemplo cadastrado(s).`, null, passos);
  }

  validar(dados, parcial = false) {
    const erros = [];
    const limpos = {};
    const rotulos = {};
    for (const c of Usuario.CAMPOS) rotulos[c.campo] = c.rotulo;

    for (const campo of UsuarioController.CAMPOS_EDITAVEIS) {
      const bruto = dados ? dados[campo] : undefined;
      if (bruto === undefined || bruto === null) {
        if (!parcial) erros.push({ campo, mensagem: `${rotulos[campo]} é obrigatório.` });
        continue;
      }
      if (String(bruto).trim() === "") {
        erros.push({ campo, mensagem: `${rotulos[campo]} é obrigatório.` });
        continue;
      }

      switch (campo) {
        case "nome": {
          const nome = String(bruto).replace(/\s+/g, " ").trim();
          if (nome.length < 2 || nome.length > 100) erros.push({ campo, mensagem: "O nome deve ter entre 2 e 100 caracteres." });
          else limpos.nome = nome;
          break;
        }
        case "cpf": {
          const cpf = String(bruto).replace(/\D/g, "");
          if (cpf.length !== 11) erros.push({ campo, mensagem: "O CPF deve ter 11 dígitos." });
          else if (this.opcoes.validarDigitosCpf && !UsuarioController._cpfValido(cpf)) erros.push({ campo, mensagem: "CPF inválido." });
          else limpos.cpf = cpf;
          break;
        }
        case "dataNasc": {
          const data = UsuarioController._normalizarData(bruto);
          if (!data || !UsuarioController._dataReal(data)) erros.push({ campo, mensagem: "Data inválida. Use o formato dd/mm/aaaa." });
          else if (!UsuarioController._dataPassada(data)) erros.push({ campo, mensagem: "A data de nascimento deve estar entre 1900 e hoje." });
          else limpos.dataNasc = data;
          break;
        }
        case "numCel": {
          const cel = String(bruto).replace(/\D/g, "");
          if (cel.length < 10 || cel.length > 11) erros.push({ campo, mensagem: "O celular deve ter DDD + número (10 ou 11 dígitos)." });
          else limpos.numCel = cel;
          break;
        }
        case "email": {
          const email = String(bruto).trim().toLowerCase();
          if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.push({ campo, mensagem: "E-mail inválido." });
          else limpos.email = email;
          break;
        }
        case "senha": {
          const senha = String(bruto);
          if (senha.length < 4 || senha.length > 50) erros.push({ campo, mensagem: "A senha deve ter entre 4 e 50 caracteres." });
          else limpos.senha = senha;
          break;
        }
      }
    }
    return { valido: erros.length === 0, erros, dados: limpos };
  }

  _resultado(sucesso, mensagem, dados = null, passos = [], erros = []) {
    return { sucesso, mensagem, dados, erros, passos };
  }

  _erroCampo(campo, mensagem) {
    return this._resultado(false, mensagem, null, [], [{ campo, mensagem }]);
  }

  _falhaValidacao(v, passos) {
    this._passo(passos, "VALIDAR_FALHOU", "erro", null, 0,
      "Dados inválidos; nada foi lido nem gravado no arquivo: " + v.erros.map((e) => e.mensagem).join(" "));
    return this._resultado(false, "Há campos inválidos.", null, passos, v.erros);
  }

  _erroInterno(e, passos) {
    const mensagem = `Erro ao acessar o arquivo: ${e.message}`;
    this._passo(passos, "ERRO", "erro", null, 0, mensagem);
    return this._resultado(false, mensagem, null, passos, [{ campo: null, mensagem }]);
  }

  _passo(passos, acao, tipo, offset, tamanho, descricao) {
    const passo = { ordem: passos.length + 1, acao, tipo, offset, tamanho, descricao, hex: "" };
    if (offset !== null && tamanho > 0 && tamanho <= 256 && offset + tamanho <= this.bd.tamanho) {
      passo.hex = this.bd.getTrechoHex(offset, tamanho);
    }
    passos.push(passo);
  }

  _lerUltimoId(passos) {
    const id = this.bd.lerUltimoId();
    this._passo(passos, "LER_CABECALHO", "leitura", 0, UsuarioBD.TAM_CABECALHO,
      `Lê o cabeçalho: último ID usado = ${id}.`);
    return id;
  }

  _varrer(predicado, passos, rotulo, parar = true) {
    const achados = [];
    let offset = UsuarioBD.TAM_CABECALHO;
    let chegouAoFim = true;
    for (;;) {
      const reg = this.bd.lerRegistro(offset);
      if (!reg) break;
      const tamanhoTotal = UsuarioBD.TAM_ENVELOPE + reg.tamanho;
      if (reg.excluido) {
        this._passo(passos, "PULAR_EXCLUIDO", "leitura", offset, tamanhoTotal,
          `Registro em ${offset}: lápide marcada (excluído); pula ${tamanhoTotal} bytes.`);
      } else {
        const usuario = Usuario.fromBytes(reg.dados);
        const combina = predicado(usuario);
        this._passo(passos, "LER_REGISTRO", combina ? "comparacao" : "leitura", offset, tamanhoTotal,
          `Registro em ${offset} (${reg.tamanho} bytes de dados): id=${usuario.id}, "${usuario.nome}" → ` +
          (combina ? "corresponde." : "não corresponde."));
        if (combina) {
          achados.push({ offset, registro: reg, usuario });
          if (parar) {
            chegouAoFim = false;
            break;
          }
        }
      }
      offset = reg.proximo;
    }
    if (chegouAoFim) {
      this._passo(passos, "FIM_ARQUIVO", "leitura", this.bd.tamanho, 0,
        `Fim do arquivo (offset ${this.bd.tamanho}). ${rotulo}: ` +
        (achados.length ? `${achados.length} encontrado(s).` : "nenhum registro válido encontrado."));
    }
    return achados;
  }

  _buscarUnico(predicado, rotulo) {
    const passos = [];
    try {
      const achados = this._varrer(predicado, passos, rotulo);
      if (achados.length === 0) {
        return this._resultado(false, "Usuário não encontrado.", null, passos, [{ campo: null, mensagem: "Usuário não encontrado." }]);
      }
      const { offset, usuario } = achados[0];
      return this._resultado(true, `Usuário "${usuario.nome}" encontrado.`, { usuario: usuario.toObject(), offset }, passos);
    } catch (e) {
      return this._erroInterno(e, passos);
    }
  }

  static _semAcento(texto) {
    return String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  }

  static _normalizarData(valor) {
    const dois = (n) => String(n).padStart(2, "0");
    if (valor instanceof Date) {
      if (isNaN(valor.getTime())) return null;
      return `${dois(valor.getDate())}/${dois(valor.getMonth() + 1)}/${valor.getFullYear()}`;
    }
    const s = String(valor).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return `${dois(m[1])}/${dois(m[2])}/${m[3]}`;
    return null;
  }

  static _dataReal(str) {
    const [d, m, a] = str.split("/").map(Number);
    const dt = new Date(Date.UTC(a, m - 1, d));
    return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  static _dataPassada(str) {
    const [d, m, a] = str.split("/").map(Number);
    return a >= 1900 && Date.UTC(a, m - 1, d) <= Date.now();
  }

  static _cpfValido(cpf) {
    if (/^(\d)\1{10}$/.test(cpf)) return false;
    const calc = (qtd) => {
      let soma = 0;
      for (let i = 0; i < qtd; i++) soma += Number(cpf[i]) * (qtd + 1 - i);
      const resto = (soma * 10) % 11;
      return resto === 10 ? 0 : resto;
    };
    return calc(9) === Number(cpf[9]) && calc(10) === Number(cpf[10]);
  }
}

UsuarioController.CAMPOS_EDITAVEIS = ["nome", "cpf", "dataNasc", "numCel", "email", "senha"];

UsuarioController.CORES = {
  cabecalho: "#b0bec5",
  lapide: "#ef9a9a",
  tamanho: "#ffe082",
  id: "#90caf9",
  nome: "#a5d6a7",
  cpf: "#ce93d8",
  dataNasc: "#ffcc80",
  numCel: "#80deea",
  email: "#f48fb1",
  senha: "#bcaaa4",
  sobra: "#e0e0e0",
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = UsuarioController;
}
