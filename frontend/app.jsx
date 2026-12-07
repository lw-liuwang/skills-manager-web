import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Callout, Card, IconButton, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Tabs, TabsList, TabsTrigger, Tag, ThemeProvider, configureStyles, createTheme } from '@openuidev/react-components';
import { api } from './api.js';
import { AgentAvatar, Dialog, Icon } from './components.jsx';
import { AddSkill } from './add-skill.jsx';
import { SkillDetail } from './skill-detail.jsx';
import { GroupsPage } from './groups.jsx';
import './style.css';

configureStyles({ layer: 'openui' });
const font = 'Inter, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
const theme = createTheme({
  background: '#f7f8fa', foreground: '#ffffff', textNeutralPrimary: '#202127',
  interactiveAccentDefault: '#202127', interactiveAccentHover: '#3c3d45', interactiveAccentPressed: '#101115',
  textBrand: '#202127', borderAccentSelected: '#202127', borderAccentEmphasis: '#202127',
  fontBody: font, fontHeading: font, fontLabel: font, fontNumbers: font,
  textBodyDefault: `400 14px/1.6 ${font}`, textBodySm: `400 13px/1.6 ${font}`,
  textLabelDefault: `500 13px/1.4 ${font}`, textLabelSm: `500 12px/1.4 ${font}`,
});

function SkillCard({ skill, agent, agents, onOpen }) {
  const source = agent ? (skill.managedId ? '技能库' : '现有技能') : skill.source.kind === 'git' ? 'Git 仓库' : '本地目录';
  return <Card width="full" className="skill-card">
    <button className="card-content" aria-label={`查看 ${skill.name}`} onClick={onOpen}>
      <div className="card-top"><span className={`skill-glyph ${!agent && skill.source.kind === 'git' ? 'git-source' : ''}`}><Icon name={!agent && skill.source.kind === 'git' ? 'git' : 'file'}/></span><Tag text={source} size="sm" variant={skill.managedId ? 'success' : 'neutral'}/></div>
      <h2>{skill.name}</h2><p>{skill.description || '打开查看技能文档和部署状态。'}</p>
      <div className="card-bottom">{agent ? <code>{skill.relativePath}</code> : <div className="card-agents">{skill.deployments.length ? skill.deployments.map(id => <AgentAvatar key={id} agent={agents.find(item => item.id === id)} small/>) : <span>尚未部署</span>}</div>}<Icon name="arrow"/></div>
    </button>
  </Card>;
}

