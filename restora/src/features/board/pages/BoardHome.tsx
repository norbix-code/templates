// The home page: Ray (role Owner) and the live demo's logins get the whole
// board, a mechanic their own cards.

import { Alert, Spinner } from '@/components/ui';
import { useWho } from '../hooks/useWho';
import { BoardPage } from './BoardPage';
import { MyCardsPage } from './MyCardsPage';

export function BoardHome() {
  const who = useWho();
  if (!who) return <Spinner label="Loading…" />;
  if (who.problem) return <Alert kind="error">{who.problem}</Alert>;
  // Ray and the live demo's two logins see the whole board.
  return who.role !== 'mechanic' ? (
    <BoardPage ownerId={who.userId} can={who.can} />
  ) : (
    <MyCardsPage firstName={who.firstName} userId={who.userId} />
  );
}
