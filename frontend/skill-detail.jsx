import React, { useEffect, useState } from 'react';
import { Button, Callout, Card, MarkDownRenderer, SwitchItem, Tabs, TabsContent, TabsList, TabsTrigger } from '@openuidev/react-components';
import { api } from './api.js';
import { AgentAvatar, Dialog, Icon } from './components.jsx';

export function SkillDetail({ selection, data, onSelect, onClose, onRefresh, onImport, notify }) {
  const [document, setDocument] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [documentView, setDocumentView] = useState('preview');
  const [showOtherAgents, setShowOtherAgents] = useState(false);
  const detectedAgents = data.agents.filter(agent => agent.detected);
  const otherAgents = data.agents.filter(agent => !agent.detected);
  const deploymentTargets = showOtherAgents ? [...detectedAgents, ...otherAgents] : detectedAgents;
  const agentSkill = selection.agentId ? data.agents.find(agent => agent.id === selection.agentId).skills.find(skill => skill.relativePath === selection.id) : null;
  const managed = data.skills.find(skill => skill.id === (selection.agentId ? agentSkill?.managedId : selection.id));

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setDocument(null);
    const path = selection.agentId ? `/agents/${selection.agentId}/document?path=${encodeURIComponent(selection.id)}` : `/skills/${selection.id}/document`;
    api(path, { signal: controller.signal }).then(setDocument).catch(error => { if (error.name !== 'AbortError') setError(error.message); });
    return () => controller.abort();
  }, [selection.id, selection.agentId]);

  async function perform(action, agentId) {
    setBusy(action);
    setError('');
    try {
      await api(`/skills/${managed.id}/${action}`, { method: 'POST', body: { agentId } });
      await onRefresh();
      if (selection.agentId) onSelect({ id: managed.id });
      else if (action === 'update') setDocument(await api(`/skills/${managed.id}/document`));
      notify(action === 'update' ? '已从来源更新' : action === 'deploy' ? '已部署到 Agent' : '已移除部署');
    } catch (error) { setError(error.message); }
    finally { setBusy(''); }
  }

  async function remove() {
    setBusy('remove');
    setConfirm(false);
    try {
      await api(`/skills/${managed.id}`, { method: 'DELETE' });
      await onRefresh();
      onClose();
      notify('已从技能库删除');
    } catch (error) { setError(error.message); }
    finally { setBusy(''); }
  }

  return <>
    <Dialog id="detail-dialog" wide title={document?.name || '技能详情'} onClose={onClose}>
      {error && <Callout role="alert" variant="danger" title={error} className="detail-error"/>}
      {!document ? <div className="loading-state">{error ? '无法读取技能文档。' : '正在读取技能文档…'}</div> : <>
        <div className="detail-heading"><p>{document.description}</p></div>
        <div className="detail-layout">
          <section className="document-panel" aria-label="技能文档">
            <Tabs value={documentView} onValueChange={setDocumentView}>
              <div className="document-toolbar"><span><Icon name="file"/>SKILL.md</span><TabsList aria-label="文档显示方式"><TabsTrigger value="preview" text="预览"/><TabsTrigger value="source" text="原文"/></TabsList></div>
              <TabsContent value="preview"><div className="skill-document"><MarkDownRenderer textMarkdown={document.markdown.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')} options={{ skipHtml: true, disallowedElements: ['img'] }}/></div></TabsContent>
              <TabsContent value="source"><pre className="skill-document raw-document">{document.markdown}</pre></TabsContent>
            </Tabs>
          </section>
          <aside className="detail-aside">
            {managed ? <section><h3>部署到 Agent</h3><p className="field-hint">软链接会随库内技能一起更新。</p><div id="deployment-targets" className="deployment-list">{deploymentTargets.map(agent => <div key={agent.id} className="deployment-row"><AgentAvatar agent={agent}/><span className="deployment-label"><strong>{agent.name}</strong><small title={agent.path}>{agent.path}</small></span><SwitchItem aria-label={`部署到 ${agent.name}`} data-deploy={agent.id} checked={managed.deployments.includes(agent.id)} disabled={!!busy} onChange={checked => perform(checked ? 'deploy' : 'undeploy', agent.id)}/></div>)}</div>{!!otherAgents.length && <Button variant="tertiary" size="small" className="other-agents-button" aria-expanded={showOtherAgents} aria-controls="deployment-targets" onClick={() => setShowOtherAgents(value => !value)}>{showOtherAgents ? '收起其他工具' : '其他支持的工具'}</Button>}</section> : <section><h3>纳入技能库</h3><p className="field-hint">复制到技能库，统一部署和更新。现有文件保留。</p><Button iconLeft={<Icon name="plus"/>} onClick={() => onImport(document.path)}>导入技能库</Button></section>}
            <section><h3>来源</h3><Card width="full" variant="sunk" className="source-location"><code>{managed ? managed.source.kind === 'git' ? `${managed.source.url}\n${managed.source.relativePath}` : managed.source.path : document.path}</code></Card>{managed && <><Button className="update-button" variant="secondary" iconLeft={<Icon name="refresh"/>} onClick={() => perform('update')} disabled={!!busy}>{busy === 'update' ? '正在更新…' : '从来源更新'}</Button><p className="field-hint">重新复制本地来源，或拉取 Git 默认分支的最新内容。</p></>}</section>
            {managed && <section className="delete-section"><Button variant="tertiary" tone="destructive" iconLeft={<Icon name="trash"/>} disabled={!!busy} onClick={() => setConfirm(true)}>从技能库删除</Button></section>}
          </aside>
        </div>
      </>}
    </Dialog>
    {confirm && <Dialog id="confirm-dialog" title={`删除 ${managed.name}？`} onClose={() => setConfirm(false)}><p className="dialog-intro">删除技能库中的副本和记录。来源文件会保留，请先移除全部部署。</p><div className="dialog-actions"><Button variant="secondary" onClick={() => setConfirm(false)}>取消</Button><Button tone="destructive" onClick={remove}>确认删除</Button></div></Dialog>}
  </>;
}
