import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, FileText, HardDrive, Pencil, Star, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { cheatSheetPath, getCheatSheetById, getSnippetById, snippetPath } from '../content';
import { languageLabel } from '../content/languages';
import { LIMITS } from '../lib/userData';
import { Seo } from '../lib/seo';
import { useUserData } from '../state/UserData';
import CodeBlock from '../components/CodeBlock';
import SnippetRow from '../components/SnippetRow';
import { Container, PageHeader } from '../components/ui';

// "My snippets" is everything you keep: snippets and cheat sheets you saved,
// plus any snippets of your own that came in with an imported backup.
const TABS = [
  { id: 'mine', label: 'My snippets' },
  { id: 'backup', label: 'Backup' },
];
// Old links used ?tab=saved for the saved list.
const TAB_ALIASES = { saved: 'mine' };

function SnippetForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    language: initial?.language || 'sql',
    description: initial?.description || '',
    tags: (initial?.tags || []).join(', '),
    code: initial?.code || '',
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    onSave({ ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean) });
  };
  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Title</span>
          <input required maxLength={LIMITS.title} value={form.title} onChange={set('title')} className="input" placeholder="e.g. Latest row per customer" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Language</span>
          <input required maxLength={30} value={form.language} onChange={set('language')} className="input font-mono" list="sb-langs" />
          <datalist id="sb-langs">
            {['sql', 'python', 'pyspark', 'bash', 'javascript', 'yaml', 'json', 'dockerfile', 'dbt'].map((l) => <option key={l} value={l} />)}
          </datalist>
        </label>
      </div>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Description <span className="font-normal text-subtle">(optional)</span></span>
        <input maxLength={LIMITS.description} value={form.description} onChange={set('description')} className="input" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Tags <span className="font-normal text-subtle">(comma separated)</span></span>
        <input value={form.tags} onChange={set('tags')} className="input" placeholder="window, dedup" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Code</span>
        <textarea required rows={10} maxLength={LIMITS.code} value={form.code} onChange={set('code')} spellCheck={false} className="input font-mono text-[13px] leading-6" />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn-ghost">Cancel</button>
        <button type="submit" className="btn-primary">{initial ? 'Save changes' : 'Add snippet'}</button>
      </div>
    </form>
  );
}

function PersonalSnippet({ snippet, open, onToggle, onEdit, onDelete }) {
  const { recordCopy, isFavorite, toggleFavorite } = useUserData();
  const fav = isFavorite(snippet.id);
  return (
    <li id={snippet.id} className="card scroll-mt-24 overflow-hidden">
      <div className="flex items-start gap-3 p-4">
        <button type="button" onClick={onToggle} aria-expanded={open} className="min-w-0 flex-1 text-left">
          <span className="block font-medium">{snippet.title}</span>
          {snippet.description && <span className="mt-0.5 block text-sm text-muted">{snippet.description}</span>}
          <span className="mt-2 flex flex-wrap items-center gap-2 text-xs text-subtle">
            <span className="chip">{languageLabel(snippet.language)}</span>
            {snippet.tags.map((t) => <span key={t} className="font-mono">#{t}</span>)}
          </span>
        </button>
        <div className="flex shrink-0 gap-0.5">
          <button type="button" onClick={() => toggleFavorite(snippet.id)} className={`grid h-8 w-8 place-items-center rounded-md hover:bg-raised ${fav ? 'text-amber' : 'text-subtle'}`} aria-label={fav ? 'Unstar' : 'Star'} aria-pressed={fav}>
            <Star size={16} fill={fav ? 'currentColor' : 'none'} />
          </button>
          <button type="button" onClick={onEdit} className="grid h-8 w-8 place-items-center rounded-md text-subtle hover:bg-raised hover:text-fg" aria-label={`Edit ${snippet.title}`}>
            <Pencil size={15} />
          </button>
          <button type="button" onClick={onDelete} className="grid h-8 w-8 place-items-center rounded-md text-subtle hover:bg-raised hover:text-coral" aria-label={`Delete ${snippet.title}`}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-line p-4">
          <CodeBlock code={snippet.code} language={snippet.language} onCopy={() => { recordCopy(snippet.id); toast.success('Copied to clipboard'); }} />
        </div>
      )}
    </li>
  );
}

