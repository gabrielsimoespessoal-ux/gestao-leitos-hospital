const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const crypto = require("node:crypto");

initializeApp();
const db = getFirestore();
const ACCESS_CODE = defineSecret("SIGMA_CARDIO_ACCESS_CODE");
const TOKEN_SECRET = defineSecret("SIGMA_CARDIO_TOKEN_SECRET");
const ALLOWED_ORIGINS = new Set([
  "https://gabrielsimoespessoal-ux.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000"
]);

function send(res, status, body) {
  res.status(status).set("Cache-Control", "no-store").json(body);
}
function clean(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}
function initials(fullName) {
  return clean(fullName).split(" ").filter(Boolean).map(part => Array.from(part)[0].toLocaleUpperCase("pt-BR") + ".").join(" ");
}
function safeEqual(a, b) {
  const aa = Buffer.from(String(a || ""));
  const bb = Buffer.from(String(b || ""));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}
function selectionToken(secret, setor, leito, prontuario, paciente) {
  return crypto.createHmac("sha256", secret)
    .update([setor, leito, prontuario, paciente].map(clean).join("|"))
    .digest("hex");
}
function cors(req, res) {
  const origin = req.get("origin") || "";
  if (ALLOWED_ORIGINS.has(origin)) res.set("Access-Control-Allow-Origin", origin);
  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");
  res.set("Access-Control-Max-Age", "3600");
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return true;
  }
  return false;
}
function authorized(code) {
  return safeEqual(code, ACCESS_CODE.value());
}

exports.sigmaCardioPublic = onRequest({
  region: "southamerica-east1",
  secrets: [ACCESS_CODE, TOKEN_SECRET],
  cors: false,
  maxInstances: 10,
  timeoutSeconds: 30
}, async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "POST") return send(res, 405, { error: "Método não permitido." });

  try {
    const body = req.body || {};
    if (!authorized(body.accessCode)) return send(res, 401, { error: "Código institucional inválido." });

    if (body.action === "list") {
      const snap = await db.doc("hospital/dados").get();
      if (!snap.exists) return send(res, 503, { error: "Cadastro de leitos indisponível." });
      const setores = Array.isArray(snap.data().setoresData) ? snap.data().setoresData : [];
      const patients = [];
      for (const setor of setores) {
        if (!setor || setor.virtual || !Array.isArray(setor.leitos)) continue;
        for (const leito of setor.leitos) {
          if (!leito || leito.virtual || leito.status !== "ocupado") continue;
          const paciente = clean(leito.paciente);
          const prontuario = clean(leito.prontuario);
          if (!paciente || !prontuario || leito.n === undefined || leito.n === null) continue;
          const numero = String(leito.n);
          const token = selectionToken(TOKEN_SECRET.value(), setor.nome, numero, prontuario, paciente);
          patients.push({
            setor: clean(setor.nome),
            leito: numero,
            iniciais: initials(paciente),
            selectionId: token
          });
        }
      }
      patients.sort((a, b) => a.setor.localeCompare(b.setor, "pt-BR") || a.leito.localeCompare(b.leito, "pt-BR", { numeric: true }));
      return send(res, 200, { setores: [...new Set(patients.map(p => p.setor))], pacientes: patients });
    }

    if (body.action === "submit") {
      const p = body.request || {};
      const required = ["selectionId", "solicitante", "motivo", "dataSolicitacao", "tipoAvaliacao"];
      if (required.some(key => !clean(p[key]))) return send(res, 400, { error: "Preencha os campos obrigatórios." });
      if (!["ECOTT", "Avaliação da cardiologia", "ECOTT + Avaliação da cardiologia"].includes(p.tipoAvaliacao)) {
        return send(res, 400, { error: "Tipo de avaliação inválido." });
      }
      if (clean(p.solicitante).length < 3 || clean(p.solicitante).length > 120 ||
          clean(p.motivo).length < 8 || clean(p.motivo).length > 3000 ||
          clean(p.funcao).length > 80 || !/^\d{4}-\d{2}-\d{2}$/.test(clean(p.dataSolicitacao))) {
        return send(res, 400, { error: "Confira os dados informados." });
      }

      const snap = await db.doc("hospital/dados").get();
      if (!snap.exists) return send(res, 503, { error: "Cadastro de leitos indisponível." });
      const setores = Array.isArray(snap.data().setoresData) ? snap.data().setoresData : [];
      let found = null;
      for (const setor of setores) {
        if (!setor || setor.virtual || !Array.isArray(setor.leitos)) continue;
        for (const leito of setor.leitos) {
          if (!leito || leito.virtual || leito.status !== "ocupado") continue;
          const paciente = clean(leito.paciente);
          const prontuario = clean(leito.prontuario);
          if (!paciente || !prontuario || leito.n === undefined || leito.n === null) continue;
          const token = selectionToken(TOKEN_SECRET.value(), setor.nome, String(leito.n), prontuario, paciente);
          if (safeEqual(token, p.selectionId)) {
            found = { setor: clean(setor.nome), leito: String(leito.n), paciente, atendimento: prontuario };
            break;
          }
        }
        if (found) break;
      }
      if (!found) return send(res, 409, { error: "O paciente ou leito foi alterado. Atualize a lista e selecione novamente." });

      const doc = await db.collection("solicitacoes_especialidades").add({
        especialidade: "Cardiologia",
        tipoAvaliacao: p.tipoAvaliacao,
        dataSolicitacao: clean(p.dataSolicitacao),
        paciente: found.paciente,
        leito: found.leito,
        atendimento: found.atendimento,
        setor: found.setor,
        solicitante: clean(p.solicitante),
        funcao: clean(p.funcao),
        motivo: clean(p.motivo),
        status: "Enviada",
        origem: "Formulário público SIGMA",
        criadoEm: FieldValue.serverTimestamp()
      });
      return send(res, 200, { ok: true, protocolo: doc.id.slice(0, 12).toUpperCase() });
    }

    return send(res, 400, { error: "Ação inválida." });
  } catch (error) {
    // Não registrar payloads nem dados de pacientes nos logs.
    console.error("Falha no endpoint público SIGMA:", error && error.message ? error.message : "erro interno");
    return send(res, 500, { error: "Não foi possível concluir a operação. Tente novamente." });
  }
});
