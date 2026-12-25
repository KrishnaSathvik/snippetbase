import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Pencil, Star, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { cheatSheetPath, getCheatSheetById, getSnippetById } from '../content';
import { languageLabel } from '../content/languages';
import { LIMITS } from '../lib/userData';
import { Seo } from '../lib/seo';
import { useUserData } from '../state/UserData';
import CodeBlock from '../components/CodeBlock';
import SnippetRow, { Row } from '../components/SnippetRow';
import { Container, PageHeader } from '../components/ui';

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
          <span className="mt-0.5 block text-sm text-subtle">{languageLabel(snippet.language)}</span>
        </button>
        <div className="flex shrink-0 gap-0.5">
          <button type="button" onClick={() => toggleFavorite(snippet.id)} className={`icon-btn ${fav ? 'text-accent' : ''}`} aria-label={fav ? `Remove star from ${snippet.title}` : `Star ${snippet.title}`} aria-pressed={fav}>
            <Star size={16} fill={fav ? 'currentColor' : 'none'} />
          </button>
          <button type="button" onClick={onEdit} className="icon-btn" aria-label={`Edit ${snippet.title}`}>
            <Pencil size={15} />
          </button>
          <button type="button" onClick={onDelete} className="icon-btn hover:text-danger" aria-label={`Delete ${snippet.title}`}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-line p-4">
          <CodeBlock code={snippet.code} language={snippet.language} onCopy={() => { recordCopy(snippet.id); toast.success('Copied'); }} />
        </div>
      )}
    </li>
  );
}

const Section = ({ title, children }) => (
  <section className="mb-10">
    <h2 className="section-title mb-3">{title}</h2>
    {children}
  </section>
);

function savedItems(state) {
  const order = Object.entries(state.favorites).sort(([, a], [, b]) => b.localeCompare(a)).map(([id]) => id);
  return {
    snippets: order.map(getSnippetById).filter(Boolean),
    sheets: order.map(getCheatSheetById).filter(Boolean),
  };
}

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Everything here lives in this browser only, so a file is the way to keep a
// copy or bring the list to another device.
function MoveLibrary({ hasItems }) {
  const { exportLibrary, importLibrary } = useUserData();
  const fileRef = useRef(null);

  const doExport = () => {
    const blob = new Blob([JSON.stringify(exportLibrary(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `snippetbase-saved-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > LIMITS.importBytes) return toast.error('This file is too large (10 MB at most).');
    const result = importLibrary(await file.text(), 'merge');
    if (!result.ok) return toast.error(result.error);
    toast.success(`Added ${count(result.favorites.length + result.personal.length, 'item')}`);
  };

  return (
    <section>
      <h2 className="section-title">Use it on another device</h2>
      <p className="mt-1 text-muted">Your list stays in this browser. Download it as a file, then open that file here on the other device.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {hasItems && <button type="button" onClick={doExport} className="btn-secondary"><Download size={15} aria-hidden="true" /> Download my list</button>}
        <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary"><Upload size={15} aria-hidden="true" /> Open a file</button>
        <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} className="hidden" aria-label="Open a saved list" />
      </div>
    </section>
  );
}

export default function Library() {
  const { ready, state, updatePersonal, deletePersonal } = useUserData();
  const [params] = useSearchParams();
  const [editing, setEditing] = useState(null);
  const [openId, setOpenId] = useState(null);

  // Search results for your own snippets link here with ?snippet=<id>.
  useEffect(() => {
    const focus = params.get('snippet');
    if (!focus || !ready) return;
    setOpenId(focus);
    requestAnimationFrame(() => document.getElementById(focus)?.scrollIntoView({ block: 'start' }));
  }, [params, ready]);

  const saved = useMemo(() => savedItems(state), [state]);
  const hasItems = saved.snippets.length + saved.sheets.length + state.personal.length > 0;

  return (
    <Container>
      <Seo title="Saved snippets and cheat sheets" description="The snippets and cheat sheets you saved in this browser." path="/library" noindex />
      <PageHeader title="Saved" />

      {!ready ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading your list">
          {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-raised" />)}
        </div>
      ) : (
        <>
          {!hasItems && <p className="mb-10 text-muted">Nothing here yet. Press Save on a snippet or cheat sheet to keep it here.</p>}
          {saved.snippets.length > 0 && (
            <Section title="Snippets">
              <ul className="divide-y divide-line border-y border-line">
                {saved.snippets.map((sn) => <SnippetRow key={sn.id} snippet={sn} headingLevel={3} removable />)}
              </ul>
            </Section>
          )}
          {saved.sheets.length > 0 && (
            <Section title="Cheat sheets">
              <ul className="divide-y divide-line border-y border-line">
                {saved.sheets.map((sheet) => <Row key={sheet.id} id={sheet.id} to={cheatSheetPath(sheet)} title={sheet.title} text={sheet.description} headingLevel={3} />)}
              </ul>
            </Section>
          )}
          {state.personal.length > 0 && (
            <Section title="Your own snippets">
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
          <MoveLibrary hasItems={hasItems} />
        </>
      )}
    </Container>
  );
}
