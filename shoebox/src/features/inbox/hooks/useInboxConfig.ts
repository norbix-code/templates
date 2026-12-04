// The ids the invoice pages need from the server's settings (.env).

import { useGetInboxConfigQuery } from '@/services/portalApi';
import { useFileLinkMutation } from '../api/inboxApi';

export function useInboxConfig() {
  const { data } = useGetInboxConfigQuery();
  return {
    filesIntegrationId: data?.filesIntegrationId ?? null,
    workflowId: data?.workflowId ?? null,
  };
}

/** Opens a stored file in a new tab (a signed link, good for a few minutes). */
export function useOpenFile() {
  const { filesIntegrationId } = useInboxConfig();
  const [getLink] = useFileLinkMutation();
  return async (fileId: string | undefined) => {
    if (!fileId || !filesIntegrationId) return;
    const url = await getLink({ filesIntegrationId, fileId })
      .unwrap()
      .catch(() => null);
    if (url) window.open(url, '_blank', 'noopener');
  };
}
