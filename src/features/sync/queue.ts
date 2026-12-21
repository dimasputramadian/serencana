// Keep a trailing pull when the server changes during a request.
// Never merge explicit actions such as discarding a particular draft.
export function createSyncQueue() {
  let tail = Promise.resolve();
  let pending: Promise<void> | undefined;
  return (job: () => Promise<void>, automatic: boolean) => {
    if (automatic && pending) return pending;
    const next = tail.then(async () => {
      if (automatic) pending = undefined;
      await job();
    });
    tail = next.catch(() => {});
    if (automatic) pending = next;
    return next;
  };
}
