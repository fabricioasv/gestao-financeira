import { useEffect, useRef, useState } from 'react';

export function OpenFinanceConnect() {
    const [session, setSession] = useState(null);
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const request = useRef(null);

    useEffect(() => () => request.current?.abort(), []);

    async function connect() {
        if (request.current) return;
        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        setFeedback(null);

        try {
            const response = await fetch('/api/connect-token', {
                method: 'POST',
                signal: controller.signal,
            });
            if (response.status === 401) {
                setFeedback({ error: true, signIn: true, message: 'Entre para conectar uma conta bancária.' });
                return;
            }
            if (response.status === 403) {
                setFeedback({ error: true, message: 'Sua conta não tem permissão para conectar bancos.' });
                return;
            }
            if (!response.ok) throw new Error('Falha ao solicitar o Connect Token.');
            const { accessToken } = await response.json();
            if (typeof accessToken !== 'string' || !accessToken) throw new Error('Connect Token ausente.');
            const { PluggyConnect } = await import('react-pluggy-connect');
            if (!controller.signal.aborted) setSession({ accessToken, Widget: PluggyConnect });
        } catch {
            if (!controller.signal.aborted) {
                setFeedback({ error: true, message: 'Não foi possível abrir a conexão. Tente novamente.' });
            }
        } finally {
            request.current = null;
            if (!controller.signal.aborted) setLoading(false);
        }
    }

    const Widget = session?.Widget;
    return (
        <section className="panel" aria-labelledby="open-finance-title">
            <div className="panel-header">
                <h3 id="open-finance-title">Open Finance</h3>
                <button type="button" className="btn primary" onClick={connect} disabled={loading || !!session}>
                    {loading ? 'Abrindo conexão…' : 'Conectar banco'}
                </button>
            </div>
            {feedback && (
                <p role={feedback.error ? 'alert' : 'status'}>
                    {feedback.message}
                    {feedback.signIn && <> <a href="/.auth/login/github">Entrar com GitHub</a></>}
                </p>
            )}
            {Widget && (
                <Widget
                    connectToken={session.accessToken}
                    includeSandbox={true}
                    onClose={() => setSession(null)}
                    onSuccess={() => {
                        setSession(null);
                        setFeedback({ message: 'Conta conectada à Pluggy.' });
                    }}
                    onError={() => {
                        setSession(null);
                        setFeedback({ error: true, message: 'A conexão falhou. Tente novamente.' });
                    }}
                />
            )}
        </section>
    );
}
