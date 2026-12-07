// The conversation about one invoice or one bank statement, between the
// client and Mia. Sending a message emails the other side (the workflows
// "Invoice messages" and "Bank statement messages").

import { useState } from 'react';
import { Alert, Button } from '@/components/ui';
import { useAddMessageMutation } from '../api/inboxApi';
import { formatMessageTime } from '../text';
import type { CollectionName, Message } from '../types';
import { SectionTitle } from './StatusChip';
import { useCan } from '../hooks/useWho';

export function MessageThread({
  collection,
  recordId,
  messages,
  asAccountant,
  authorName,
}: {
  collection: CollectionName;
  recordId: string;
  messages: Message[];
  asAccountant: boolean;
  authorName: string;
}) {
  const can = useCan();
  const [text, setText] = useState('');
  const [addMessage, { isLoading, error }] = useAddMessageMutation();

  const send = async () => {
    if (!text.trim()) return;
    const sent = await addMessage({
      collection,
      recordId,
      message: {
        from_role: asAccountant ? 'accountant' : 'client',
        author: authorName,
        text,
      },
      asAccountant,
    });
    if (!('error' in sent)) setText('');
  };

  return (
    <section>
      <SectionTitle>
        {asAccountant
          ? 'Conversation with the client'
          : 'Conversation with Mia'}
      </SectionTitle>

      {messages.length === 0 ? (
        <p className="text-sm text-fg-muted">
          {asAccountant
            ? 'No messages yet. Ask the client anything about this one.'
            : 'No messages yet. Ask Mia anything about this one.'}
        </p>
      ) : (
        <ul className="space-y-2" data-testid="messages">
          {messages.map((m, i) => (
            <MessageBubble
              key={`${m.at}-${i}`}
              message={m}
              mine={(m.from_role === 'accountant') === asAccountant}
            />
          ))}
        </ul>
      )}

      {!can.write ? (
        <p className="mt-3 text-xs text-fg-subtle">
          View only: this demo login reads the conversation.
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <textarea
            name="message"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder={
              asAccountant ? 'Write to the client…' : 'Write to Mia…'
            }
            className="w-full rounded-token border border-border-token bg-surface px-3 py-2 text-sm text-fg shadow-xs focus:border-brand focus:outline-hidden focus:ring-1 focus:ring-brand"
          />
          <div>
            <Button
              disabled={isLoading || !text.trim()}
              onClick={() => void send()}
            >
              {isLoading ? 'Sending…' : 'Send message'}
            </Button>
          </div>
          <p className="text-xs text-fg-subtle">
            {asAccountant ? 'The client gets an email.' : 'Mia gets an email.'}
          </p>
          {error && (
            <Alert kind="error">
              {(error as { message?: string }).message}
            </Alert>
          )}
        </div>
      )}
    </section>
  );
}

function MessageBubble({ message, mine }: { message: Message; mine: boolean }) {
  return (
    <li
      className={`max-w-[85%] rounded-token-lg px-3 py-2 text-sm text-fg ${
        mine ? 'ml-auto bg-brand/10' : 'bg-app'
      }`}
    >
      <p className="whitespace-pre-wrap">{message.text}</p>
      <p className="mt-1 text-xs text-fg-subtle">
        {message.author} · {formatMessageTime(message.at)}
      </p>
    </li>
  );
}
