class Usuario {

  constructor({
    id = -1,
    nome = "",
    cpf = "",
    dataNasc = "",
    numCel = "",
    email = "",
    senha = "",
  } = {}) {
    this.id = id;
    this.nome = nome;
    this.cpf = cpf;
    this.dataNasc = dataNasc;
    this.numCel = numCel;
    this.email = email;
    this.senha = senha;
  }

  toBytes() {
    const partes = [
      ByteStream.writeInt(this.id),
      ByteStream.writeString(this.nome),
      ByteStream.writeString(this.cpf),
      ByteStream.writeDate(this.dataNasc),
      ByteStream.writeString(this.numCel),
      ByteStream.writeString(this.email),
      ByteStream.writeString(this.senha),
    ];
    const total = partes.reduce((soma, p) => soma + p.length, 0);
    const resultado = new Int8Array(total);
    let pos = 0;
    for (const p of partes) {
      resultado.set(p, pos);
      pos += p.length;
    }
    return resultado;
  }

  static fromBytes(bytes, offset = 0) {
    return Usuario.ler(bytes, offset).usuario;
  }

  static ler(bytes, offset = 0) {
    let pos = offset;
    const segmentos = [];
    const rotulos = {};
    for (const c of Usuario.CAMPOS) rotulos[c.campo] = c.rotulo;

    const registrar = (campo, tipo, tamanho, valor, prefixo = 0) => {
      segmentos.push({
        campo,
        rotulo: rotulos[campo],
        tipo,
        inicio: pos - offset,
        tamanho,
        valor,
        prefixo,
      });
      pos += tamanho;
    };
    const lerTexto = (campo) => {
      const texto = ByteStream.readString(bytes, pos);
      registrar(campo, "string", Usuario._tamanhoString(texto), texto, 2);
      return texto;
    };

    const id = ByteStream.readInt(bytes, pos);
    registrar("id", "int", 4, id);
    const nome = lerTexto("nome");
    const cpf = lerTexto("cpf");
    const dataNasc = Usuario.formatarData(ByteStream.readDate(bytes, pos));
    registrar("dataNasc", "date", 4, dataNasc);
    const numCel = lerTexto("numCel");
    const email = lerTexto("email");
    const senha = lerTexto("senha");

    return {
      usuario: new Usuario({ id, nome, cpf, dataNasc, numCel, email, senha }),
      tamanhoUsado: pos - offset,
      segmentos,
    };
  }

  toObject(incluirSenha = true) {
    const obj = {
      id: this.id,
      nome: this.nome,
      cpf: this.cpf,
      dataNasc: this.dataNasc,
      numCel: this.numCel,
      email: this.email,
    };
    if (incluirSenha) obj.senha = this.senha;
    return obj;
  }

  static fromObject(obj) {
    return new Usuario(obj);
  }

  static formatarData(data) {
    const d = String(data.getUTCDate()).padStart(2, "0");
    const m = String(data.getUTCMonth() + 1).padStart(2, "0");
    return `${d}/${m}/${data.getUTCFullYear()}`;
  }

  static _tamanhoString(texto) {
    return 2 + new TextEncoder().encode(texto).length;
  }
}


Usuario.CAMPOS = [
  { campo: "id", rotulo: "ID", tipo: "int" },
  { campo: "nome", rotulo: "Nome", tipo: "string" },
  { campo: "cpf", rotulo: "CPF", tipo: "string" },
  { campo: "dataNasc", rotulo: "Data de nascimento", tipo: "date" },
  { campo: "numCel", rotulo: "Celular", tipo: "string" },
  { campo: "email", rotulo: "E-mail", tipo: "string" },
  { campo: "senha", rotulo: "Senha", tipo: "string" },
];

if (typeof module !== "undefined" && module.exports) {
  module.exports = Usuario;
}
