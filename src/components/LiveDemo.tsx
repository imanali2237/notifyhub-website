import { useEffect, useRef, useState } from 'react';
import './LiveDemo.css';

/*
 * A browser-only simulation of the demo shop. Nothing is sent anywhere: the
 * steps, routes, statuses and timings mirror what the real NotifyHub does.
 */

type Product = { id: string; name: string; price: number; emoji: string };
type InboxMessage = { id: string; title: string; body: string; read: boolean; at: number };
type Email = { id: string; subject: string; product: Product; orderId: string; via: string; at: number };
type LogKind = 'sep' | 'api' | 'queue' | 'ok' | 'warn' | 'fail' | 'ws' | 'dup';
type LogLine = { id: number; t: number; kind: LogKind; channel?: 'email' | 'in_app'; text: string };

const PRODUCTS: Product[] = [
  { id: 'mug', name: 'NotifyHub mug', price: 12, emoji: '☕' },
  { id: 'hoodie', name: 'Hoodie', price: 45, emoji: '🧥' },
  { id: 'stickers', name: 'Sticker pack', price: 4, emoji: '🔔' },
];

const randomOrderId = () => Math.random().toString(16).slice(2, 8).toUpperCase();
const money = (n: number) => `$${n.toFixed(2)}`;

export default function LiveDemo() {
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [emails, setEmails] = useState<Email[]>([]);
  const [log, setLog] = useState<LogLine[]>([]);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [outage, setOutage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openEmail, setOpenEmail] = useState<Email | null>(null);
  const [lastOrder, setLastOrder] = useState<{ orderId: string; product: Product } | null>(null);
  const [ring, setRing] = useState(0);

  const start = useRef(0);
  const seq = useRef(0);
  const timers = useRef<number[]>([]);
  const logRef = useRef<HTMLOListElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log]);

  const unread = messages.filter((m) => !m.read).length;

  function at(ms: number, fn: () => void) {
    timers.current.push(window.setTimeout(fn, ms));
  }
  /** Starts a new run in the log: times count from here, with a divider. */
  function begin(label: string) {
    start.current = performance.now();
    setLog((l) => [...l.slice(-40), { id: ++seq.current, t: 0, kind: 'sep', text: label }]);
  }
  function write(kind: LogKind, text: string, channel?: LogLine['channel']) {
    const t = Math.round(performance.now() - start.current);
    setLog((l) => [...l.slice(-40), { id: ++seq.current, t, kind, channel, text }]);
  }

  function buy(product: Product) {
    if (busy) return;
    setBusy(true);
    const orderId = randomOrderId();
    setLastOrder({ orderId, product });
    begin(`Sara buys: ${product.name}${outage ? ' (Brevo is down)' : ''}`);
    const title = `Order ${orderId} confirmed`;

    write('api', `POST /v1/events/trigger  { event: "order-placed", idempotencyKey: "order-${orderId}" }`);
    at(120, () => write('ok', '202 Accepted · 2 notifications queued (email, in_app)'));

    // In-app: its own queue, so a slow email provider never delays it.
    at(260, () => write('queue', 'worker picked up the job · rendering template', 'in_app'));
    at(420, () => {
      write('ok', 'sent · saved to Sara’s inbox', 'in_app');
      write('ws', 'WebSocket → "notification" + "unread_count" pushed to Sara’s browser');
      setMessages((m) => [
        { id: orderId, title, body: `${product.name} · ${money(product.price)}`, read: false, at: Date.now() },
        ...m,
      ]);
      setRing((r) => r + 1);
    });

    // Email: rendered, then sent through the providers in order (failover).
    at(320, () => write('queue', 'worker picked up the job · rendering template', 'email'));
    let doneAt: number;
    if (outage) {
      at(900, () => write('warn', 'brevo ✗ timeout (temporary) → trying the next provider', 'email'));
      at(1250, () => write('ok', 'smtp ✓ sent · provider "smtp" recorded', 'email'));
      doneAt = 1250;
    } else {
      at(820, () => write('ok', 'brevo ✓ sent · provider "brevo" recorded', 'email'));
      doneAt = 820;
    }
    at(doneAt + 60, () => {
      setEmails((e) => [
        { id: orderId, subject: title, product, orderId, via: outage ? 'smtp' : 'brevo', at: Date.now() },
        ...e,
      ]);
      setBusy(false);
    });
  }

  function retryLast() {
    if (!lastOrder || busy) return;
    begin('The same request is sent again (e.g. a network retry)');
    write('api', `POST /v1/events/trigger  { idempotencyKey: "order-${lastOrder.orderId}" }  (same request again)`);
    at(90, () => write('dup', '200 OK · status "duplicate": already sent, nothing sent twice'));
  }

  function openMessage(msg: InboxMessage) {
    if (msg.read) return;
    begin('Sara opens the notification');
    setMessages((m) => m.map((x) => (x.id === msg.id ? { ...x, read: true } : x)));
    write('api', `POST /v1/inbox/messages/${msg.id}/read`);
    at(80, () => write('ws', 'WebSocket → "unread_count" synced to Sara’s other tabs'));
  }

  function reset() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setMessages([]);
    setEmails([]);
    setLog([]);
    setLastOrder(null);
    setOpenEmail(null);
    setInboxOpen(false);
    setBusy(false);
  }

  // Close the inbox on Escape and return focus to the bell.
  useEffect(() => {
    if (!inboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInboxOpen(false);
        bellRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [inboxOpen]);

  return (
    <div className="ld">
      {/* ── The app your users see ── */}
      <div className="ld-app card" aria-label="Demo shop (simulated)">
        <div className="ld-browser" aria-hidden="true">
          <span />
          <span />
          <span />
          <div className="ld-url">shop.example.com</div>
        </div>
        <header className="ld-shop-head">
          <strong>🛍️ Demo Shop</strong>
          <div className="ld-user">
            Hi, Sara
            <div className="ld-bell-wrap">
              <button
                ref={bellRef}
                type="button"
                className={`ld-bell ${unread ? 'has-unread' : ''}`}
                aria-label={`Notifications, ${unread} unread`}
                aria-expanded={inboxOpen}
                onClick={() => setInboxOpen((o) => !o)}
              >
                <span key={ring} className={ring ? 'ld-bell-icon ring' : 'ld-bell-icon'}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path
                    d="M12 3a6 6 0 0 0-6 6v3.6L4.3 15.3V17h15.4v-1.7L18 12.6V9a6 6 0 0 0-6-6Zm-2.5 15.5a2.5 2.5 0 0 0 5 0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                </svg>
                </span>
                {unread > 0 && <span className="ld-badge">{unread}</span>}
              </button>
              {inboxOpen && (
                <div className="ld-inbox" role="dialog" aria-label="Inbox">
                  <div className="ld-inbox-head">
                    <strong>Notifications</strong>
                    <span>{unread} unread</span>
                  </div>
                  {messages.length === 0 ? (
                    <p className="ld-empty">No notifications yet. Buy something!</p>
                  ) : (
                    <ul>
                      {messages.map((m) => (
                        <li key={m.id}>
                          <button
                            type="button"
                            className={m.read ? 'read' : ''}
                            onClick={() => openMessage(m)}
                          >
                            {!m.read && <span className="ld-unread-dot" aria-label="unread" />}
                            <span className="ld-msg-title">{m.title}</span>
                            <span className="ld-msg-body">{m.body}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="ld-products">
          {PRODUCTS.map((p) => (
            <div className="ld-product" key={p.id}>
              <div className="ld-emoji" aria-hidden="true">
                {p.emoji}
              </div>
              <div className="ld-pname">{p.name}</div>
              <div className="ld-prow">
                <span>{money(p.price)}</span>
                <button type="button" className="btn btn-primary ld-buy" disabled={busy} onClick={() => buy(p)}>
                  Buy
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="ld-controls">
          <label className="ld-toggle">
            <input type="checkbox" checked={outage} onChange={(e) => setOutage(e.target.checked)} />
            <span>
              Simulate a <b>Brevo outage</b> (watch the email fail over to SMTP)
            </span>
          </label>
          <div className="ld-buttons">
            <button type="button" className="btn btn-ghost ld-small" disabled={!lastOrder || busy} onClick={retryLast}>
              Send the last order again
            </button>
            <button type="button" className="btn btn-ghost ld-small" onClick={reset}>
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* ── What happens behind the scenes ── */}
      <div className="ld-side">
        <div className="ld-panel card">
          <div className="ld-panel-head">
            <strong>Behind the scenes</strong>
            <span className="ld-legend">
              <i className="c-email" /> email <i className="c-in_app" /> in-app
            </span>
          </div>
          <ol className="ld-log" ref={logRef} aria-live="polite">
            {log.length === 0 && <li className="ld-hint">Click “Buy” to see NotifyHub at work.</li>}
            {log.map((l) =>
              l.kind === 'sep' ? (
                <li key={l.id} className="k-sep">
                  {l.text}
                </li>
              ) : (
              <li key={l.id} className={`k-${l.kind}`}>
                <span className="ld-t">+{l.t}ms</span>
                {l.channel && <span className={`ld-ch c-${l.channel}`}>{l.channel}</span>}
                <span className="ld-text">{l.text}</span>
              </li>
              ),
            )}
          </ol>
        </div>

        <div className="ld-panel card">
          <div className="ld-panel-head">
            <strong>Sara’s mailbox</strong>
            <span className="ld-muted">{emails.length} emails</span>
          </div>
          {openEmail ? (
            <div className="ld-mail">
              <button type="button" className="ld-back" onClick={() => setOpenEmail(null)}>
                ← Back
              </button>
              <div className="ld-mail-meta">
                <div>
                  <b>{openEmail.subject}</b>
                </div>
                <div className="ld-muted">From: Demo Shop · sent via {openEmail.via}</div>
              </div>
              <div className="ld-mail-body">
                <h4>Thanks for your order, Sara!</h4>
                <p>
                  We've received order <b>{openEmail.orderId}</b>:
                </p>
                <div className="ld-line">
                  <span>{openEmail.product.name}</span>
                  <b>{money(openEmail.product.price)}</b>
                </div>
                <p className="ld-muted">Rendered from a Handlebars template, values HTML-escaped.</p>
              </div>
            </div>
          ) : (
            <ul className="ld-mails">
              {emails.length === 0 && <li className="ld-hint">Order emails will land here.</li>}
              {emails.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => setOpenEmail(e)}>
                    <span className="ld-from">Demo Shop</span>
                    <span className="ld-subj">{e.subject}</span>
                    <span className="ld-via">via {e.via}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
