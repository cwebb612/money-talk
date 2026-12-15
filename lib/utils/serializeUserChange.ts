let userChangeQueue: Promise<unknown> = Promise.resolve();

export function serializeUserChange<T>(change: () => Promise<T>): Promise<T> {
  const result = userChangeQueue.then(change);
  userChangeQueue = result.catch(() => undefined);
  return result;
}
