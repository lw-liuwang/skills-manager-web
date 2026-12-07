import React, { useEffect, useRef, useState } from 'react';
import { Button, Callout, CheckBoxItem, Input, Tabs, TabsList, TabsTrigger } from '@openuidev/react-components';
import { api } from './api.js';
import { Dialog, Icon } from './components.jsx';

export function AddSkill({ initialReference, onClose, onComplete }) {
  const [source, setSource] = useState('local');
  const [reference, setReference] = useState(initialReference);
  const [preview, setPreview] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const previewRef = useRef(null);
  const generation = useRef(0);
  const mounted = useRef(true);

  async function releasePreview() {
    generation.current++;
    const previous = previewRef.current;
    previewRef.current = null;
    setPreview(null);
    if (previous) await api(`/previews/${previous.id}`, { method: 'DELETE' }).catch(() => {});
  }

  async function findSkills() {
    setBusy('preview');
    setError('');
    await releasePreview();
    const request = generation.current;
    try {
      const result = await api('/preview', { method: 'POST', body: { kind: source, reference } });
      if (!mounted.current || request !== generation.current) {
        await api(`/previews/${result.id}`, { method: 'DELETE' }).catch(() => {});
        return;
      }
      previewRef.current = result;
      setPreview(result);
      setSelected(new Set(result.skills.map(skill => skill.relativePath)));
    } catch (error) {
      if (mounted.current && request === generation.current) setError(error.message);
    } finally { if (mounted.current) setBusy(''); }
  }

  useEffect(() => {
    if (initialReference) findSkills();
    return () => {
      mounted.current = false;
      generation.current++;
      const previous = previewRef.current;
      if (previous) api(`/previews/${previous.id}`, { method: 'DELETE' }).catch(() => {});
    };
  }, []);

  function changeReference(value) {
    setReference(value);
    setError('');
    releasePreview();
  }

  async function install() {
    if (!selected.size) { setError('请选择要导入的技能。'); return; }
    setBusy('install');
    setError('');
    try {
      const result = await api('/install', { method: 'POST', body: { previewId: preview.id, paths: [...selected] } });
      previewRef.current = null;
      await onComplete(result.length);
      onClose();
    } catch (error) { if (mounted.current) setError(error.message); }
    finally { if (mounted.current) setBusy(''); }
  }

  return <Dialog id="add-dialog" title="添加技能" onClose={onClose}>
    <p className="dialog-intro">先导入技能库，再选择使用它的 Agent。</p>
    <Tabs value={source} onValueChange={value => { setSource(value); changeReference(''); }} className="source-tabs">
      <TabsList aria-label="来源类型"><TabsTrigger value="local" text="本地目录" icon={<Icon name="folder"/>} disabled={busy === 'install'}/><TabsTrigger value="git" text="Git 仓库" icon={<Icon name="git"/>} disabled={busy === 'install'}/></TabsList>
    </Tabs>
    <form onSubmit={event => { event.preventDefault(); findSkills(); }}>
      <label className="field-label" htmlFor="source-reference">{source === 'local' ? '目录路径' : '仓库地址'}</label>
      <div className="source-input"><Input id="source-reference" required value={reference} disabled={busy === 'install'} placeholder={source === 'local' ? '例如 ~/.codex/skills 或某个技能目录' : 'owner/repo 或 HTTPS Git 仓库地址'} onChange={event => changeReference(event.target.value)}/><Button id="preview-button" type="submit" variant="secondary" iconRight={<Icon name="arrow"/>} disabled={!!busy}>{busy === 'preview' ? '正在查找…' : '查找技能'}</Button></div>
      <p className="field-hint">{source === 'local' ? '支持单个技能，或包含多个技能的目录。' : '读取仓库默认分支，然后选择要导入的技能。'}</p>
    </form>
    {error && <Callout role="alert" variant="danger" title={error} className="form-error"/>}
    {preview && <div id="preview-results"><div className="preview-heading"><span>找到 {preview.skills.length} 个技能</span><CheckBoxItem label="全选" aria-label="全选" checked={selected.size === preview.skills.length} disabled={busy === 'install'} onChange={checked => setSelected(new Set(checked ? preview.skills.map(skill => skill.relativePath) : []))}/></div>
      <div className="preview-list">{preview.skills.map(skill => <div key={skill.relativePath} className="preview-item"><CheckBoxItem aria-label={`选择 ${skill.name}`} label={<span className="preview-name">{skill.name}</span>} description={<><code>{skill.relativePath}</code>{skill.description && <span className="preview-description">{skill.description}</span>}</>} checked={selected.has(skill.relativePath)} disabled={busy === 'install'} onChange={checked => setSelected(previous => { const next = new Set(previous); if (checked) next.add(skill.relativePath); else next.delete(skill.relativePath); return next; })}/></div>)}</div>
      <div className="dialog-actions"><span className="field-hint">复制文件，保留来源目录。</span><Button onClick={install} disabled={!!busy || !selected.size}>{busy === 'install' ? '正在导入…' : '导入技能库'}</Button></div>
    </div>}
  </Dialog>;
}
