/** Current time in epoch milliseconds. Injected so schedules and caches can be tested. */
export type Clock = () => number;

export const systemClock: Clock = () => Date.now();
