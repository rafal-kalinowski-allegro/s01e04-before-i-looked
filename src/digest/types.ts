export type JobStatus = 'ok' | 'retry' | 'fail';

// One row per job in a night's run log. Missing data stays null; views render it as "—".
export type DigestRow = {
  job: string;
  owner: string | null;
  runs: number;
  retries: number;
  lastStatus: JobStatus;
  lastError: string | null;
  firstAt: string;
  lastAt: string;
};

// Log lines per status over the whole night (not per job): what ran, what retried, what failed.
export type StatusCounts = Record<JobStatus, number>;

export type Night = {
  night: string;
  rows: DigestRow[];
  counts: StatusCounts;
  badLines: number;
};

// Returns null when `night` is not a YYYY-MM-DD date or runs/<night>.jsonl does not exist (a 404 for the page), an empty `rows`
// when the file has no jobs. Lines that do not parse are counted in `badLines`, never thrown.
export type ReadNight = (runsDir: string, night: string) => Night | null;
