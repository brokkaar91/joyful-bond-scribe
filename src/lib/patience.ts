/** What `work` answers, or `instead` when that takes longer than `ms`. A refusal stays a refusal. */
export async function inTime<T, U>(work: Promise<T>, ms: number, instead: U): Promise<T | U> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<U>((resolve) => {
    timer = setTimeout(() => resolve(instead), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}
