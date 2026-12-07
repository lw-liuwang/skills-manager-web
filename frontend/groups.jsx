import React, { useRef, useState } from 'react';
import { Button, Callout, Card, CheckBoxItem, IconButton, Input, TextArea } from '@openuidev/react-components';
import { api } from './api.js';
import { AgentAvatar, Dialog, Icon } from './components.jsx';

function groupInstructions(group, skills) {
  const lines = [`使用技能组合「${group.name}」完成当前任务。`, '按下列顺序使用技能，各步骤的条件与交接以协作说明为准。'];
  if (group.instructions) lines.push('', '协作说明：', group.instructions);
  group.steps.forEach((step, index) => {
    const skill = skills.find(item => item.id === step.skillId);
    lines.push('', `${index + 1}. 使用 $${skill.slug}`);
    if (step.note) lines.push(step.note);
  });
  lines.push('', '按当前任务已有授权执行。');
  return lines.join('\n');
}

function GroupEditor({ group, skills, onClose, onSaved }) {
  const [name, setName] = useState(group?.name || '');
  const [instructions, setInstructions] = useState(group?.instructions || '');
  const [steps, setSteps] = useState(group?.steps || []);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function select(skillId, checked) {
    setSteps(previous => checked ? [...previous, { skillId, note: '' }] : previous.filter(step => step.skillId !== skillId));
  }
  function move(index, offset) {
    setSteps(previous => {
      const next = [...previous];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const saved = await api(group ? `/groups/${group.id}` : '/groups', { method: group ? 'PUT' : 'POST', body: { name, instructions, steps } });
      await onSaved(saved);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  return <Dialog id="group-editor" wide title={group ? '编辑技能分组' : '新建技能分组'} onClose={onClose}>
    <form onSubmit={save}>
      {error && <Callout role="alert" variant="danger" title={error} className="form-error"/>}
      <label className="field-label" htmlFor="group-name">分组名称</label>
      <Input id="group-name" value={name} onChange={event => setName(event.target.value)} required maxLength={100} disabled={busy} placeholder="例如 文档质量、GitHub 贡献"/>
      <label className="field-label group-field" htmlFor="group-instructions">协作说明</label>
      <TextArea id="group-instructions" rows={3} value={instructions} onChange={event => setInstructions(event.target.value)} maxLength={10000} disabled={busy} placeholder="这组技能完成什么任务，前后如何交接"/>
      <div className="group-editor-layout">
        <section aria-label="选择组内技能"><h3>选择技能</h3><Input type="search" aria-label="查找组内技能" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索技能…"/>
          <div className="group-pick-list">{skills.filter(skill => `${skill.name} ${skill.description}`.toLowerCase().includes(query.toLowerCase())).map(skill => <CheckBoxItem key={skill.id} aria-label={`加入 ${skill.name}`} label={skill.name} checked={steps.some(step => step.skillId === skill.id)} disabled={busy} onChange={checked => select(skill.id, checked)}/>)}</div>
          {!skills.length && <p className="muted">先从技能库导入技能，再加入分组。</p>}
        </section>
        <section aria-label="执行顺序"><h3>执行顺序 <span className="muted">{steps.length} 个技能</span></h3>
          {!steps.length && <p className="muted">从左侧选择技能，再调整顺序和交接说明。</p>}
          <ol className="group-steps">{steps.map((step, index) => {
            const skill = skills.find(item => item.id === step.skillId);
            return <li key={step.skillId} className="group-edit-step"><div className="group-step-heading"><span className="step-number">{index + 1}</span><strong>{skill.name}</strong><div className="step-actions">
              <IconButton type="button" variant="tertiary" size="small" aria-label={`上移 ${skill.name}`} icon={<Icon name="up"/>} disabled={busy || index === 0} onClick={() => move(index, -1)}/>
              <IconButton type="button" variant="tertiary" size="small" aria-label={`下移 ${skill.name}`} icon={<Icon name="down"/>} disabled={busy || index === steps.length - 1} onClick={() => move(index, 1)}/>
              <IconButton type="button" variant="tertiary" size="small" aria-label={`移出 ${skill.name}`} icon={<Icon name="close"/>} disabled={busy} onClick={() => select(skill.id, false)}/>
            </div></div><TextArea aria-label={`${skill.name} 的协作说明`} rows={2} value={step.note} maxLength={2000} disabled={busy} placeholder="这一步负责什么，向下一步提供什么" onChange={event => setSteps(previous => previous.map(item => item.skillId === skill.id ? { ...item, note: event.target.value } : item))}/></li>;
          })}</ol>
        </section>
      </div>
      <div className="dialog-actions"><Button variant="secondary" type="button" onClick={onClose} disabled={busy}>取消</Button><Button type="submit" disabled={busy}>{busy ? '正在保存…' : '保存分组'}</Button></div>
    </form>
  </Dialog>;
}

function GroupDetail({ group, data, onClose, onEdit, onRefresh, onBrowse, notify, onExport }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [showOthers, setShowOthers] = useState(false);
  const instructions = groupInstructions(group, data.skills);
  const targets = data.agents.filter(agent => showOthers || agent.detected);

  async function deploy(action, agent) {
    setBusy(agent.id);
    setError('');
    setConfirm(null);
    try {
      const result = await api(`/groups/${group.id}/${action}`, { method: 'POST', body: { agentId: agent.id } });
      await onRefresh();
      notify(action === 'deploy' ? `已向 ${agent.name} 部署 ${result.changed} 个技能` : `已从 ${agent.name} 移除 ${result.changed} 个技能`);
    } catch (error) { setError(error.message); }
    finally { setBusy(''); }
  }
  async function remove() {
    setBusy('remove');
    setConfirm(null);
    try {
      await api(`/groups/${group.id}`, { method: 'DELETE' });
      await onRefresh();
      onClose();
      notify('已删除分组，技能和部署保留');
    } catch (error) { setError(error.message); }
    finally { setBusy(''); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(instructions); notify('已复制组合指令'); }
    catch { setError('复制未完成，可以在下方选中使用指令后复制。'); }
  }

  return <>
    <Dialog id="group-detail" wide title={group.name} onClose={onClose}>
      {error && <Callout role="alert" variant="danger" title={error} className="form-error"/>}
      <div className="group-detail-actions"><Button variant="secondary" size="small" onClick={onEdit} disabled={!!busy}>编辑分组</Button><Button variant="tertiary" size="small" onClick={onBrowse}>查看组内技能</Button><Button variant="tertiary" size="small" onClick={onExport}>导出分组</Button></div>
      {group.instructions && <p className="group-instructions">{group.instructions}</p>}
      <div className="group-detail-layout"><section>
        <h3>执行顺序</h3>
        {!group.steps.length && <p className="muted">分组里还没有技能，编辑分组后即可添加。</p>}
        <ol className="group-steps">{group.steps.map((step, index) => {
          const skill = data.skills.find(item => item.id === step.skillId);
          return <li key={step.skillId}><div className="group-step-heading"><span className="step-number">{index + 1}</span><strong>{skill.name}</strong></div>{step.note && <p>{step.note}</p>}</li>;
        })}</ol>
        {!!group.steps.length && <><div className="group-recipe-heading"><h3>使用指令</h3><Button variant="tertiary" size="small" onClick={copy}>复制组合指令</Button></div><TextArea aria-label="组合使用指令" className="group-recipe" rows={9} readOnly value={instructions} onFocus={event => event.target.select()}/><p className="field-hint">把指令交给 Agent，按协作说明执行。</p></>}
      </section><aside className="group-targets"><h3>整组部署到 Agent</h3>
        {targets.map(agent => {
          const count = group.steps.filter(step => data.skills.find(skill => skill.id === step.skillId).deployments.includes(agent.id)).length;
          return <div className="group-target" key={agent.id}><div className="group-target-heading"><AgentAvatar agent={agent}/><strong>{agent.name}</strong><span>{count}/{group.steps.length}</span></div><div className="group-target-actions"><Button variant="secondary" size="small" disabled={!!busy || !group.steps.length || count === group.steps.length} onClick={() => deploy('deploy', agent)}>部署整组</Button><Button variant="tertiary" size="small" disabled={!!busy || !count} onClick={() => setConfirm({ agent, count })}>移除已部署</Button></div></div>;
        })}
        {data.agents.some(agent => !agent.detected) && <Button variant="tertiary" size="small" onClick={() => setShowOthers(value => !value)}>{showOthers ? '收起其他工具' : '其他支持的工具'}</Button>}
        <p className="field-hint">只补齐未部署的技能；同名现有文件会阻止整组操作。</p>
        <Button variant="tertiary" tone="destructive" size="small" disabled={!!busy} onClick={() => setConfirm({ removeGroup: true })}>删除分组</Button>
      </aside></div>
    </Dialog>
    {confirm && <Dialog id="group-confirm" title={confirm.removeGroup ? `删除分组「${group.name}」？` : `从 ${confirm.agent.name} 移除 ${confirm.count} 个技能？`} onClose={() => setConfirm(null)}>
      <p className="dialog-intro">{confirm.removeGroup ? '只删除分组记录，技能文件和已部署链接保留。' : '这些技能在该 Agent 的部署会移除，其他分组也会看到变化；分组记录和技能文件保留。'}</p>
      <div className="dialog-actions"><Button variant="secondary" onClick={() => setConfirm(null)}>取消</Button><Button tone="destructive" onClick={() => confirm.removeGroup ? remove() : deploy('undeploy', confirm.agent)}>确认{confirm.removeGroup ? '删除分组' : '移除部署'}</Button></div>
    </Dialog>}
  </>;
}

export function GroupsPage({ data, onRefresh, onBrowse, notify }) {
  const [editor, setEditor] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInput = useRef(null);
  const groups = data?.groups || [];
  const detail = groups.find(group => group.id === detailId);

  async function exportGroups(id) {
    setError('');
    try {
      const content = await api(id ? `/groups/${id}/export` : '/groups/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2) + '\n'], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'skill-groups.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) { setError(error.message); }
  }
  async function importGroups(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    setError('');
    try {
      if (file.size > 64 * 1024) throw new Error('分组文件不能超过 64 KB。');
      const input = JSON.parse(await file.text());
      const imported = await api('/groups/import', { method: 'POST', body: input });
      await onRefresh();
      notify(`已导入 ${imported.length} 个分组`);
    } catch (error) { setError(error.message); }
    finally { setImporting(false); }
  }

  return <>
    <header className="page-heading"><div><h1>技能分组</h1><p>把常用技能放在一起，记录执行顺序和协作方式。</p></div><div className="heading-actions"><Button variant="secondary" onClick={() => fileInput.current.click()} disabled={!data || importing}>{importing ? '正在导入…' : '导入分组'}</Button><Button iconLeft={<Icon name="plus"/>} onClick={() => setEditor({})} disabled={!data}>新建分组</Button></div></header>
    <input ref={fileInput} type="file" accept="application/json,.json" aria-label="分组 JSON 文件" className="hidden-file-input" onChange={importGroups}/>
    {error && <Callout role="alert" variant="danger" title={error} className="form-error"/>}
    {!!groups.length && <div className="groups-toolbar"><span>{groups.length} 个分组</span><Button variant="tertiary" size="small" onClick={() => exportGroups()}>导出全部分组</Button></div>}
    {groups.length ? <section className="skill-grid group-grid" aria-label="技能分组列表">{groups.map(group => <Card key={group.id} width="full" className="skill-card group-card"><button className="card-content" aria-label={`查看分组 ${group.name}`} onClick={() => setDetailId(group.id)}><div className="card-top"><span className="skill-glyph"><Icon name="sequence"/></span><span className="muted">{group.steps.length} 个技能</span></div><h2>{group.name}</h2><p>{group.instructions || '打开查看组内技能和协作顺序。'}</p><div className="group-preview">{group.steps.slice(0, 3).map(step => data.skills.find(skill => skill.id === step.skillId).name).join(' → ')}{group.steps.length > 3 ? ' …' : ''}</div></button></Card>)}</section> : <Card width="full" className="empty-state"><span className="empty-icon"><Icon name="sequence"/></span><h2>还没有技能分组</h2><p>新建分组，选择技能并安排协作顺序。</p><Button variant="secondary" onClick={() => setEditor({})} disabled={!data}>新建第一个分组</Button></Card>}
    {editor && data && <GroupEditor group={editor.id ? editor : null} skills={data.skills} onClose={() => setEditor(null)} onSaved={async group => { await onRefresh(); setEditor(null); setDetailId(group.id); notify('已保存技能分组'); }}/>}
    {detail && data && <GroupDetail group={detail} data={data} onRefresh={onRefresh} onClose={() => setDetailId(null)} onEdit={() => { setEditor(detail); setDetailId(null); }} onBrowse={() => onBrowse(detail.id)} notify={notify} onExport={() => exportGroups(detail.id)}/>}
  </>;
}
