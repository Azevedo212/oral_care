// ============================================================
//  ORAL CARE – app.js
//  Sem Bootstrap. Vanilla JS puro.
// ============================================================

const state = {
  usuario: null,
  pacientes: [],
  dentistas: [],
  especialidades: [],
  procedimentos: [],
  agendamentos: [],
  usuarios: [],
  perfis: [],
  page: 'pacientes',
  pacienteProntuario: null,
  // Armazena dados do prontuário aberto para o PDF de prontuário
  prontuarioAberto: null,
};

const $ = (id) => document.getElementById(id);

// ── Escapa HTML para evitar XSS ──────────────────────────────
function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

// ── Fetch helper ──────────────────────────────────────────────
async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch (_) {
    throw new Error('A API não respondeu corretamente. Abra pelo XAMPP em http://localhost/oral_care e confira a estrutura das pastas.');
  }

  if (!response.ok || data.success === false) {
    throw new Error(data.message || 'Erro na requisição.');
  }
  return data;
}

// ── Toast ─────────────────────────────────────────────────────
function toast(message) {
  const t = $('toast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

// ── Helpers de formatação ─────────────────────────────────────
function badge(value) {
  const key = String(value || '').toLowerCase();
  return `<span class="badge badge-${key}">${esc(value || '—')}</span>`;
}

function fmtCpf(cpf) {
  cpf = String(cpf || '').replace(/\D/g, '');
  if (cpf.length !== 11) return esc(cpf);
  return `${cpf.slice(0,3)}.${cpf.slice(3,6)}.${cpf.slice(6,9)}-${cpf.slice(9)}`;
}

function fmtDate(date) {
  if (!date) return '—';
  const [y, m, d] = String(date).split('-');
  return d && m && y ? `${d}/${m}/${y}` : date;
}

function fmtDatetime(dt) {
  if (!dt) return '—';
  try { return new Date(dt.replace(' ', 'T')).toLocaleString('pt-BR'); } catch { return dt; }
}

function sexoLabel(sexo) {
  return { M: 'Masculino', F: 'Feminino', O: 'Outro' }[sexo] || '—';
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function options(list, selected, valueKey = 'id', labelKey = 'nome') {
  return list
    .map(item => `<option value="${esc(item[valueKey])}" ${String(item[valueKey]) === String(selected ?? '') ? 'selected' : ''}>${esc(item[labelKey])}</option>`)
    .join('');
}

// ── Modal ─────────────────────────────────────────────────────
function openModal(title, html, onSubmit) {
  $('modal-title').textContent = title;
  $('modal-body').innerHTML = html;
  $('modal-form').onsubmit = async (event) => {
    event.preventDefault();
    try { await onSubmit(event.target); }
    catch (error) { toast(error.message); }
  };
  $('modal').classList.add('open');
}

function closeModal() {
  $('modal').classList.remove('open');
  $('modal-body').innerHTML = '';
  $('modal-form').onsubmit = null;
}

// ── Topbar ────────────────────────────────────────────────────
function setTopbar(title, sub) {
  $('topbar-title').textContent = title;
  $('topbar-sub').textContent   = sub;
}

// ── Sessão ────────────────────────────────────────────────────
async function loadSession() {
  const me = await api('api/auth/me.php');
  if (!me.usuario) { window.location.href = 'login.html'; return; }
  state.usuario = me.usuario;
  $('user-name').textContent  = me.usuario.nome;
  $('user-role').textContent  = me.usuario.perfil_nome;
  $('user-avatar').textContent = me.usuario.nome.slice(0, 1).toUpperCase();
}

async function logout() {
  await api('api/auth/logout.php');
  window.location.href = 'login.html';
}

// ── Base de dados compartilhada ───────────────────────────────
async function refreshBase() {
  const [pacientes, dentistas, especialidades, procedimentos, agendamentos] = await Promise.all([
    api('api/pacientes.php'),
    api('api/dentistas.php'),
    api('api/especialidades.php'),
    api('api/procedimentos.php'),
    api('api/agendamentos.php'),
  ]);
  state.pacientes      = pacientes.data;
  state.dentistas      = dentistas.data;
  state.especialidades = especialidades.data;
  state.procedimentos  = procedimentos.data;
  state.agendamentos   = agendamentos.data;
}

// ── Navegação ─────────────────────────────────────────────────
function navigate(page) {
  state.page = page;
  document.querySelectorAll('.nav-item').forEach(b =>
    b.classList.toggle('active', b.dataset.page === page));

  const map = {
    pacientes:      ['Pacientes',             'Cadastro e manutenção de pacientes'],
    prontuarios:    ['Prontuários',            'Histórico clínico, evoluções e odontograma'],
    agendamentos:   ['Agendamentos',           'Controle de consultas'],
    dentistas:      ['Dentistas',              'Profissionais vinculados a usuários'],
    especialidades: ['Especialidades',         'Áreas odontológicas cadastradas'],
    procedimentos:  ['Tipos de Procedimento',  'Catálogo de procedimentos vinculados às especialidades'],
    usuarios:       ['Usuários',               'Controle de acesso ao sistema'],
    relatorios:     ['Relatórios',             'Exportação de dados em PDF'],
  };
  setTopbar(...(map[page] || [page, '']));

  const fn = {
    pacientes,      prontuarios,    agendamentos,
    dentistas,      especialidades, procedimentos,
    usuarios,       relatorios,
  }[page];
  if (fn) fn();
}

// ════════════════════════════════════════════════════════════════
//  PACIENTES
// ════════════════════════════════════════════════════════════════
async function pacientes() {
  const res = await api('api/pacientes.php');
  state.pacientes = res.data;
  $('content').innerHTML = `
    <div class="toolbar">
      <input class="search" id="busca" placeholder="Buscar por nome ou CPF…" oninput="filtrarTabela('pacientes-table', this.value)" />
      <button class="btn-primary" onclick="formPaciente()">+ Novo Paciente</button>
    </div>
    <div class="card">
      <div class="section-header"><span class="section-title">Lista de Pacientes</span></div>
      <table id="pacientes-table">
        <thead><tr><th>Nome</th><th>CPF</th><th>Telefone</th><th>Nascimento</th><th>Sexo</th><th>Status</th><th>Ações</th></tr></thead>
        <tbody>
          ${state.pacientes.map(p => `
            <tr>
              <td><strong>${esc(p.nome)}</strong></td>
              <td>${fmtCpf(p.cpf)}</td>
              <td>${esc(p.telefone || '')}</td>
              <td>${fmtDate(p.data_nascimento)}</td>
              <td>${sexoLabel(p.sexo)}</td>
              <td>${badge(p.status)}</td>
              <td>
                <button class="btn-secondary btn-small" onclick="formPaciente(${p.id})">Editar</button>
                <button class="btn-danger btn-small" onclick="excluirPaciente(${p.id})">Excluir</button>
              </td>
            </tr>`).join('') || '<tr><td colspan="7" class="empty">Nenhum paciente cadastrado.</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

function formPaciente(id = null) {
  const p = id ? state.pacientes.find(x => x.id === id) : null;
  const e = p?.endereco || {};
  openModal(id ? 'Editar Paciente' : 'Cadastrar Paciente', `
    <div class="modal-section">Dados pessoais</div>
    <div class="form-row">
      <div class="form-group"><label>Nome completo *</label><input name="nome" value="${esc(p?.nome)}" required></div>
      <div class="form-group"><label>CPF *</label><input name="cpf" value="${esc(fmtCpf(p?.cpf))}" required></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Data de nascimento *</label><input type="date" name="data_nascimento" value="${esc(p?.data_nascimento)}" required></div>
      <div class="form-group"><label>Sexo *</label>
        <select name="sexo" required>
          <option value="">Selecione</option>
          <option value="M" ${p?.sexo==='M'?'selected':''}>Masculino</option>
          <option value="F" ${p?.sexo==='F'?'selected':''}>Feminino</option>
          <option value="O" ${p?.sexo==='O'?'selected':''}>Outro</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Telefone</label><input name="telefone" value="${esc(p?.telefone)}"></div>
      <div class="form-group"><label>E-mail</label><input type="email" name="email" value="${esc(p?.email)}"></div>
    </div>
    <div class="form-group"><label>Observações</label><textarea name="observacoes">${esc(p?.observacoes)}</textarea></div>

    <div class="modal-section">Endereço</div>
    <div class="form-row">
      <div class="form-group"><label>CEP</label><input name="cep" value="${esc(e.cep)}"></div>
      <div class="form-group"><label>Logradouro</label><input name="logradouro" value="${esc(e.logradouro)}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Número</label><input name="numero" value="${esc(e.numero)}"></div>
      <div class="form-group"><label>Bairro</label><input name="bairro" value="${esc(e.bairro)}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Cidade</label><input name="cidade" value="${esc(e.cidade)}"></div>
      <div class="form-group"><label>Estado</label><input name="estado" maxlength="2" value="${esc(e.estado)}"></div>
    </div>
    <div class="form-group"><label>Status</label>
      <select name="ativo">
        <option value="Ativo" ${p?.status!=='Inativo'?'selected':''}>Ativo</option>
        <option value="Inativo" ${p?.status==='Inativo'?'selected':''}>Inativo</option>
      </select>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary">Salvar</button>
    </div>
  `, async (form) => {
    const d = formData(form);
    const payload = {
      nome: d.nome, cpf: d.cpf, data_nascimento: d.data_nascimento, sexo: d.sexo,
      telefone: d.telefone, email: d.email, observacoes: d.observacoes, ativo: d.ativo,
      endereco: { cep: d.cep, logradouro: d.logradouro, numero: d.numero, bairro: d.bairro, cidade: d.cidade, estado: d.estado },
    };
    await api(`api/pacientes.php${id ? '?id=' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    closeModal();
    toast(id ? 'Paciente atualizado.' : 'Paciente cadastrado.');
    pacientes();
  });
}

async function excluirPaciente(id) {
  if (!confirm('Excluir este paciente? Isso também remove prontuário, evoluções e agendamentos vinculados.')) return;
  await api(`api/pacientes.php?id=${id}`, { method: 'DELETE' });
  toast('Paciente excluído.');
  pacientes();
}

// ════════════════════════════════════════════════════════════════
//  PRONTUÁRIOS
// ════════════════════════════════════════════════════════════════
async function prontuarios() {
  const res = await api('api/prontuarios.php');
  state.pacientes = res.data;
  $('content').innerHTML = `
    <div class="grid" style="grid-template-columns:260px 1fr;align-items:start">
      <div class="card">
        <div class="section-header"><span class="section-title">Pacientes</span></div>
        <div class="patient-list">
          ${state.pacientes.map(p => `
            <div class="patient-item" id="ppron-${p.id}" onclick="abrirProntuario(${p.id})">
              <div class="patient-name">${esc(p.nome)}</div>
              <div class="patient-sub">${fmtCpf(p.cpf)}</div>
            </div>`).join('')}
        </div>
      </div>
      <div id="prontuario-panel" class="card"><div class="empty">Selecione um paciente para ver o prontuário.</div></div>
    </div>`;
}

async function abrirProntuario(idPaciente) {
  state.pacienteProntuario = idPaciente;
  document.querySelectorAll('.patient-item').forEach(x => x.classList.remove('active'));
  $(`ppron-${idPaciente}`)?.classList.add('active');
  await refreshBase();

  const res = await api(`api/prontuarios.php?id_paciente=${idPaciente}`);
  state.prontuarioAberto = res;
  renderProntuarioPanel(res);
}

function renderProntuarioPanel(res) {
  const p  = res.paciente;
  const pr = res.prontuario;

  const evolucoeHtml = res.evolucoes.length
    ? res.evolucoes.map(e => `
        <div class="evolucao-card" id="evo-card-${e.id_evolucao}">
          <div class="evolucao-header">
            <div>
              <div class="evolucao-title">${esc(e.procedimento_realizado || 'Evolução clínica')}</div>
              <div class="evolucao-meta">${fmtDatetime(e.data_atendimento)} — ${esc(e.dentista_nome)}</div>
            </div>
            <div class="evolucao-actions">
              <button class="btn-secondary btn-small" onclick="toggleEditarEvolucao(${e.id_evolucao})">Editar</button>
              <button class="btn-secondary btn-small" onclick="formOdontograma(${e.id_evolucao})">
                Odontograma ${e.total_odontograma > 0 ? '(' + e.total_odontograma + ')' : ''}
              </button>
              <button class="btn-danger btn-small" onclick="excluirEvolucao(${e.id_evolucao})">Excluir</button>
              <button class="btn-primary btn-small" onclick="salvarEdicaoEvolucao(${e.id_evolucao}, ${pr.id_prontuario})" style="display:none" id="btn-salvar-evo-${e.id_evolucao}">Salvar</button>
            </div>
          </div>

          ${campoEvolucao('queixa_principal',       'Queixa principal',      e.queixa_principal,       e.id_evolucao)}
          ${campoEvolucao('diagnostico',            'Diagnóstico',           e.diagnostico,            e.id_evolucao)}
          ${campoEvolucao('procedimento_realizado', 'Procedimento realizado',e.procedimento_realizado, e.id_evolucao)}
          ${campoEvolucao('prescricao',             'Prescrição',            e.prescricao,             e.id_evolucao)}
        </div>`).join('')
    : '<div class="empty">Nenhuma evolução registrada.</div>';

  $('prontuario-panel').innerHTML = `
    <div class="section-header">
      <span class="section-title">Dados do Paciente</span>
      <button class="btn-secondary btn-small" onclick="exportarProntuarioPDF(${p.id_paciente})">⬇ Exportar PDF</button>
    </div>
    <div class="info-grid">
      <div><div class="info-label">Nome</div><div class="info-value">${esc(p.nome)}</div></div>
      <div><div class="info-label">CPF</div><div class="info-value">${fmtCpf(p.cpf)}</div></div>
      <div><div class="info-label">Nascimento</div><div class="info-value">${fmtDate(p.data_nascimento)}</div></div>
      <div><div class="info-label">Telefone</div><div class="info-value">${esc(p.telefone || '—')}</div></div>
      <div><div class="info-label">Sexo</div><div class="info-value">${sexoLabel(p.sexo)}</div></div>
      <div><div class="info-label">Prontuário Nº</div><div class="info-value">#${pr.id_prontuario}</div></div>
    </div>

    <div class="section-header">
      <span class="section-title">Consultas Agendadas</span>
    </div>
    <table>
      <thead><tr><th>Data</th><th>Hora</th><th>Procedimento</th><th>Dentista</th><th>Status</th></tr></thead>
      <tbody>
        ${res.agendamentos.map(a => `
          <tr>
            <td>${fmtDate(a.data)}</td>
            <td>${esc(a.hora)}</td>
            <td>${esc(a.procedimento_nome || '—')}</td>
            <td>${esc(a.dentista_nome)}</td>
            <td>${badge(a.status)}</td>
          </tr>`).join('') || '<tr><td colspan="5" class="empty">Sem consultas agendadas.</td></tr>'}
      </tbody>
    </table>

    <div class="section-header">
      <span class="section-title">Evoluções Clínicas</span>
      <button class="btn-primary" onclick="formEvolucao(${p.id_paciente})">+ Nova Evolução</button>
    </div>
    ${evolucoeHtml}
  `;
}

// ── Helpers de edição de evolução ─────────────────────────────

function campoEvolucao(campo, label, valor, idEvolucao) {
  return `
    <div class="evolucao-field" data-campo="${campo}" data-evo="${idEvolucao}">
      <div class="evolucao-field-label">${label}</div>
      <div class="evolucao-field-text">${esc(valor || '—')}</div>
      <textarea class="evolucao-field-editor" rows="3">${esc(valor || '')}</textarea>
    </div>`;
}

function toggleEditarEvolucao(idEvolucao) {
  const card    = $(`evo-card-${idEvolucao}`);
  const btnSalv = $(`btn-salvar-evo-${idEvolucao}`);
  const editBtn = card.querySelector('.evolucao-actions .btn-secondary');
  const emEdicao = card.classList.contains('evolucao-editing');

  if (emEdicao) {
    // Cancela — restaura textos
    card.querySelectorAll('.evolucao-field').forEach(f => {
      const orig = f.querySelector('.evolucao-field-text').textContent;
      f.querySelector('.evolucao-field-editor').value = orig;
    });
    card.classList.remove('evolucao-editing');
    btnSalv.style.display = 'none';
    editBtn.textContent = 'Editar';
  } else {
    card.classList.add('evolucao-editing');
    btnSalv.style.display = '';
    editBtn.textContent = 'Cancelar';
  }
}

async function salvarEdicaoEvolucao(idEvolucao, idProntuario) {
  const card = $(`evo-card-${idEvolucao}`);
  const payload = { id_prontuario: idProntuario };

  card.querySelectorAll('.evolucao-field').forEach(f => {
    const campo = f.dataset.campo;
    const valor = f.querySelector('.evolucao-field-editor').value;
    payload[campo] = valor;
  });

  try {
    await api(`api/evolucoes.php?id=${idEvolucao}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    toast('Evolução atualizada.');
    abrirProntuario(state.pacienteProntuario);
  } catch (err) {
    toast(err.message);
  }
}

async function excluirEvolucao(idEvolucao) {
  if (!confirm('Excluir esta evolução clínica? O odontograma vinculado também será removido.')) return;

  try {
    await api(`api/evolucoes.php?id=${idEvolucao}`, { method: 'DELETE' });
    toast('Evolução excluída.');
    abrirProntuario(state.pacienteProntuario);
  } catch (err) {
    toast(err.message);
  }
}

// ── Nova evolução ─────────────────────────────────────────────
function formEvolucao(idPaciente) {
  const ags = state.agendamentos.filter(a => String(a.id_paciente) === String(idPaciente));
  openModal('Nova Evolução Clínica', `
    <div class="form-row">
      <div class="form-group">
        <label>Dentista responsável *</label>
        <select name="id_dentista" required><option value="">Selecione</option>${options(state.dentistas, '')}</select>
      </div>
      <div class="form-group">
        <label>Data de atendimento *</label>
        <input type="datetime-local" name="data_atendimento" value="${new Date().toISOString().slice(0,16)}" required>
      </div>
    </div>
    <div class="form-group">
      <label>Agendamento vinculado</label>
      <select name="id_agendamento">
        <option value="">Nenhum</option>
        ${ags.map(a => `<option value="${a.id}">${fmtDate(a.data)} ${a.hora} — ${esc(a.procedimento_nome || '')}</option>`).join('')}
      </select>
    </div>
    <div class="form-group"><label>Queixa principal</label><input name="queixa_principal"></div>
    <div class="form-group"><label>Diagnóstico</label><textarea name="diagnostico"></textarea></div>
    <div class="form-group"><label>Procedimento realizado</label><input name="procedimento_realizado"></div>
    <div class="form-group"><label>Prescrição</label><textarea name="prescricao"></textarea></div>
    <div class="modal-actions">
      <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary">Salvar Evolução</button>
    </div>
  `, async (form) => {
    const payload = { ...formData(form), id_paciente: idPaciente };
    await api('api/evolucoes.php', { method: 'POST', body: JSON.stringify(payload) });
    closeModal();
    toast('Evolução registrada.');
    abrirProntuario(idPaciente);
  });
}

// ── Odontograma ───────────────────────────────────────────────
async function formOdontograma(idEvolucao) {
  const res = await api(`api/odontogramas.php?id_evolucao=${idEvolucao}`);

  const rowHtml = (r = {}) => `
    <tr class="odo-row-form">
      <td><input name="numero_dente" type="number" min="11" max="48" value="${esc(r.numero_dente)}" required style="width:70px;padding:6px;border:1.5px solid #d9d9d9;border-radius:6px;font-size:13px;"></td>
      <td>
        <select name="face" style="padding:6px;border:1.5px solid #d9d9d9;border-radius:6px;font-size:13px;">
          ${['O','M','D','V','L','P'].map(f => `<option ${r.face===f?'selected':''}>${f}</option>`).join('')}
        </select>
      </td>
      <td><input name="condicao" value="${esc(r.condicao || '')}" placeholder="Ex.: Cariado" style="width:100%;padding:6px;border:1.5px solid #d9d9d9;border-radius:6px;font-size:13px;"></td>
      <td><input name="observacao" value="${esc(r.observacao || '')}" style="width:100%;padding:6px;border:1.5px solid #d9d9d9;border-radius:6px;font-size:13px;"></td>
      <td><button type="button" class="btn-danger btn-small" onclick="this.closest('tr').remove()">Remover</button></td>
    </tr>`;

  openModal('Odontograma da Evolução', `
    <div class="hint">Cada linha representa um dente e uma face. Faces: <strong>O</strong>=oclusal, <strong>M</strong>=mesial, <strong>D</strong>=distal, <strong>V</strong>=vestibular, <strong>L/P</strong>=lingual/palatina.</div>
    <table style="width:100%">
      <thead>
        <tr>
          <th>Dente</th><th>Face</th><th>Condição</th><th>Observação</th><th></th>
        </tr>
      </thead>
      <tbody id="odo-body">
        ${res.data.map(rowHtml).join('') || rowHtml()}
      </tbody>
    </table>
    <div style="margin-top:12px">
      <button type="button" class="btn-secondary btn-small" onclick="addOdoRow()">+ Adicionar linha</button>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary">Salvar Odontograma</button>
    </div>
  `, async (form) => {
    const rows = [...form.querySelectorAll('.odo-row-form')].map(tr => ({
      numero_dente: tr.querySelector('[name="numero_dente"]').value,
      face:         tr.querySelector('[name="face"]').value,
      condicao:     tr.querySelector('[name="condicao"]').value,
      observacao:   tr.querySelector('[name="observacao"]').value,
    })).filter(r => r.numero_dente);
    await api(`api/odontogramas.php?id_evolucao=${idEvolucao}`, { method: 'PUT', body: JSON.stringify({ rows }) });
    closeModal();
    toast('Odontograma salvo.');
    abrirProntuario(state.pacienteProntuario);
  });
  window.__odoRowHtml = rowHtml;
}

function addOdoRow() {
  $('odo-body').insertAdjacentHTML('beforeend', window.__odoRowHtml({}));
}

// ── Exportar prontuário como PDF ──────────────────────────────
function exportarProntuarioPDF(idPaciente) {
  const res = state.prontuarioAberto;
  if (!res || res.paciente.id_paciente !== idPaciente) {
    toast('Carregue o prontuário antes de exportar.');
    return;
  }

  const p  = res.paciente;
  const pr = res.prontuario;
  const now = new Date().toLocaleString('pt-BR');

  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Prontuário – ${p.nome}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 13px; color: #222; padding: 32px; }
    .header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid #2a7fa3; padding-bottom: 14px; margin-bottom: 22px; }
    .logo { font-size: 20px; font-weight: 700; color: #2a7fa3; }
    .logo span { color: #4db8c8; }
    .meta { font-size: 11px; color: #888; margin-top: 2px; }
    h2 { font-size: 14px; font-weight: 700; margin: 20px 0 10px; color: #2a7fa3; border-bottom: 1px solid #e0e0e0; padding-bottom: 6px; }
    .grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 12px; margin-bottom: 8px; }
    .item-label { font-size: 10px; color: #999; text-transform: uppercase; font-weight: 700; margin-bottom: 2px; }
    .item-value { font-size: 13px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th { font-size: 11px; color: #999; text-align: left; padding: 7px 10px; background: #f5f5f5; text-transform: uppercase; }
    td { font-size: 12.5px; padding: 8px 10px; border-top: 1px solid #f0f0f0; }
    .evo-block { border: 1px solid #e8e8e8; border-radius: 8px; padding: 14px; margin-bottom: 12px; page-break-inside: avoid; }
    .evo-title { font-weight: 700; font-size: 13px; margin-bottom: 4px; }
    .evo-meta { font-size: 11px; color: #999; margin-bottom: 10px; }
    .field { margin-bottom: 8px; }
    .field-label { font-size: 10px; font-weight: 700; color: #aaa; text-transform: uppercase; margin-bottom: 2px; }
    .field-value { font-size: 12.5px; color: #333; line-height: 1.5; white-space: pre-wrap; }
    .badge { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 12px; display: inline-block; }
    .badge-confirmado,.badge-ativo,.badge-realizado { background: #eaf5ea; color: #3aa36b; }
    .badge-pendente { background: #fff8e6; color: #c8860a; }
    .badge-cancelado,.badge-falta { background: #fdecea; color: #c0392b; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="logo">Oral<span>Care</span></div>
      <div class="meta">Clínica Odontológica</div>
    </div>
    <div style="margin-left:auto;text-align:right">
      <div style="font-size:12px;font-weight:700;">Prontuário #${pr.id_prontuario}</div>
      <div class="meta">Gerado em ${now}</div>
    </div>
  </div>

  <h2>Dados do Paciente</h2>
  <div class="grid">
    <div><div class="item-label">Nome</div><div class="item-value">${esc(p.nome)}</div></div>
    <div><div class="item-label">CPF</div><div class="item-value">${fmtCpf(p.cpf)}</div></div>
    <div><div class="item-label">Nascimento</div><div class="item-value">${fmtDate(p.data_nascimento)}</div></div>
    <div><div class="item-label">Telefone</div><div class="item-value">${esc(p.telefone || '—')}</div></div>
    <div><div class="item-label">Sexo</div><div class="item-value">${sexoLabel(p.sexo)}</div></div>
    <div><div class="item-label">E-mail</div><div class="item-value">${esc(p.email || '—')}</div></div>
    ${p.observacoes ? `<div style="grid-column:1/-1"><div class="item-label">Observações</div><div class="item-value">${esc(p.observacoes)}</div></div>` : ''}
  </div>

  <h2>Consultas Agendadas</h2>
  ${res.agendamentos.length ? `
  <table>
    <thead><tr><th>Data</th><th>Hora</th><th>Procedimento</th><th>Dentista</th><th>Status</th></tr></thead>
    <tbody>
      ${res.agendamentos.map(a => `
        <tr>
          <td>${fmtDate(a.data)}</td>
          <td>${esc(a.hora)}</td>
          <td>${esc(a.procedimento_nome || '—')}</td>
          <td>${esc(a.dentista_nome)}</td>
          <td><span class="badge badge-${(a.status||'').toLowerCase()}">${esc(a.status)}</span></td>
        </tr>`).join('')}
    </tbody>
  </table>` : '<p style="color:#aaa;font-size:12px;margin-bottom:14px">Nenhuma consulta agendada.</p>'}

  <h2>Evoluções Clínicas</h2>
  ${res.evolucoes.length ? res.evolucoes.map(e => `
    <div class="evo-block">
      <div class="evo-title">${esc(e.procedimento_realizado || 'Evolução clínica')}</div>
      <div class="evo-meta">${fmtDatetime(e.data_atendimento)} — ${esc(e.dentista_nome)}</div>
      ${e.queixa_principal ? `<div class="field"><div class="field-label">Queixa principal</div><div class="field-value">${esc(e.queixa_principal)}</div></div>` : ''}
      ${e.diagnostico ? `<div class="field"><div class="field-label">Diagnóstico</div><div class="field-value">${esc(e.diagnostico)}</div></div>` : ''}
      ${e.prescricao ? `<div class="field"><div class="field-label">Prescrição</div><div class="field-value">${esc(e.prescricao)}</div></div>` : ''}
    </div>`).join('') : '<p style="color:#aaa;font-size:12px;">Nenhuma evolução registrada.</p>'}

  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
  w.document.close();
}

// ════════════════════════════════════════════════════════════════
//  AGENDAMENTOS
// ════════════════════════════════════════════════════════════════
async function agendamentos() {
  await refreshBase();
  $('content').innerHTML = `
    <div class="toolbar">
      <span></span>
      <button class="btn-primary" onclick="formAgendamento()">+ Nova Consulta</button>
    </div>
    <div class="card">
      <div class="section-header"><span class="section-title">Consultas Agendadas</span></div>
      <table>
        <thead><tr><th>Data</th><th>Hora</th><th>Duração</th><th>Paciente</th><th>Dentista</th><th>Procedimento</th><th>Status</th><th>Ações</th></tr></thead>
        <tbody>
          ${state.agendamentos.map(a => `
            <tr>
              <td>${fmtDate(a.data)}</td>
              <td><strong>${esc(a.hora)}</strong></td>
              <td>${a.duracao} min</td>
              <td>${esc(a.paciente_nome)}</td>
              <td>${esc(a.dentista_nome)}</td>
              <td>${esc(a.procedimento_nome || '—')}</td>
              <td>${badge(a.status)}</td>
              <td>
                <button class="btn-secondary btn-small" onclick="formAgendamento(${a.id})">Editar</button>
                <button class="btn-danger btn-small" onclick="excluirAgendamento(${a.id})">Excluir</button>
              </td>
            </tr>`).join('') || '<tr><td colspan="8" class="empty">Nenhum agendamento.</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

function formAgendamento(id = null) {
  const a = id ? state.agendamentos.find(x => x.id === id) : null;
  openModal(id ? 'Editar Consulta' : 'Nova Consulta', `
    <div class="form-row">
      <div class="form-group"><label>Paciente *</label>
        <select name="id_paciente" required><option value="">Selecione</option>${options(state.pacientes, a?.id_paciente)}</select>
      </div>
      <div class="form-group"><label>Dentista *</label>
        <select name="id_dentista" required><option value="">Selecione</option>${options(state.dentistas, a?.id_dentista)}</select>
      </div>
    </div>
    <div class="form-group"><label>Tipo de procedimento</label>
      <select name="id_tipo_procedimento" id="ag-proc">
        <option value="">Selecione</option>
        ${options(state.procedimentos, a?.id_tipo_procedimento, 'id_tipo_procedimento', 'nome')}
      </select>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Data *</label><input type="date" name="data" value="${esc(a?.data)}" required></div>
      <div class="form-group"><label>Horário *</label><input type="time" name="hora" value="${esc(a?.hora)}" required></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Duração (minutos) *</label>
        <input id="ag-duracao" type="number" min="5" name="duracao" value="${esc(a?.duracao || 30)}" required>
      </div>
      <div class="form-group"><label>Status</label>
        <select name="status">
          <option ${a?.status==='Pendente'  ?'selected':''}>Pendente</option>
          <option ${a?.status==='Confirmado'?'selected':''}>Confirmado</option>
          <option ${a?.status==='Realizado' ?'selected':''}>Realizado</option>
          <option ${a?.status==='Cancelado' ?'selected':''}>Cancelado</option>
          <option ${a?.status==='Falta'     ?'selected':''}>Falta</option>
        </select>
      </div>
    </div>
    <div class="form-group"><label>Observações</label><textarea name="observacoes">${esc(a?.observacoes)}</textarea></div>
    <div class="modal-actions">
      <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary">Salvar</button>
    </div>
  `, async (form) => {
    await api(`api/agendamentos.php${id ? '?id=' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(formData(form)) });
    closeModal(); toast('Consulta salva.'); agendamentos();
  });

  // Preenche duração automaticamente ao selecionar procedimento
  setTimeout(() => {
    const proc = $('ag-proc');
    const dur  = $('ag-duracao');
    proc?.addEventListener('change', () => {
      const found = state.procedimentos.find(x => String(x.id_tipo_procedimento) === proc.value);
      if (found?.duracao_minutos) dur.value = found.duracao_minutos;
    });
  }, 0);
}

async function excluirAgendamento(id) {
  if (!confirm('Excluir esta consulta?')) return;
  await api(`api/agendamentos.php?id=${id}`, { method: 'DELETE' });
  toast('Consulta excluída.'); agendamentos();
}

// ════════════════════════════════════════════════════════════════
//  ESPECIALIDADES
// ════════════════════════════════════════════════════════════════
async function especialidades() {
  const res = await api('api/especialidades.php');
  state.especialidades = res.data;
  $('content').innerHTML = `
    <div class="toolbar">
      <span></span>
      <button class="btn-primary" onclick="formEspecialidade()">+ Nova Especialidade</button>
    </div>
    <div class="grid grid-3">
      ${state.especialidades.map(e => `
        <div class="card stat">
          <div class="stat-value" style="font-size:15px">${esc(e.nome)}</div>
          <div class="stat-label">${esc(e.descricao || 'Sem descrição')}</div>
          <div style="margin-top:16px">
            <button class="btn-secondary btn-small" onclick="formEspecialidade(${e.id})">Editar</button>
            <button class="btn-danger btn-small" onclick="excluirEspecialidade(${e.id})">Excluir</button>
          </div>
        </div>`).join('')}
    </div>`;
}

function formEspecialidade(id = null) {
  const e = id ? state.especialidades.find(x => x.id === id) : null;
  openModal(id ? 'Editar Especialidade' : 'Nova Especialidade', `
    <div class="form-group"><label>Nome *</label><input name="nome" value="${esc(e?.nome)}" required></div>
    <div class="form-group"><label>Descrição</label><textarea name="descricao">${esc(e?.descricao)}</textarea></div>
    <div class="modal-actions">
      <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary">Salvar</button>
    </div>
  `, async (form) => {
    await api(`api/especialidades.php${id ? '?id=' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(formData(form)) });
    closeModal(); toast('Especialidade salva.'); especialidades();
  });
}

async function excluirEspecialidade(id) {
  if (!confirm('Excluir esta especialidade?')) return;
  await api(`api/especialidades.php?id=${id}`, { method: 'DELETE' });
  toast('Especialidade excluída.'); especialidades();
}

// ════════════════════════════════════════════════════════════════
//  PROCEDIMENTOS
// ════════════════════════════════════════════════════════════════
async function procedimentos() {
  await refreshBase();
  $('content').innerHTML = `
    <div class="toolbar">
      <span></span>
      <button class="btn-primary" onclick="formProcedimento()">+ Novo Procedimento</button>
    </div>
    <div class="card">
      <div class="section-header"><span class="section-title">Tipos de Procedimento</span></div>
      <table>
        <thead><tr><th>Nome</th><th>Especialidade</th><th>Duração</th><th>Ações</th></tr></thead>
        <tbody>
          ${state.procedimentos.map(p => `
            <tr>
              <td><strong>${esc(p.nome)}</strong></td>
              <td>${esc(p.especialidade_nome || '—')}</td>
              <td>${esc(p.duracao_minutos || 0)} min</td>
              <td>
                <button class="btn-secondary btn-small" onclick="formProcedimento(${p.id})">Editar</button>
                <button class="btn-danger btn-small" onclick="excluirProcedimento(${p.id})">Excluir</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function formProcedimento(id = null) {
  const p = id ? state.procedimentos.find(x => x.id === id) : null;
  openModal(id ? 'Editar Procedimento' : 'Novo Procedimento', `
    <div class="form-group"><label>Nome *</label><input name="nome" value="${esc(p?.nome)}" required></div>
    <div class="form-group"><label>Especialidade</label>
      <select name="id_especialidade">
        <option value="">Selecione</option>
        ${options(state.especialidades, p?.id_especialidade)}
      </select>
    </div>
    <div class="form-group"><label>Duração (minutos)</label>
      <input type="number" min="5" name="duracao_minutos" value="${esc(p?.duracao_minutos || 30)}">
    </div>
    <div class="modal-actions">
      <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary">Salvar</button>
    </div>
  `, async (form) => {
    await api(`api/procedimentos.php${id ? '?id=' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(formData(form)) });
    closeModal(); toast('Procedimento salvo.'); procedimentos();
  });
}

async function excluirProcedimento(id) {
  if (!confirm('Excluir este procedimento?')) return;
  await api(`api/procedimentos.php?id=${id}`, { method: 'DELETE' });
  toast('Procedimento excluído.'); procedimentos();
}

// ════════════════════════════════════════════════════════════════
//  DENTISTAS
// ════════════════════════════════════════════════════════════════
async function dentistas() {
  await refreshBase();
  $('content').innerHTML = `
    <div class="toolbar">
      <span></span>
      <button class="btn-primary" onclick="formDentista()">+ Cadastrar Dentista</button>
    </div>
    <div class="grid grid-2">
      ${state.dentistas.map(d => {
        const esps = d.especialidades
          .map(id => state.especialidades.find(e => e.id == id)?.nome)
          .filter(Boolean).join(', ') || 'Sem especialidade';
        return `
          <div class="card stat">
            <div class="stat-value" style="font-size:16px">${esc(d.nome)}</div>
            <div class="stat-label">${esc(esps)}</div>
            <div style="font-size:12.5px;color:#777;margin-top:10px">${esc(d.cro)} · ${fmtCpf(d.cpf)} · ${esc(d.telefone || '')}</div>
            <div style="margin-top:10px">${badge(d.status)}</div>
            <div style="margin-top:16px">
              <button class="btn-secondary btn-small" onclick="formDentista(${d.id})">Editar</button>
              <button class="btn-danger btn-small" onclick="excluirDentista(${d.id})">Excluir</button>
            </div>
          </div>`;
      }).join('')}
    </div>`;
}

function formDentista(id = null) {
  const d = id ? state.dentistas.find(x => x.id === id) : null;
  const checks = state.especialidades.map(e =>
    `<label style="display:inline-flex;gap:6px;align-items:center;margin:4px 10px 4px 0;font-size:13px">
       <input type="checkbox" name="esp" value="${e.id}" ${d?.especialidades?.includes(e.id) ? 'checked' : ''}>${esc(e.nome)}
     </label>`
  ).join('');

  openModal(id ? 'Editar Dentista' : 'Cadastrar Dentista', `
    <div class="modal-section">Dados do profissional</div>
    <div class="form-row">
      <div class="form-group"><label>Nome completo *</label><input name="nome" value="${esc(d?.nome)}" required></div>
      <div class="form-group"><label>CPF *</label><input name="cpf" value="${esc(fmtCpf(d?.cpf))}" required></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>CRO *</label><input name="cro" value="${esc(d?.cro)}" required></div>
      <div class="form-group"><label>Telefone</label><input name="telefone" value="${esc(d?.telefone)}"></div>
    </div>
    <div class="form-group"><label>Especialidades</label><div style="margin-top:6px">${checks}</div></div>
    <div class="modal-section">Usuário de acesso</div>
    <div class="form-row">
      <div class="form-group"><label>Login/e-mail ${id ? '' : '*'}</label>
        <input type="email" name="login" value="${esc(d?.usuario_login)}" ${id ? '' : 'required'}>
      </div>
      <div class="form-group"><label>Senha ${id ? '(só preencha para alterar)' : '*'}</label>
        <input type="password" name="senha" ${id ? '' : 'required'}>
      </div>
    </div>
    <div class="form-group"><label>Status</label>
      <select name="ativo">
        <option value="Ativo" ${d?.status!=='Inativo'?'selected':''}>Ativo</option>
        <option value="Inativo" ${d?.status==='Inativo'?'selected':''}>Inativo</option>
      </select>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary">Salvar</button>
    </div>
  `, async (form) => {
    const dta = formData(form);
    dta.especialidades = [...form.querySelectorAll('input[name="esp"]:checked')].map(x => Number(x.value));
    await api(`api/dentistas.php${id ? '?id=' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(dta) });
    closeModal(); toast('Dentista salvo.'); dentistas();
  });
}

async function excluirDentista(id) {
  if (!confirm('Excluir este dentista? Se tiver atendimentos vinculados o sistema vai bloquear.')) return;
  await api(`api/dentistas.php?id=${id}`, { method: 'DELETE' });
  toast('Dentista removido.'); dentistas();
}

// ════════════════════════════════════════════════════════════════
//  USUÁRIOS
// ════════════════════════════════════════════════════════════════
async function usuarios() {
  const res = await api('api/usuarios.php');
  state.usuarios = res.data;
  state.perfis   = res.perfis;
  $('content').innerHTML = `
    <div class="toolbar">
      <span></span>
      <button class="btn-primary" onclick="formUsuario()">+ Novo Usuário</button>
    </div>
    <div class="card">
      <div class="section-header"><span class="section-title">Usuários do Sistema</span></div>
      <table>
        <thead><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>Dentista vinculado</th><th>Status</th><th>Ações</th></tr></thead>
        <tbody>
          ${state.usuarios.map(u => `
            <tr>
              <td><strong>${esc(u.nome)}</strong></td>
              <td>${esc(u.login)}</td>
              <td>${esc(u.perfil_nome)}</td>
              <td>${esc(u.dentista_nome || '—')}</td>
              <td>${badge(u.status)}</td>
              <td>
                <button class="btn-secondary btn-small" onclick="formUsuario(${u.id})">Editar</button>
                <button class="btn-danger btn-small" onclick="excluirUsuario(${u.id})">Excluir</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function formUsuario(id = null) {
  const u = id ? state.usuarios.find(x => x.id === id) : null;
  openModal(id ? 'Editar Usuário' : 'Novo Usuário', `
    <div class="form-group"><label>Nome *</label><input name="nome" value="${esc(u?.nome)}" required></div>
    <div class="form-group"><label>Login/e-mail *</label><input type="email" name="login" value="${esc(u?.login)}" required></div>
    <div class="form-group"><label>Senha ${id ? '(só preencha para alterar)' : '*'}</label>
      <input type="password" name="senha" ${id ? '' : 'required'}>
    </div>
    <div class="form-group"><label>Perfil *</label>
      <select name="id_perfil" required>
        ${options(state.perfis, u?.id_perfil, 'id_perfil', 'nome')}
      </select>
    </div>
    <div class="form-group"><label>Status</label>
      <select name="ativo">
        <option value="Ativo" ${u?.status!=='Inativo'?'selected':''}>Ativo</option>
        <option value="Inativo" ${u?.status==='Inativo'?'selected':''}>Inativo</option>
      </select>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary">Salvar</button>
    </div>
  `, async (form) => {
    await api(`api/usuarios.php${id ? '?id=' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(formData(form)) });
    closeModal(); toast('Usuário salvo.'); usuarios();
  });
}

async function excluirUsuario(id) {
  if (!confirm('Excluir este usuário?')) return;
  await api(`api/usuarios.php?id=${id}`, { method: 'DELETE' });
  toast('Usuário excluído.'); usuarios();
}

// ════════════════════════════════════════════════════════════════
//  RELATÓRIOS
// ════════════════════════════════════════════════════════════════
async function relatorios() {
  await refreshBase();
  const [usuariosRes, agsRes] = await Promise.all([
    api('api/usuarios.php'),
    api('api/agendamentos.php'),
  ]);

  const totalPorStatus = {};
  agsRes.data.forEach(a => {
    totalPorStatus[a.status] = (totalPorStatus[a.status] || 0) + 1;
  });

  $('content').innerHTML = `
    <!-- Estatísticas -->
    <div class="grid grid-3" style="margin-bottom:18px">
      <div class="card stat"><div class="stat-value">${state.pacientes.length}</div><div class="stat-label">Pacientes cadastrados</div></div>
      <div class="card stat"><div class="stat-value">${state.dentistas.length}</div><div class="stat-label">Dentistas cadastrados</div></div>
      <div class="card stat"><div class="stat-value">${agsRes.data.length}</div><div class="stat-label">Consultas registradas</div></div>
      <div class="card stat"><div class="stat-value">${state.especialidades.length}</div><div class="stat-label">Especialidades</div></div>
      <div class="card stat"><div class="stat-value">${state.procedimentos.length}</div><div class="stat-label">Tipos de procedimento</div></div>
      <div class="card stat"><div class="stat-value">${usuariosRes.data.length}</div><div class="stat-label">Usuários do sistema</div></div>
    </div>

    <!-- Exportações -->
    <div class="card" style="margin-bottom:18px">
      <div class="section-header"><span class="section-title">Exportar Relatórios em PDF</span></div>

      <div class="relatorio-export-row">
        <span style="font-weight:700;color:#2c2c2c">Relatório de Pacientes</span>
        <span style="font-size:12px;color:#999;flex:1">Lista completa de pacientes cadastrados no sistema.</span>
        <button class="btn-primary" onclick="exportarPacientesPDF()">⬇ Exportar PDF</button>
      </div>

      <div class="relatorio-export-row">
        <span style="font-weight:700;color:#2c2c2c">Relatório de Consultas</span>
        <label>De</label>
        <input type="date" id="rel-data-ini" value="${new Date(new Date().setDate(1)).toISOString().split('T')[0]}">
        <label>Até</label>
        <input type="date" id="rel-data-fim" value="${new Date().toISOString().split('T')[0]}">
        <button class="btn-primary" onclick="exportarAgendamentosPDF()">⬇ Exportar PDF</button>
      </div>

      <div class="relatorio-export-row">
        <span style="font-weight:700;color:#2c2c2c">Relatório de Dentistas</span>
        <span style="font-size:12px;color:#999;flex:1">Profissionais cadastrados com especialidades.</span>
        <button class="btn-primary" onclick="exportarDentistasPDF()">⬇ Exportar PDF</button>
      </div>
    </div>

    <!-- Consultas por status -->
    <div class="card">
      <div class="section-header"><span class="section-title">Consultas por Status</span></div>
      <table>
        <thead><tr><th>Status</th><th>Quantidade</th></tr></thead>
        <tbody>
          ${Object.entries(totalPorStatus).map(([s, n]) =>
            `<tr><td>${badge(s)}</td><td><strong>${n}</strong></td></tr>`).join('') || '<tr><td colspan="2" class="empty">Sem dados.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

// ── PDF helpers ───────────────────────────────────────────────

function pdfBase(titulo, corpo) {
  const now = new Date().toLocaleString('pt-BR');
  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8"/>
  <title>${titulo}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:Arial,sans-serif;font-size:12.5px;color:#222;padding:30px}
    .header{display:flex;align-items:center;gap:14px;border-bottom:2px solid #2a7fa3;padding-bottom:14px;margin-bottom:20px}
    .logo{font-size:19px;font-weight:700;color:#2a7fa3}.logo span{color:#4db8c8}
    .meta{font-size:11px;color:#888;margin-top:2px}
    h2{font-size:14px;font-weight:700;margin:16px 0 10px;color:#2a7fa3}
    table{width:100%;border-collapse:collapse;margin-bottom:14px}
    th{font-size:10.5px;color:#999;text-align:left;padding:8px 10px;background:#f5f5f5;text-transform:uppercase}
    td{font-size:12px;padding:8px 10px;border-top:1px solid #f0f0f0}
    .badge{font-size:11px;font-weight:700;padding:2px 8px;border-radius:12px;display:inline-block}
    .badge-ativo,.badge-confirmado,.badge-realizado{background:#eaf5ea;color:#3aa36b}
    .badge-inativo{background:#f5f5f5;color:#999}
    .badge-pendente{background:#fff8e6;color:#c8860a}
    .badge-cancelado,.badge-falta{background:#fdecea;color:#c0392b}
    @media print{body{padding:14px}}
  </style>
</head>
<body>
  <div class="header">
    <div><div class="logo">Oral<span>Care</span></div><div class="meta">Clínica Odontológica</div></div>
    <div style="margin-left:auto;text-align:right">
      <div style="font-size:13px;font-weight:700">${titulo}</div>
      <div class="meta">Gerado em ${now}</div>
    </div>
  </div>
  ${corpo}
  <script>window.onload=()=>window.print()<\/script>
</body>
</html>`);
  w.document.close();
}

function exportarPacientesPDF() {
  const corpo = `
    <table>
      <thead><tr><th>Nome</th><th>CPF</th><th>Nascimento</th><th>Telefone</th><th>Cidade</th><th>Status</th></tr></thead>
      <tbody>
        ${state.pacientes.map(p => `
          <tr>
            <td><strong>${esc(p.nome)}</strong></td>
            <td>${fmtCpf(p.cpf)}</td>
            <td>${fmtDate(p.data_nascimento)}</td>
            <td>${esc(p.telefone || '—')}</td>
            <td>${esc(p.endereco?.cidade || '—')}</td>
            <td><span class="badge badge-${(p.status||'').toLowerCase()}">${esc(p.status)}</span></td>
          </tr>`).join('') || '<tr><td colspan="6">Nenhum paciente.</td></tr>'}
      </tbody>
    </table>
    <p style="font-size:11px;color:#aaa;margin-top:8px">Total: ${state.pacientes.length} paciente(s)</p>`;
  pdfBase('Relatório de Pacientes', corpo);
}

async function exportarAgendamentosPDF() {
  const ini = $('rel-data-ini')?.value || '';
  const fim = $('rel-data-fim')?.value || '';
  const res  = await api('api/agendamentos.php');
  let ags = res.data;
  if (ini) ags = ags.filter(a => a.data >= ini);
  if (fim) ags = ags.filter(a => a.data <= fim);

  const periodo = ini && fim ? ` (${fmtDate(ini)} a ${fmtDate(fim)})` : '';
  const corpo = `
    <table>
      <thead><tr><th>Data</th><th>Hora</th><th>Paciente</th><th>Dentista</th><th>Procedimento</th><th>Duração</th><th>Status</th></tr></thead>
      <tbody>
        ${ags.map(a => `
          <tr>
            <td>${fmtDate(a.data)}</td>
            <td>${esc(a.hora)}</td>
            <td>${esc(a.paciente_nome)}</td>
            <td>${esc(a.dentista_nome)}</td>
            <td>${esc(a.procedimento_nome || '—')}</td>
            <td>${a.duracao} min</td>
            <td><span class="badge badge-${(a.status||'').toLowerCase()}">${esc(a.status)}</span></td>
          </tr>`).join('') || '<tr><td colspan="7">Nenhuma consulta no período.</td></tr>'}
      </tbody>
    </table>
    <p style="font-size:11px;color:#aaa;margin-top:8px">Total: ${ags.length} consulta(s)${periodo}</p>`;
  pdfBase('Relatório de Consultas', corpo);
}

function exportarDentistasPDF() {
  const corpo = `
    <table>
      <thead><tr><th>Nome</th><th>CRO</th><th>CPF</th><th>Telefone</th><th>Especialidades</th><th>Status</th></tr></thead>
      <tbody>
        ${state.dentistas.map(d => {
          const esps = d.especialidades
            .map(id => state.especialidades.find(e => e.id == id)?.nome)
            .filter(Boolean).join(', ') || '—';
          return `
            <tr>
              <td><strong>${esc(d.nome)}</strong></td>
              <td>${esc(d.cro)}</td>
              <td>${fmtCpf(d.cpf)}</td>
              <td>${esc(d.telefone || '—')}</td>
              <td>${esc(esps)}</td>
              <td><span class="badge badge-${(d.status||'').toLowerCase()}">${esc(d.status)}</span></td>
            </tr>`;
        }).join('') || '<tr><td colspan="6">Nenhum dentista.</td></tr>'}
      </tbody>
    </table>
    <p style="font-size:11px;color:#aaa;margin-top:8px">Total: ${state.dentistas.length} dentista(s)</p>`;
  pdfBase('Relatório de Dentistas', corpo);
}

// ── Filtro de tabela ──────────────────────────────────────────
function filtrarTabela(tableId, value) {
  const q = value.toLowerCase();
  document.querySelectorAll(`#${tableId} tbody tr`).forEach(tr =>
    tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none');
}


// ── Init ──────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  try {
    await loadSession();
    navigate('pacientes');
  } catch (error) {
    if (!location.href.endsWith('login.html')) toast(error.message);
  }
});