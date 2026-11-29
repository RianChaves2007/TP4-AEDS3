class UsuarioBD {

  constructor(chave = "aeds3_usuarios.db", storage = null) {
    this.chave = chave;
    this.storage = storage || UsuarioBD._storagePadrao();
    this.persistente = this.storage === UsuarioBD._localStorageOuNulo();
    this.bytes = new Int8Array(0);
    this.avisoCarga = null;
    this.carregar();
  }

  carregar() {
    this.avisoCarga = null;
    const hex = this.storage.getItem(this.chave);
    if (hex === null || hex === undefined) {
      this.reiniciar();
      return;
    }
    try {
      const bytes = UsuarioBD.hexParaBytes(hex);
      if (bytes.length < UsuarioBD.TAM_CABECALHO) {
        throw new Error("arquivo menor que o cabeçalho");
      }
      this.bytes = bytes;
    } catch (e) {
      this.avisoCarga = `Arquivo corrompido no LocalStorage (${e.message}); foi recriado vazio.`;
      this.reiniciar();
    }
  }

  salvar() {
    this.storage.setItem(this.chave, UsuarioBD.bytesParaHex(this.bytes));
  }

  reiniciar() {
    this.bytes = new Int8Array(UsuarioBD.TAM_CABECALHO);
    this.bytes.set(ByteStream.writeInt(0), 0);
    this.salvar();
  }

  get tamanho() {
    return this.bytes.length;
  }

  getBytes() {
    return this.bytes.slice();
  }

  getTrecho(offset, tamanho) {
    return this.bytes.slice(offset, offset + tamanho);
  }

  getTrechoHex(offset, tamanho) {
    return UsuarioBD.bytesParaHexLista(this.getTrecho(offset, tamanho)).join(" ");
  }

  lerUltimoId() {
    return ByteStream.readInt(this.bytes, 0);
  }

  gravarUltimoId(id) {
    this.bytes.set(ByteStream.writeInt(id), 0);
    this.salvar();
  }

  lerRegistro(offset) {
    if (offset >= this.bytes.length) return null;
    const fimEnvelope = offset + UsuarioBD.TAM_ENVELOPE;
    if (fimEnvelope > this.bytes.length) {
      throw new Error(`Registro truncado no offset ${offset}.`);
    }
    const excluido = ByteStream.readBoolean(this.bytes, offset);
    const tamanho = ByteStream.readInt(this.bytes, offset + 1);
    const proximo = fimEnvelope + tamanho;
    if (tamanho < 0 || proximo > this.bytes.length) {
      throw new Error(`Tamanho inválido (${tamanho}) no registro do offset ${offset}.`);
    }
    return {
      offset,
      excluido,
      tamanho,
      dados: this.bytes.slice(fimEnvelope, proximo),
      proximo,
    };
  }

  acrescentarRegistro(dados) {
    const offset = this.bytes.length;
    const novo = new Int8Array(offset + UsuarioBD.TAM_ENVELOPE + dados.length);
    novo.set(this.bytes, 0);
    novo.set(ByteStream.writeBoolean(false), offset);
    novo.set(ByteStream.writeInt(dados.length), offset + 1);
    novo.set(dados, offset + UsuarioBD.TAM_ENVELOPE);
    this.bytes = novo;
    this.salvar();
    return offset;
  }

  sobrescreverDados(offset, dados) {
    const reg = this.lerRegistro(offset);
    if (!reg) throw new RangeError(`Não há registro no offset ${offset}.`);
    if (dados.length > reg.tamanho) {
      throw new RangeError(
        `Os dados (${dados.length} bytes) não cabem no espaço do registro (${reg.tamanho} bytes).`,
      );
    }
    const inicio = offset + UsuarioBD.TAM_ENVELOPE;
    this.bytes.fill(0, inicio, inicio + reg.tamanho);
    this.bytes.set(dados, inicio);
    this.salvar();
  }

  marcarLapide(offset, excluido = true) {
    if (offset < UsuarioBD.TAM_CABECALHO || offset >= this.bytes.length) {
      throw new RangeError(`Offset de registro inválido: ${offset}.`);
    }
    this.bytes.set(ByteStream.writeBoolean(excluido), offset);
    this.salvar();
  }

  static bytesParaHexLista(bytes) {
    return Array.from(bytes, (b) => (b & 0xff).toString(16).padStart(2, "0").toUpperCase());
  }

  static bytesParaHex(bytes) {
    return UsuarioBD.bytesParaHexLista(bytes).join("");
  }

  static hexParaBytes(hex) {
    if (typeof hex !== "string" || hex.length % 2 !== 0 || /[^0-9a-fA-F]/.test(hex)) {
      throw new Error("conteúdo não é hexadecimal válido");
    }
    const bytes = new Int8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.substr(i * 2, 2), 16); // Int8Array converte 128..255 para negativo
    }
    return bytes;
  }

  static _localStorageOuNulo() {
    try {
      if (typeof localStorage !== "undefined" && localStorage) {
        localStorage.setItem("__aeds3_teste__", "1");
        localStorage.removeItem("__aeds3_teste__");
        return localStorage;
      }
    } catch (e) {
      /* localStorage bloqueado (ex.: modo privado): cai para memória */
    }
    return null;
  }

  static _storagePadrao() {
    const ls = UsuarioBD._localStorageOuNulo();
    if (ls) return ls;
    const dados = {};
    return {
      getItem: (k) => (k in dados ? dados[k] : null),
      setItem: (k, v) => {
        dados[k] = String(v);
      },
      removeItem: (k) => {
        delete dados[k];
      },
    };
  }
}

UsuarioBD.TAM_CABECALHO = 4;
UsuarioBD.TAM_ENVELOPE = 5;

if (typeof module !== "undefined" && module.exports) {
  module.exports = UsuarioBD;
}
