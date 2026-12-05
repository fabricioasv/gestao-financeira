import { useState } from 'react';

const emptyAccount = { code: '', name: '', accountGroup: '' };

export function FinanceAccountsView({ accounts, onSave }) {
    const [fields, setFields] = useState(emptyAccount);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const change = (event) => {
        const { name, value } = event.target;
        setFields((current) => ({ ...current, [name]: value }));
    };

    async function submit(event) {
        event.preventDefault();
        setSaving(true);
        setError('');
        setNotice('');
        try {
            await onSave(fields);
            setFields(emptyAccount);
            setNotice('Conta cadastrada.');
        } catch (failure) {
            setError(failure.message);
        } finally {
            setSaving(false);
        }
    }

    return <div className="finance-view">
        <form className="finance-form" onSubmit={submit}>
            <h3>Nova conta</h3>
            <fieldset className="finance-fields" disabled={saving}>
                <label>Código<input name="code" maxLength={12} pattern="[A-Za-z0-9]{1,12}"
                    value={fields.code} onChange={change} required /></label>
                <label>Nome<input name="name" maxLength={120} value={fields.name} onChange={change} required /></label>
                <label>Grupo<input name="accountGroup" maxLength={120} value={fields.accountGroup} onChange={change} required /></label>
            </fieldset>
            <button className="btn primary" disabled={saving}>{saving ? 'Salvando…' : 'Cadastrar conta'}</button>
        </form>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <section className="finance-section" aria-labelledby="accounts-title">
            <h3 id="accounts-title">Contas cadastradas</h3>
            {accounts.length === 0 ? <p>Nenhuma conta cadastrada.</p> : (
                <div className="table-wrapper"><table aria-labelledby="accounts-title">
                    <thead><tr><th>Código</th><th>Nome</th><th>Grupo</th></tr></thead>
                    <tbody>{accounts.map((account) => <tr key={account.code}>
                        <td>{account.code}</td><td>{account.name}</td>
                        <td>{account.accountGroup}</td>
                    </tr>)}</tbody>
                </table></div>
            )}
        </section>
    </div>;
}