function Section({ title, count, children }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 flex items-baseline gap-2 text-sm font-semibold">
        {title}
        <span className="font-mono text-xs font-normal text-subtle">{count}</span>
      </h2>
      {children}
    </section>
  );
}

function savedItems(state) {
  const order = Object.entries(state.favorites).sort(([, a], [, b]) => b.localeCompare(a)).map(([id]) => id);
  return {
    snippets: order.map(getSnippetById).filter(Boolean),
    sheets: order.map(getCheatSheetById).filter(Boolean),
  };
}

function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="card px-6 py-14 text-center">
      <Icon size={22} className="mx-auto text-subtle" />
      <p className="mt-3 font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// The library lives only in this browser; make that, and the backup status, obvious.
function StorageNotice({ state, onBackup }) {
  const items = state.personal.length + Object.keys(state.favorites).length;
  if (!items) return null;
  const last = state.lastExportAt ? new Date(state.lastExportAt) : null;
  const stale = !last || Date.now() - last.getTime() > 30 * 24 * 3600 * 1000;
  return (
    <div className={`mb-6 flex flex-wrap items-start gap-3 rounded-xl border px-4 py-3 text-sm ${stale ? 'border-amber/40 bg-amber/5' : 'border-line bg-surface'}`}>
      <HardDrive size={17} className={`mt-0.5 shrink-0 ${stale ? 'text-amber' : 'text-subtle'}`} aria-hidden="true" />
      <p className="min-w-0 flex-1 text-muted">
        <span className="font-medium text-fg">Saved in this browser only.</span> Clearing site data, private windows or a new device won’t have it.{' '}
        {last ? <>Last backup: <time dateTime={state.lastExportAt}>{last.toLocaleDateString()}</time>.</> : 'You haven’t made a backup yet.'}
      </p>
      <button type="button" onClick={onBackup} className="btn-secondary h-8 px-3 text-xs">Back up</button>
    </div>
  );
}

