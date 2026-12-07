const icons = {
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 6.2A8 8 0 0 1 19.7 10M4.3 14A8 8 0 0 0 18 17.8"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3V7Z"/>',
  git: '<path d="m5 5 14 14M13 7l4 4"/><path d="M8 8v8"/><circle cx="5" cy="5" r="2"/><circle cx="8" cy="18" r="2"/><circle cx="19" cy="19" r="2"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  deploy: '<path d="m12 3 8 5v8l-8 5-8-5V8l8-5Z"/><path d="m4 8 8 5 8-5M12 13v8M8 5l8 5"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  file: '<path d="M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 12h8M8 16h6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
};
const $ = selector => document.querySelector(selector);
const svg = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.file}</svg>`;
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const state = { data: null, view: 'library', filter: 'all', search: '', source: 'local', preview: null };
let toastTimer;
let previewRequest = 0;

function fillIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = svg(element.dataset.icon); });
}

async function api(path, method = 'GET', data) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(data || {}),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '操作失败');
  return result;
}

function toast(message, error = false) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.toggle('error', error);
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { element.hidden = true; }, error ? 7000 : 3500);
}

async function busy(button, work, label = '处理中…') {
  const previous = button.innerHTML;
  button.disabled = true;
  button.textContent = label;
  try { return await work(); }
  finally { button.disabled = false; button.innerHTML = previous; }
}

async function refresh() {
  state.data = await api('/state');
  render();
}

function render() {
  const { skills, agents, dataDir } = state.data;
  const agent = agents.find(item => item.id === state.view);
  const title = agent ? agent.name : '技能库';
  $('#page-title').textContent = title;
  $('#page-description').textContent = agent ? agent.path : '集中管理技能，按需部署到你的 Agent。';
  $('#page-description').classList.toggle('directory-description', !!agent);
  $('#breadcrumb').textContent = `工作空间 / ${title}`;
  $('#storage-path').textContent = dataDir;
  const deployments = skills.reduce((sum, skill) => sum + skill.deployments.length, 0);
  $('#stats').innerHTML = [
    [skills.length, '库内技能', 'layers'],
    [agents.filter(item => item.detected).length, '已发现 Agent', 'grid'],
    [deployments, '已部署链接', 'deploy'],
  ].map(([count, label, icon]) => `<div class="stat"><span class="stat-icon">${svg(icon)}</span><div><strong>${count}</strong><span>${label}</span></div></div>`).join('');
  $('#navigation').innerHTML = `<button class="nav-item ${!agent ? 'active' : ''}" data-view="library">${svg('grid')}<span>技能库</span><span class="nav-count">${skills.length}</span></button><div class="nav-heading">AGENTS</div>${agents.map(item => `<button class="nav-item ${state.view === item.id ? 'active' : ''}" data-view="${item.id}"><span class="agent-icon ${item.id}">${item.icon}</span><span>${escape(item.name)}</span><span class="nav-count">${item.skills.length}</span></button>`).join('')}`;
  const filters = agent ? [['all', '全部技能'], ['managed', '已纳入技能库'], ['external', '现有技能']] : [['all', '全部技能'], ['deployed', '已部署'], ['unused', '未部署']];
  $('#filters').innerHTML = filters.map(([key, label]) => `<button class="tab ${state.filter === key ? 'selected' : ''}" data-filter="${key}">${label}</button>`).join('');
  renderCards();
}

function renderCards() {
  if (!state.data) return;
  const agent = state.data.agents.find(item => item.id === state.view);
  let items = agent ? agent.skills : state.data.skills;
  if (agent) {
    if (state.filter === 'managed') items = items.filter(item => item.managedId);
    if (state.filter === 'external') items = items.filter(item => !item.managedId);
  } else {
    if (state.filter === 'deployed') items = items.filter(item => item.deployments.length);
    if (state.filter === 'unused') items = items.filter(item => !item.deployments.length);
  }
  const query = state.search.toLocaleLowerCase();
  items = items.filter(item => `${item.name} ${item.description}`.toLocaleLowerCase().includes(query));
  $('#result-count').textContent = `${items.length} 个技能${agent ? ` · ${agent.name}` : ''}`;
  if (!items.length) {
    const empty = state.search ? ['没有匹配的技能', '试试其他关键词。'] : agent ? ['这个 Agent 中还没有技能', '从技能库中选择一个技能，部署到这里。'] : ['让技能有个自己的家', '导入已有技能，或从 Git 仓库中挑选。'];
    $('#skills').innerHTML = `<div class="empty-state"><span class="empty-icon">${svg(state.search ? 'search' : 'layers')}</span><h2>${empty[0]}</h2><p>${empty[1]}</p>${!state.search ? `<button class="button secondary" data-empty-action="${agent ? 'library' : 'add'}">${svg(agent ? 'arrow' : 'plus')}${agent ? '前往技能库' : '添加第一个技能'}</button>` : ''}</div>`;
    return;
  }
  $('#skills').innerHTML = items.map((item, index) => {
    const source = agent ? (item.managedId ? '技能库' : '现有技能') : (item.source.kind === 'git' ? 'Git' : '本地');
    const foot = agent ? `<span class="skill-path">${escape(item.relativePath)}</span>` : `<div class="deployed-agents">${item.deployments.length ? item.deployments.map(id => { const target = state.data.agents.find(a => a.id === id); return `<span class="mini-agent ${id}" title="${escape(target.name)}">${target.icon}</span>`; }).join('') : '<span class="not-deployed">尚未部署</span>'}</div>`;
    return `<button class="skill-card" data-card-index="${index}" data-card-id="${escape(agent ? item.relativePath : item.id)}"><div class="card-top"><span class="skill-icon">${svg(agent ? 'file' : item.source.kind === 'git' ? 'git' : 'folder')}</span><span class="source-badge ${item.managedId ? 'managed' : ''}">${escape(source)}</span></div><h2>${escape(item.name)}</h2><p>${escape(item.description || '打开查看 SKILL.md 和部署状态。')}</p><div class="card-bottom">${foot}<span class="card-arrow">${svg('arrow')}</span></div></button>`;
  }).join('');
}

function setView(view) {
  state.view = view;
  state.filter = 'all';
  state.search = '';
  $('#search').value = '';
  render();
}

async function openDetail(id, agentId) {
  $('#detail-content').innerHTML = '<div class="detail-loading">正在读取技能文档…</div>';
  if (!$('#detail-dialog').open) $('#detail-dialog').showModal();
  const skill = agentId ? await api(`/agents/${agentId}/document?path=${encodeURIComponent(id)}`) : await api(`/skills/${id}/document`);
  const agentEntry = agentId ? state.data.agents.find(item => item.id === agentId).skills.find(item => item.relativePath === id) : null;
  const managed = state.data.skills.find(item => item.id === (agentId ? agentEntry?.managedId : id));
  const targets = managed ? `<section class="detail-section"><h3>部署到 Agent</h3><p class="field-help">部署为软链接，技能更新会同时生效。</p><div class="deployment-list">${state.data.agents.map(agent => `<div class="deployment-row"><span class="agent-icon ${agent.id}">${agent.icon}</span><span><strong>${escape(agent.name)}</strong><small>${escape(agent.path)}</small></span><button class="toggle ${managed.deployments.includes(agent.id) ? 'on' : ''}" role="switch" aria-checked="${managed.deployments.includes(agent.id)}" aria-label="部署到 ${escape(agent.name)}" data-deploy="${agent.id}" data-skill="${managed.id}"><span></span></button></div>`).join('')}</div></section>` : `<section class="detail-section"><h3>纳入技能库</h3><p class="field-help">将这份技能复制到技能库，以便统一部署和更新。现有文件保持原样。</p><button class="button primary" id="adopt-button" data-path="${escape(skill.path)}">${svg('plus')}导入技能库</button></section>`;
  $('#detail-content').innerHTML = `<div class="detail-header"><span class="skill-icon">${svg('file')}</span><button class="icon-button" data-close="detail-dialog" aria-label="关闭">${svg('close')}</button></div><div class="detail-heading"><h2>${escape(skill.name)}</h2><p>${escape(skill.description)}</p></div><div class="detail-columns"><div class="document-column"><div class="document-label">${svg('file')}SKILL.md</div><pre class="skill-document">${escape(skill.markdown)}</pre></div><aside class="detail-aside">${targets}<section class="detail-section"><h3>来源</h3><code class="source-location">${escape(managed ? managed.source.kind === 'git' ? `${managed.source.url}\n${managed.source.relativePath}` : managed.source.path : skill.path)}</code>${managed ? `<button class="button secondary full-width" id="update-button" data-skill="${managed.id}">${svg('refresh')}从来源更新</button><p class="field-help">重新复制本地来源，或拉取 Git 默认分支的最新内容。</p>` : ''}</section>${managed ? `<section class="detail-section danger-section"><button class="text-danger" id="delete-button" data-skill="${managed.id}">${svg('trash')}从技能库删除</button></section>` : ''}</aside></div>`;
}

async function releasePreview() {
  previewRequest++;
  const preview = state.preview;
  state.preview = null;
  if (preview) await api(`/previews/${preview.id}`, 'DELETE').catch(() => {});
}

async function openAdd(reference = '') {
  await releasePreview();
  state.source = 'local';
  $('#preview-results').hidden = true;
  $('#add-error').hidden = true;
  $('#source-reference').value = reference;
  setSource('local');
  $('#add-dialog').showModal();
}

function setSource(source) {
  state.source = source;
  document.querySelectorAll('[data-source]').forEach(button => button.classList.toggle('selected', button.dataset.source === source));
  $('#source-label').textContent = source === 'local' ? '目录路径' : '仓库地址';
  $('#source-reference').placeholder = source === 'local' ? '例如 ~/.codex/skills 或某个技能目录' : '例如 owner/repo 或 https://github.com/owner/repo.git';
  $('#source-help').textContent = source === 'local' ? '可以选择单个技能，也可以扫描包含多个技能的目录。' : '读取默认分支，随后选择要导入的技能。Git 下载可能需要一些时间。';
}

function addError(error) {
  $('#add-error').textContent = error.message;
  $('#add-error').hidden = false;
}

async function confirmRemove(skill) {
  const dialog = $('#confirm-dialog');
  $('#confirm-title').textContent = `删除 ${skill.name}？`;
  $('#confirm-description').textContent = '删除技能库中的副本和记录。来源目录保持原样；请先移除所有部署。';
  dialog.returnValue = 'cancel';
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true }));
}

$('#navigation').addEventListener('click', event => {
  const button = event.target.closest('[data-view]');
  if (button) setView(button.dataset.view);
});
$('#filters').addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (button) { state.filter = button.dataset.filter; render(); }
});
$('#search').addEventListener('input', event => { state.search = event.target.value; renderCards(); });
$('#skills').addEventListener('click', async event => {
  const empty = event.target.closest('[data-empty-action]');
  if (empty) { if (empty.dataset.emptyAction === 'library') setView('library'); else await openAdd(); return; }
  const card = event.target.closest('[data-card-id]');
  if (!card) return;
  try { await openDetail(card.dataset.cardId, state.view === 'library' ? null : state.view); }
  catch (error) { $('#detail-dialog').close(); toast(error.message, true); }
});
$('#add-button').addEventListener('click', () => openAdd().catch(error => toast(error.message, true)));
$('#refresh-button').addEventListener('click', event => busy(event.currentTarget, refresh, '…').catch(error => toast(error.message, true)));
$('#about-button').addEventListener('click', () => $('#about-dialog').showModal());
document.addEventListener('click', event => {
  const close = event.target.closest('[data-close]');
  if (close) $(`#${close.dataset.close}`).close();
});
document.querySelectorAll('[data-source]').forEach(button => button.addEventListener('click', async () => {
  await releasePreview();
  $('#preview-results').hidden = true;
  $('#add-error').hidden = true;
  $('#source-reference').value = '';
  setSource(button.dataset.source);
}));
$('#source-reference').addEventListener('input', () => {
  $('#preview-results').hidden = true;
  $('#add-error').hidden = true;
  releasePreview();
});
$('#add-dialog').addEventListener('close', releasePreview);
$('#add-form').addEventListener('submit', async event => {
  event.preventDefault();
  $('#add-error').hidden = true;
  $('#preview-results').hidden = true;
  let generation;
  try {
    await busy($('#preview-button'), async () => {
      await releasePreview();
      generation = previewRequest;
      const preview = await api('/preview', 'POST', { kind: state.source, reference: $('#source-reference').value });
      if (generation !== previewRequest || !$('#add-dialog').open) {
        await api(`/previews/${preview.id}`, 'DELETE');
        return;
      }
      state.preview = preview;
      $('#preview-count').textContent = `找到 ${state.preview.skills.length} 个技能`;
      $('#select-all').checked = true;
      $('#preview-list').innerHTML = state.preview.skills.map(item => `<label class="preview-item"><input type="checkbox" name="skill-path" value="${escape(item.relativePath)}" checked><span><strong>${escape(item.name)}</strong><small>${escape(item.relativePath)}</small><p>${escape(item.description)}</p></span></label>`).join('');
      $('#preview-results').hidden = false;
    }, '正在查找…');
  } catch (error) { if (generation === previewRequest && $('#add-dialog').open) addError(error); }
});
$('#select-all').addEventListener('change', event => document.querySelectorAll('[name="skill-path"]').forEach(input => { input.checked = event.target.checked; }));
$('#install-button').addEventListener('click', async () => {
  if (!state.preview) return;
  const paths = [...document.querySelectorAll('[name="skill-path"]:checked')].map(input => input.value);
  if (!paths.length) { addError(new Error('请选择要导入的技能。')); return; }
  try {
    await busy($('#install-button'), async () => {
      await api('/install', 'POST', { previewId: state.preview.id, paths });
      state.preview = null;
      $('#add-dialog').close();
      state.view = 'library';
      state.filter = 'all';
      state.search = '';
      $('#search').value = '';
      await refresh();
      toast(`已导入 ${paths.length} 个技能`);
    }, '正在导入…');
  } catch (error) { addError(error); }
});
$('#detail-content').addEventListener('click', async event => {
  const toggle = event.target.closest('[data-deploy]');
  const update = event.target.closest('#update-button');
  const remove = event.target.closest('#delete-button');
  const adopt = event.target.closest('#adopt-button');
  try {
    if (toggle) {
      toggle.disabled = true;
      const action = toggle.getAttribute('aria-checked') === 'true' ? 'undeploy' : 'deploy';
      try {
        await api(`/skills/${toggle.dataset.skill}/${action}`, 'POST', { agentId: toggle.dataset.deploy });
        await refresh();
        await openDetail(toggle.dataset.skill);
        toast(action === 'deploy' ? '已部署到 Agent' : '已移除部署');
      } finally { toggle.disabled = false; }
    }
    if (update) await busy(update, async () => {
      await api(`/skills/${update.dataset.skill}/update`, 'POST');
      await refresh();
      await openDetail(update.dataset.skill);
      toast('已从来源更新');
    }, '正在更新…');
    if (remove) {
      const skill = state.data.skills.find(item => item.id === remove.dataset.skill);
      if (await confirmRemove(skill)) await busy(remove, async () => {
        await api(`/skills/${skill.id}`, 'DELETE');
        $('#detail-dialog').close();
        await refresh();
        toast('已从技能库删除');
      });
    }
    if (adopt) { $('#detail-dialog').close(); await openAdd(adopt.dataset.path); $('#add-form').requestSubmit(); }
  } catch (error) { toast(error.message, true); }
});
document.addEventListener('keydown', event => {
  if (event.key === '/' && !document.querySelector('dialog[open]') && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    event.preventDefault(); $('#search').focus();
  }
});

fillIcons();
refresh().catch(error => {
  $('#result-count').textContent = '无法读取工作空间';
  $('#skills').innerHTML = `<div class="empty-state"><h2>连接失败</h2><p>${escape(error.message)}</p><button class="button secondary" data-retry>重新连接</button></div>`;
  $('[data-retry]').addEventListener('click', () => refresh().catch(error => toast(error.message, true)));
});
