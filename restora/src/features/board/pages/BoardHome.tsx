// The home page: Ray (role Owner) gets the whole board, a mechanic their own
// cards.

import { Alert, Spinner } from '@/components/ui';
import { useWho } from '../hooks/useWho';
import { BoardPage } from './BoardPage';
import { MyCardsPage } from './MyCardsPage';

export function BoardHome() {
  const who = useWho();
  if (!who) return <Spinner label="Loading…" />;
  if (who.problem) return <Alert kind="error">{who.problem}</Alert>;
  return who.role === 'owner' ? (
    <BoardPage ownerId={who.userId} />
  ) : (
    <MyCardsPage firstName={who.firstName} userId={who.userId} />
  );
}
