import { useEffect, useState } from 'react';

const empty = { merchant: '', group: '' };

export function FinanceCardCategoriesView({ load, save }) {
    const [items, setItems] = useState([]);
    const [fields, setFields] = useState(empty);
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState(true);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        const abort = new AbortController();
        async function fetchCategories() {
            try {
                const categories = await load(abort.signal);
                if (!abort.signal.aborted) setItems(categories);
            } catch (error) {
                if (!abort.signal.aborted) setMessage({ error: true, text: error.message });
            } finally {
                if (!abort.signal.aborted) setBusy(false);
            }
        }
        fetchCategories();
        return () => abort.abort();
    }, [load]);

    function reset() {
        setFields(empty);
        setEditing(false);
    }

    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setMessage(null);
        try {
            const saved = await save(fields);
            setItems((previous) => [...previous.filter(({ key }) => key !== saved.key), saved]
                .sort((a, b) => a.merchant.localeCompare(b.merchant, 'pt-BR')));
            reset();
            setMessage({ text: 'Classificação salva.' });
        } catch (error) {
            setMessage({ error: true, text: error.message });
        } finally {
            setBusy(false);
        }
    }

    return <div className="finance-view">
        <form className="finance-form" onSubmit={submit}>
            <h3>{editing ? 'Editar classificação' : 'Nova classificação'}</h3>
            <fieldset className="finance-fields" disabled={busy}>
                <label>Estabelecimento<input required maxLength={250} autoComplete="off" readOnly={editing}
                    value={fields.merchant} onChange={(event) => setFields({ ...fields, merchant: event.target.value })} /></label>
                <label>Grupo<input required maxLength={120} value={fields.group}
                    onChange={(event) => setFields({ ...fields, group: event.target.value })} /></label>
            </fieldset>
            <div className="finance-actions">
                <button className="btn primary" disabled={busy}>Salvar classificação</button>
                {editing && <button className="text-action" type="button" disabled={busy} onClick={reset}>Cancelar</button>}
            </div>
        </form>
        {message && <p role={message.error ? 'alert' : 'status'}>{message.text}</p>}
        {!items.length && busy && <p role="status">Carregando classificações…</p>}
        <div className="table-wrapper" tabIndex={0}>
            <table aria-label="Classificações de Cartões">
                <thead><tr><th scope="col">Estabelecimento</th><th scope="col">Grupo</th><th scope="col">Ações</th></tr></thead>
                <tbody>{items.map(({ key, merchant, group }) => <tr key={key}>
                    <td>{merchant}</td><td>{group}</td>
                    <td><button type="button" className="text-action" disabled={busy} aria-label={`Editar ${merchant}`}
                        onClick={() => {
                            setFields({ merchant, group });
                            setEditing(true);
                            setMessage(null);
                        }}>Editar</button></td>
                </tr>)}</tbody>
            </table>
        </div>
    </div>;
}
