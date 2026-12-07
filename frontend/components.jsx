import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Card, IconButton } from '@openuidev/react-components';

const icons = {
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 6.2A8 8 0 0 1 19.7 10M4.3 14A8 8 0 0 0 18 17.8"/></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3V7Z"/>,
  git: <><path d="m5 5 14 14M8 8v8"/><circle cx="5" cy="5" r="2"/><circle cx="8" cy="18" r="2"/><circle cx="19" cy="19" r="2"/></>,
  arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>,
  up: <path d="M12 19V5m-5 5 5-5 5 5"/>,
  down: <path d="M12 5v14m-5-5 5 5 5-5"/>,
  sequence: <><circle cx="5" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><path d="M10 5h11M10 12h11M10 19h11"/></>,
  close: <path d="m6 6 12 12M6 18 18 6"/>,
  settings: <><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></>,
  file: <path d="M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 12h8M8 16h6"/>,
  deploy: <><path d="m12 3 8 5v8l-8 5-8-5V8l8-5Z"/><path d="m4 8 8 5 8-5M12 13v8M8 5l8 5"/></>,
  trash: <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>,
};

export function Icon({ name, ...props }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{icons[name] || icons.file}</svg>;
}

export function AgentAvatar({ agent, small = false }) {
  return <span className={`agent-avatar ${agent.id} ${small ? 'small' : ''}`} title={agent.name}>{agent.icon}</span>;
}

export function Dialog({ title, onClose, children, wide = false, id }) {
  const reference = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = reference.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog ref={reference} id={id} className={`modal ${wide ? 'wide' : ''}`} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <Card variant="clear" width="full" className="modal-surface">
        <header className="modal-heading"><h2 id={titleId}>{title}</h2><IconButton type="button" icon={<Icon name="close"/>} variant="tertiary" size="small" aria-label="关闭" onClick={onClose}/></header>
        {children}
      </Card>
    </dialog>, document.body,
  );
}