function App() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [view, setView] = useState('library');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [add, setAdd] = useState(null);
  const [detail, setDetail] = useState(null);
  const [settings, setSettings] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState(null);
  const search = useRef(null);
  const refresh = useCallback(async () => {
    const snapshot = await api('/state');
    setData(snapshot);
    setLoadError('');
    return snapshot;
  }, []);

  useEffect(() => { refresh().catch(error => setLoadError(error.message)); }, [refresh]);
  useEffect(() => {
    if (data && !['library', 'groups'].includes(view) && !data.agents.some(agent => agent.id === view && agent.detected)) {
      setView('library');
      setFilter('all');
      setQuery('');
    }
  }, [data, view]);
  useEffect(() => {
    if (data && !['all', 'ungrouped'].includes(groupFilter) && !(data.groups || []).some(group => group.id === groupFilter)) setGroupFilter('all');
  }, [data, groupFilter]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.error ? 7000 : 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    function onKey(event) {
      if (event.key === '/' && !document.querySelector('dialog[open]') && !event.target.matches('input, textarea, [contenteditable]')) {
        event.preventDefault();
        search.current?.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const notify = (message, error = false) => setNotice({ message, error });
  const agents = data?.agents || [];
  const workspaces = agents.filter(agent => agent.detected);
  const library = data?.skills || [];
  const groups = data?.groups || [];
  const groupView = view === 'groups';
  const agent = workspaces.find(item => item.id === view);
  let items = agent ? agent.skills : library;
  if (filter === 'managed') items = items.filter(item => item.managedId);
  if (filter === 'external') items = items.filter(item => !item.managedId);
  if (filter === 'deployed') items = items.filter(item => item.deployments.length);
  if (filter === 'unused') items = items.filter(item => !item.deployments.length);
  if (!agent && groupFilter === 'ungrouped') items = items.filter(item => !groups.some(group => group.steps.some(step => step.skillId === item.id)));
  else if (!agent && groupFilter !== 'all') {
    const selected = groups.find(group => group.id === groupFilter);
    if (selected) items = items.filter(item => selected.steps.some(step => step.skillId === item.id));
  }
  items = items.filter(item => `${item.name} ${item.description}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const filtering = !!query || filter !== 'all' || (!agent && groupFilter !== 'all');
  const filters = agent ? [['all', '全部技能'], ['managed', '已纳入技能库'], ['external', '现有技能']] : [['all', '全部技能'], ['deployed', '已部署'], ['unused', '未部署']];

  function navigate(id) {
    setView(id);
    setFilter('all');
    setQuery('');
    setGroupFilter('all');
  }
  async function handleRefresh() {
    setRefreshing(true);
    try { await refresh(); }
    catch (error) { notify(error.message, true); }
    finally { setRefreshing(false); }
  }

  return <div className="workspace">
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="Skills 首页"><span className="brand-glyph"><Icon name="layers"/></span><span>Skills<span className="brand-period">.</span></span></a>
      <nav aria-label="主导航">
        <button className={`nav-item ${view === 'library' ? 'active' : ''}`} data-view="library" aria-label="技能库" onClick={() => navigate('library')}><Icon name="grid"/><span>技能库</span><span className="nav-count">{library.length}</span></button>
        <button className={`nav-item ${groupView ? 'active' : ''}`} data-view="groups" aria-label="技能分组" onClick={() => navigate('groups')}><Icon name="sequence"/><span>技能分组</span><span className="nav-count">{groups.length}</span></button>
        {!!workspaces.length && <p className="nav-heading">Agent 工作空间</p>}
        {workspaces.map(item => <button key={item.id} className={`nav-item ${view === item.id ? 'active' : ''}`} data-view={item.id} aria-label={item.name} onClick={() => navigate(item.id)}><AgentAvatar agent={item}/><span>{item.name}</span><span className="nav-count">{item.skills.length}</span></button>)}
      </nav>
      <div className="sidebar-bottom"><span className="local-indicator"/><span>本地工作空间</span><IconButton aria-label="查看存储位置" icon={<Icon name="settings"/>} variant="tertiary" size="small" onClick={() => setSettings(true)}/></div>
    </aside>
    <main>
      <div className="topbar"><span>工作空间</span><span>/</span><strong>{groupView ? '技能分组' : agent?.name || '技能库'}</strong></div>
      <div className="page-content">
        {groupView ? <GroupsPage data={data} onRefresh={refresh} notify={notify} onBrowse={id => { navigate('library'); setGroupFilter(id); }}/> : <>
        <header className="page-heading"><div><h1>{agent?.name || '技能库'}</h1><p className={agent ? 'directory-description' : ''}>{agent ? agent.path : '为你的 Agent 整理技能，随时部署到需要的地方。'}</p></div><Button id="add-button" iconLeft={<Icon name="plus"/>} onClick={() => setAdd({ reference: '' })}>添加技能</Button></header>
        <section className="overview" aria-label="工作空间概览">
          {[[library.length, '库内技能', 'layers'], [workspaces.length, '已发现工作空间', 'grid'], [library.reduce((sum, item) => sum + item.deployments.length, 0), '已部署链接', 'deploy']].map(([number, label, icon]) => <Card key={label} width="full" className="overview-card"><div><span>{label}</span><strong>{number}</strong></div><span className="overview-icon"><Icon name={icon}/></span></Card>)}
        </section>
        <div className="toolbar">
          <Tabs id="filters" value={filter} onValueChange={setFilter}><TabsList aria-label="技能筛选">{filters.map(([value, label]) => <TabsTrigger key={value} value={value} text={label}/>)}</TabsList></Tabs>
          {!agent && !!groups.length && <Select size="sm" value={groupFilter} onValueChange={setGroupFilter}><SelectTrigger aria-label="按技能分组筛选" className="group-filter"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">全部分组</SelectItem><SelectItem value="ungrouped">未分组</SelectItem>{groups.map(group => <SelectItem key={group.id} value={group.id}>{group.name}</SelectItem>)}</SelectContent></Select>}
          <div className="search-box"><Icon name="search"/><Input ref={search} type="search" aria-label="搜索技能" placeholder="搜索技能…" value={query} onChange={event => setQuery(event.target.value)}/><kbd>/</kbd></div>
          <IconButton aria-label="刷新列表" title="刷新" icon={<Icon name="refresh" className={refreshing ? 'spinning' : ''}/>} variant="tertiary" disabled={refreshing} onClick={handleRefresh}/>
        </div>
        <div className="result-caption" aria-live="polite">{data ? `${items.length} 个技能` : '正在读取工作空间…'}</div>
        {loadError ? <Callout variant="danger" title="无法读取工作空间" description={<><span>{loadError}</span><Button variant="tertiary" onClick={handleRefresh}>重新连接</Button></>}/> : !data ? <div className="loading-state"><Icon name="refresh" className="spinning"/>正在读取技能…</div> : items.length ?
          <section className="skill-grid" aria-label="技能列表">{items.map(item => <SkillCard key={agent ? item.relativePath : item.id} skill={item} agent={agent} agents={agents} onOpen={() => setDetail({ id: agent ? item.relativePath : item.id, agentId: agent?.id })}/>)}</section> :
          <Card width="full" className="empty-state"><span className="empty-icon"><Icon name={filtering ? 'search' : 'layers'}/></span><h2>{filtering ? '没有匹配的技能' : agent ? '这个 Agent 中还没有技能' : '还没有导入技能'}</h2><p>{filtering ? '试试其他关键词、筛选条件或分组。' : agent ? '从技能库中选择技能，部署到这里。' : '从本地目录或 Git 仓库添加，开始整理你的技能。'}</p>{!filtering && <Button variant="secondary" iconLeft={<Icon name={agent ? 'arrow' : 'plus'}/>} onClick={() => agent ? navigate('library') : setAdd({ reference: '' })}>{agent ? '前往技能库' : '添加第一个技能'}</Button>}</Card>}
        </>}
      </div>
    </main>
    {add && <AddSkill initialReference={add.reference} onClose={() => setAdd(null)} onComplete={async count => { navigate('library'); await refresh(); notify(`已导入 ${count} 个技能`); }}/>}
    {detail && data && <SkillDetail selection={detail} data={data} onSelect={setDetail} onClose={() => setDetail(null)} onRefresh={refresh} notify={notify} onImport={path => { setDetail(null); setAdd({ reference: path }); }}/>}
    {settings && <Dialog id="about-dialog" title="本地工作空间" onClose={() => setSettings(false)}><p className="muted">技能和元数据保存在：</p><Card variant="sunk" width="full" className="storage-location"><code>{data?.dataDir || '正在读取…'}</code></Card><p className="field-hint">部署使用软链接。服务仅监听本机，可以通过 localhost 访问。</p><div className="about-credit">界面组件来自 <a href="https://github.com/thesysdev/openui" target="_blank" rel="noopener noreferrer">OpenUI</a></div></Dialog>}
    {notice && <div className="toast" id="toast"><Callout role="status" variant={notice.error ? 'danger' : 'success'} title={notice.message}/></div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<ThemeProvider mode="light" lightTheme={theme}><App/></ThemeProvider>);
