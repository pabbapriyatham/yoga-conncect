import { FormEvent, useEffect, useState } from "react";
import { api, type SessionUser } from "../api";
import "../styles/messages.css";

type Participant = Pick<SessionUser, "id" | "full_name" | "role">;
type Conversation = { id: string; participants: Participant[] };
type Message = { id: string; sender_id: string; message: string; sent_at: string | null };
type Pages<T> = { data: T[]; has_more: boolean };

const empty = { data: [], has_more: false };

export function Messages({ user, initialId, onBack }: { user: SessionUser; initialId: string; onBack: () => void }) {
    const readOnly = user.role === "ADMIN";
    const [page, setPage] = useState(1);
    const [inbox, setInbox] = useState<Pages<Conversation>>(empty);
    const [inboxError, setInboxError] = useState("");
    const [loading, setLoading] = useState(true);
    const [activeId, setActiveId] = useState(initialId);
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        function load() {
            api<Pages<Conversation>>(`/api/conversations?page=${page}`, { signal: controller.signal })
                .then(result => {
                    if (controller.signal.aborted) return;
                    setInbox(result);
                    setInboxError("");
                })
                .catch(() => { if (!controller.signal.aborted) setInboxError("Could not load conversations."); })
                .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        }
        load();
        const timer = window.setInterval(() => { if (!document.hidden && page === 1) load(); }, 15000);
        return () => { controller.abort(); window.clearInterval(timer); };
    }, [page, refresh]);

    const active = inbox.data.find(thread => thread.id === activeId);
    return <main className="portal-shell">
        <header className="portal-heading">
            <div><h1>{readOnly ? "Conversation review" : "Messages"}</h1>
                <p>{readOnly ? "Read client and instructor conversations." : "Yogasphere admins can review these messages. Keep medical records and sensitive personal details out of chat."}</p></div>
            <button className="outline-btn" onClick={onBack}>Back to account</button>
        </header>
        <div className="messages-layout">
            <section className="portal-panel messages-list" aria-labelledby="inbox-title">
                <div className="panel-head"><h2 id="inbox-title">Conversations</h2>
                    <button className="outline-btn" onClick={() => setRefresh(value => value + 1)}>Refresh</button></div>
                {loading && <p role="status">Loading conversations…</p>}
                {inboxError && <p role="alert">{inboxError}</p>}
                {!loading && !inboxError && inbox.data.length === 0 && <p>No conversations yet.</p>}
                <ul>{inbox.data.map(thread => <li key={thread.id}>
                    <button className="outline-btn" aria-pressed={thread.id === activeId} onClick={() => setActiveId(thread.id)}>
                        {thread.participants.filter(person => person.id !== user.id).map(person => person.full_name).join(" and ") || "Conversation"}
                    </button>
                </li>)}</ul>
                {(page > 1 || inbox.has_more) && <div className="messages-controls">
                    <button className="outline-btn" disabled={page === 1} onClick={() => { setLoading(true); setPage(page - 1); }}>Previous</button>
                    <button className="outline-btn" disabled={!inbox.has_more} onClick={() => { setLoading(true); setPage(page + 1); }}>Next</button>
                </div>}
            </section>
            {activeId ? <Thread key={activeId} id={activeId} participants={active?.participants ?? []} user={user} readOnly={readOnly} onSent={() => { setPage(1); setRefresh(value => value + 1); }} />
                : <section className="portal-panel"><h2>Conversation</h2><p>Select a conversation to read its messages.</p></section>}
        </div>
    </main>;
}

function Thread({ id, participants, user, readOnly, onSent }: { id: string; participants: Participant[]; user: SessionUser; readOnly: boolean; onSent: () => void }) {
    const [messages, setMessages] = useState<Pages<Message>>(empty);
    const [page, setPage] = useState(1);
    const [refresh, setRefresh] = useState(0);
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [sendError, setSendError] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const path = `/api/conversations/${id}/messages`;

    useEffect(() => {
        const controller = new AbortController();
        function load() {
            api<Pages<Message>>(`${path}?page=${page}`, { signal: controller.signal })
                .then(result => { if (!controller.signal.aborted) { setMessages(result); setError(""); } })
                .catch(() => { if (!controller.signal.aborted) setError("Could not load this conversation."); })
                .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        }
        load();
        const timer = window.setInterval(() => { if (!document.hidden && page === 1) load(); }, 15000);
        return () => { controller.abort(); window.clearInterval(timer); };
    }, [page, path, refresh]);

    async function send(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const message = draft.trim();
        if (!message || sending) return;
        setSending(true);
        setSendError("");
        try {
            await api(path, { method: "POST", body: JSON.stringify({ message }) });
            setDraft("");
            setPage(1);
            setRefresh(value => value + 1);
            onSent();
        } catch (failure) {
            setSendError(failure instanceof Error ? failure.message : "Could not send the message.");
        } finally {
            setSending(false);
        }
    }

    return <section className="portal-panel message-thread" aria-labelledby="thread-title">
        <div className="panel-head"><h2 id="thread-title">{participants.filter(person => person.id !== user.id).map(person => person.full_name).join(" and ") || "Conversation"}</h2>
            <button className="outline-btn" onClick={() => setRefresh(value => value + 1)}>Refresh</button></div>
        {(messages.has_more || page > 1) && <div className="messages-controls">
            <button className="outline-btn" disabled={!messages.has_more || loading} onClick={() => { setLoading(true); setPage(page + 1); }}>Older messages</button>
            <button className="outline-btn" disabled={page === 1 || loading} onClick={() => { setLoading(true); setPage(page - 1); }}>Newer messages</button>
        </div>}
        {loading && <p role="status">Loading messages…</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && messages.data.length === 0 && <p>No messages in this conversation.</p>}
        {!loading && !error && <ol aria-label="Messages">{messages.data.map(message => {
            const sender = participants.find(person => person.id === message.sender_id);
            const mine = message.sender_id === user.id;
            return <li key={message.id} className={mine ? "message-own" : undefined}>
                <strong>{mine ? "You" : sender?.full_name ?? "Participant"}</strong>
                {message.sent_at && <time dateTime={message.sent_at}>{new Date(message.sent_at).toLocaleString()}</time>}
                <p>{message.message}</p>
            </li>;
        })}</ol>}
        {!readOnly && !error && <form className="message-composer" onSubmit={event => void send(event)}>
            <label htmlFor="message-draft">Message</label>
            <textarea id="message-draft" value={draft} onChange={event => setDraft(event.target.value)} maxLength={2000} rows={3} disabled={sending} required />
            {sendError && <p role="alert">{sendError}</p>}
            <button className="dark-btn" disabled={sending || !draft.trim()}>{sending ? "Sending…" : "Send message"}</button>
        </form>}
    </section>;
}