function Backup() {
  const { state, exportLibrary, importLibrary } = useUserData();
  const fileRef = useRef(null);
  const [mode, setMode] = useState('merge');

  const doExport = () => {
    const blob = new Blob([JSON.stringify(exportLibrary(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `snippetbase-library-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > LIMITS.importBytes) return toast.error('File is too large (10 MB maximum).');
    if (mode === 'replace' && !window.confirm('Replace your saved items and snippets with the contents of this file?')) return;
    const result = importLibrary(await file.text(), mode);
    if (!result.ok) return toast.error(result.error);
    toast.success(`Imported ${result.personal.length} snippet${result.personal.length === 1 ? '' : 's'} and ${result.favorites.length} saved item${result.favorites.length === 1 ? '' : 's'}`);
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card p-5">
        <Download size={18} className="text-subtle" />
        <h2 className="mt-3 font-medium">Export</h2>
        <p className="mt-1 text-sm text-muted">
          Download your {state.personal.length} snippet{state.personal.length === 1 ? '' : 's'} and {Object.keys(state.favorites).length} saved item
          {Object.keys(state.favorites).length === 1 ? '' : 's'} as a JSON file.
        </p>
        <button type="button" onClick={doExport} className="btn-secondary mt-4"><Download size={15} /> Export library</button>
      </div>
      <div className="card p-5">
        <Upload size={18} className="text-subtle" />
        <h2 className="mt-3 font-medium">Import</h2>
        <p className="mt-1 text-sm text-muted">Restore a SnippetBase export. Files from the previous version of SnippetBase work too.</p>
        <fieldset className="mt-3 flex gap-4 text-sm">
          <legend className="sr-only">Import mode</legend>
          {['merge', 'replace'].map((m) => (
            <label key={m} className="flex items-center gap-1.5">
              <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="accent-[rgb(var(--accent))]" />
              {m === 'merge' ? 'Merge with my library' : 'Replace my library'}
            </label>
          ))}
        </fieldset>
        <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} className="hidden" />
        <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary mt-4"><Upload size={15} /> Choose file…</button>
      </div>
      <p className="text-sm text-subtle md:col-span-2">
        Your library is stored only in this browser (IndexedDB). There is no account and nothing is uploaded. Export a backup regularly, and to move your library to another browser or device.
        {state.lastExportAt && <> Last export: <time dateTime={state.lastExportAt}>{new Date(state.lastExportAt).toLocaleString()}</time>.</>}
      </p>
    </div>
  );
}

export default function Library() {
  const { ready, state, updatePersonal, deletePersonal } = useUserData();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('mine');
  const [editing, setEditing] = useState(null);
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    const focus = params.get('snippet');
    const t = params.get('tab');
    if (focus) {
      setTab('mine');
      setOpenId(focus);
      requestAnimationFrame(() => document.getElementById(focus)?.scrollIntoView({ block: 'start' }));
    } else {
      const id = TAB_ALIASES[t] || t;
      setTab(TABS.some((x) => x.id === id) ? id : 'mine');
    }
  }, [params, ready]);

  const selectTab = (id) => {
    setTab(id);
    setParams(id === 'mine' ? {} : { tab: id }, { replace: true });
  };

  const saved = useMemo(() => savedItems(state), [state]);
  const counts = useMemo(() => ({ mine: saved.snippets.length + saved.sheets.length + state.personal.length }), [saved, state.personal.length]);

  return (
    <Container>
      <Seo title="My Library" description="Your saved snippets and personal code library, stored in your browser." path="/library" noindex />
      <PageHeader title="My Library">
        Snippets and cheat sheets you save, kept privately in this browser.
      </PageHeader>

      {ready && <StorageNotice state={state} onBackup={() => selectTab('backup')} />}

      <div role="tablist" aria-label="Library sections" className="mb-6 flex gap-1 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => selectTab(t.id)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm transition-colors ${tab === t.id ? 'border-accent font-medium text-fg' : 'border-transparent text-muted hover:text-fg'}`}
          >
            {t.label}
            {ready && counts[t.id] !== undefined && <span className="ml-1.5 font-mono text-xs text-subtle">{counts[t.id]}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {!ready ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading your library">
            {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-raised" />)}
          </div>
        ) : tab === 'backup' ? (
          <Backup />
        ) : !counts.mine ? (
          <Empty icon={Star} title="Nothing saved yet">
            Press <strong className="font-medium text-fg">Save</strong> on any snippet or cheat sheet and it shows up here.
            To bring back a library from another browser, use{' '}
            <button type="button" className="link" onClick={() => selectTab('backup')}>Backup → Import</button>.
          </Empty>
        ) : (
          <div>
            {saved.snippets.length > 0 && (
              <Section title="Saved snippets" count={saved.snippets.length}>
                <ul className="divide-y divide-line border-y border-line">
                  {saved.snippets.map((sn) => <SnippetRow key={sn.id} snippet={sn} headingLevel={3} />)}
                </ul>
              </Section>
            )}
            {saved.sheets.length > 0 && (
              <Section title="Saved cheat sheets" count={saved.sheets.length}>
                <ul className="divide-y divide-line border-y border-line">
                  {saved.sheets.map((sheet) => (
                    <li key={sheet.id} className="flex items-start gap-3 px-3 py-3.5 hover:bg-surface sm:px-4">
                      <FileText size={16} className="mt-1 shrink-0 text-subtle" aria-hidden="true" />
                      <div>
                        <h3 className="font-medium"><Link to={cheatSheetPath(sheet)} className="hover:underline">{sheet.title}</Link></h3>
                        <p className="text-sm text-muted">{languageLabel(sheet.category)} cheat sheet</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            {state.personal.length > 0 && (
              <Section title="Your own snippets" count={state.personal.length}>
                <p className="mb-3 text-sm text-muted">Snippets you wrote yourself, added from an imported backup.</p>
                <div className="space-y-4">
                  {editing && (
                    <SnippetForm
                      initial={editing}
                      onCancel={() => setEditing(null)}
                      onSave={(fields) => {
                        updatePersonal(editing.id, fields);
                        toast.success('Snippet updated');
                        setEditing(null);
                      }}
                    />
                  )}
                  <ul className="space-y-3">
                    {state.personal.map((p) => (
                      <PersonalSnippet
                        key={p.id}
                        snippet={p}
                        open={openId === p.id}
                        onToggle={() => setOpenId(openId === p.id ? null : p.id)}
                        onEdit={() => setEditing(p)}
                        onDelete={() => window.confirm(`Delete “${p.title}”?`) && deletePersonal(p.id)}
                      />
                    ))}
                  </ul>
                </div>
              </Section>
            )}
          </div>
        )}
      </div>
    </Container>
  );
}
