import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export type ReleaseCategoryKey =
  | 'breaking'
  | 'features'
  | 'fixes'
  | 'performance'
  | 'refactoring'
  | 'docs'
  | 'build'
  | 'tests'
  | 'other';

export interface CommitPerson {
  name: string;
  email: string;
  login?: string;
}

export interface ReleaseCommitEntry {
  sha: string;
  shortSha: string;
  subject: string;
  body?: string;
  category: ReleaseCategoryKey;
  breaking: boolean;
  date: string;
  author: CommitPerson;
  committer: CommitPerson;
  files: string[];
  url?: string;
}

export interface ReleaseNotesInput {
  tag: string;
  previousTag: string | null;
  repository?: string;
  targetCommit: {
    sha: string;
    shortSha: string;
  };
  commits: ReleaseCommitEntry[];
  maxFilesPerCommit?: number;
  generatedAt?: string;
}

export interface ReleaseChangesManifest {
  tag: string;
  previousTag: string | null;
  repository: string | null;
  targetCommit: {
    sha: string;
    shortSha: string;
    url: string | null;
  };
  compareUrl: string | null;
  generatedAt: string;
  summary: {
    commitCount: number;
    contributorCount: number;
    filesChangedCount: number;
  };
  contributors: string[];
  commits: ReleaseCommitEntry[];
}

export interface ReleaseGenerationOutput {
  markdown: string;
  manifest: ReleaseChangesManifest;
}

const DEFAULT_MAX_FILES_PER_COMMIT = 6;
const CONVENTIONAL_RE = /^([a-zA-Z]+)(?:\([^)]+\))?(!)?:\s+/;
const NOREPLY_GITHUB_RE = /^(?:\d+\+)?([a-zA-Z0-9-]+)@users\.noreply\.github\.com$/i;

export const CATEGORY_SECTIONS: ReadonlyArray<{
  key: ReleaseCategoryKey;
  title: string;
}> = [
  { key: 'breaking', title: 'Breaking Changes' },
  { key: 'features', title: 'Features' },
  { key: 'fixes', title: 'Bug Fixes' },
  { key: 'performance', title: 'Performance' },
  { key: 'refactoring', title: 'Refactoring' },
  { key: 'docs', title: 'Documentation' },
  { key: 'build', title: 'Build & CI' },
  { key: 'tests', title: 'Tests & Quality' },
  { key: 'other', title: 'Other Changes' },
];

export function inferGitHubLogin(email: string, name?: string): string | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === 'noreply@github.com') {
    return 'web-flow';
  }
  const match = NOREPLY_GITHUB_RE.exec(email.trim());
  if (match?.[1]) {
    return match[1];
  }
  if (name && name.trim().toLowerCase() === 'github') {
    return 'web-flow';
  }
  return undefined;
}

export function categorizeCommit(
  subject: string,
  body = '',
): { category: ReleaseCategoryKey; breaking: boolean } {
  const trimmed = subject.trim();
  const match = CONVENTIONAL_RE.exec(trimmed);
  const hasBreakingFooter = /^BREAKING[\s-]CHANGE:/m.test(body);
  const breaking = Boolean(match?.[2]) || hasBreakingFooter;

  if (breaking) {
    return { category: 'breaking', breaking: true };
  }

  const commitType = match?.[1]?.toLowerCase();
  switch (commitType) {
    case 'feat':
      return { category: 'features', breaking: false };
    case 'fix':
      return { category: 'fixes', breaking: false };
    case 'perf':
      return { category: 'performance', breaking: false };
    case 'refactor':
      return { category: 'refactoring', breaking: false };
    case 'docs':
      return { category: 'docs', breaking: false };
    case 'ci':
    case 'build':
    case 'chore':
    case 'deps':
      return { category: 'build', breaking: false };
    case 'test':
    case 'style':
      return { category: 'tests', breaking: false };
    default:
      return { category: 'other', breaking: false };
  }
}

export function parseGitHubRepository(remoteUrl: string): string | undefined {
  const trimmed = remoteUrl.trim();
  const sshMatch = /^git@github\.com:([^/]+\/[^/]+?)(?:\.git)?$/i.exec(trimmed);
  if (sshMatch?.[1]) {
    return sshMatch[1];
  }
  const httpsMatch = /^https?:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/i.exec(
    trimmed,
  );
  if (httpsMatch?.[1]) {
    return httpsMatch[1];
  }
  return undefined;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}

function getRepoBaseUrl(repository?: string): string | null {
  if (!repository || !repository.includes('/')) {
    return null;
  }
  return `https://github.com/${repository}`;
}

export function linkifyPullRequests(subject: string, repoUrl: string | null): string {
  if (!repoUrl) {
    return subject;
  }
  return subject.replace(/(^|[\s(])#(\d+)\b/g, (_full, prefix: string, pr: string) => {
    return `${prefix}[#${pr}](${repoUrl}/pull/${pr})`;
  });
}

function formatPerson(person: CommitPerson): string {
  if (person.login) {
    return `[@${person.login}](https://github.com/${person.login})`;
  }
  return person.name;
}

function contributorIdentity(person: CommitPerson): string {
  if (person.login) {
    return `@${person.login}`;
  }
  return person.name || person.email;
}

export function buildReleaseNotes(input: ReleaseNotesInput): ReleaseGenerationOutput {
  const repoUrl = getRepoBaseUrl(input.repository);
  const maxFiles = Math.max(1, input.maxFilesPerCommit ?? DEFAULT_MAX_FILES_PER_COMMIT);
  const generatedAt = input.generatedAt ?? new Date().toISOString();

  const contributorSet = new Set<string>();
  const uniqueFiles = new Set<string>();
  const enrichedCommits: ReleaseCommitEntry[] = input.commits.map((commit) => {
    const authorId = contributorIdentity(commit.author);
    if (authorId && authorId !== '@web-flow') {
      contributorSet.add(authorId);
    }
    for (const file of commit.files) {
      uniqueFiles.add(file);
    }
    return {
      ...commit,
      url: commit.url ?? (repoUrl ? `${repoUrl}/commit/${commit.sha}` : undefined),
    };
  });

  const contributors = Array.from(contributorSet).sort((a, b) => a.localeCompare(b));
  const targetCommitUrl = repoUrl
    ? `${repoUrl}/commit/${input.targetCommit.sha}`
    : null;
  const compareUrl =
    repoUrl && input.previousTag
      ? `${repoUrl}/compare/${encodeURIComponent(input.previousTag)}...${encodeURIComponent(input.tag)}`
      : null;

  const lines: string[] = [];
  lines.push(`## ${input.tag}`);
  lines.push('');
  lines.push('### Overview');
  lines.push('');

  const commitSummary = pluralize(enrichedCommits.length, 'commit');
  const contributorSummary = pluralize(contributors.length, 'contributor');
  if (input.previousTag) {
    lines.push(
      `${commitSummary} by ${contributorSummary} since \`${input.previousTag}\`.`,
    );
  } else {
    lines.push(`Initial release with ${commitSummary} by ${contributorSummary}.`);
  }

  if (targetCommitUrl) {
    lines.push(
      `Target commit: [\`${input.targetCommit.shortSha}\`](${targetCommitUrl}).`,
    );
  } else {
    lines.push(`Target commit: \`${input.targetCommit.shortSha}\`.`);
  }

  if (compareUrl && input.previousTag) {
    lines.push(
      `Full changelog: [\`${input.previousTag}...${input.tag}\`](${compareUrl}).`,
    );
  }

  for (const section of CATEGORY_SECTIONS) {
    const sectionCommits = enrichedCommits.filter(
      (commit) => commit.category === section.key,
    );
    if (sectionCommits.length === 0) {
      continue;
    }

    lines.push('');
    lines.push(`### ${section.title}`);
    lines.push('');

    for (const commit of sectionCommits) {
      const subjectText = linkifyPullRequests(commit.subject, repoUrl);
      const shaRef = commit.url
        ? `[${commit.shortSha}](${commit.url})`
        : `\`${commit.shortSha}\``;

      const metaParts = [`Author ${formatPerson(commit.author)}`];
      const authorKey = contributorIdentity(commit.author).toLowerCase();
      const committerKey = contributorIdentity(commit.committer).toLowerCase();
      if (committerKey && committerKey !== authorKey) {
        metaParts.push(`Committer ${formatPerson(commit.committer)}`);
      }

      lines.push(`- ${subjectText} (${shaRef}) · ${metaParts.join(' · ')}`);

      if (commit.files.length > 0) {
        const shownFiles = commit.files.slice(0, maxFiles).map((file) => `\`${file}\``);
        const remaining = commit.files.length - shownFiles.length;
        const suffix =
          remaining > 0
            ? `; see the commit link and \`changes.json\` for the remaining ${pluralize(remaining, 'file')}`
            : '';
        lines.push(
          `  - Touched ${pluralize(commit.files.length, 'file')}: ${shownFiles.join(', ')}${suffix}`,
        );
      }
    }
  }

  const markdown = `${lines.join('\n')}\n`;
  const manifest: ReleaseChangesManifest = {
    tag: input.tag,
    previousTag: input.previousTag,
    repository: input.repository ?? null,
    targetCommit: {
      sha: input.targetCommit.sha,
      shortSha: input.targetCommit.shortSha,
      url: targetCommitUrl,
    },
    compareUrl,
    generatedAt,
    summary: {
      commitCount: enrichedCommits.length,
      contributorCount: contributors.length,
      filesChangedCount: uniqueFiles.size,
    },
    contributors,
    commits: enrichedCommits,
  };

  return { markdown, manifest };
}

function runGit(args: string[], cwd: string): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function tryRunGit(args: string[], cwd: string): string | null {
  try {
    return runGit(args, cwd);
  } catch {
    return null;
  }
}

function findPreviousTag(tagRef: string, cwd: string): string | null {
  const described = tryRunGit(['describe', '--tags', '--abbrev=0', `${tagRef}^`], cwd);
  if (described && described !== tagRef) {
    return described;
  }
  return null;
}

function collectGitCommits(
  targetRef: string,
  previousTag: string | null,
  cwd: string,
): ReleaseCommitEntry[] {
  const range = previousTag ? `${previousTag}..${targetRef}` : targetRef;
  const fieldSep = '\x1f';
  const recordSep = '\x1e';
  const format = ['%H', '%h', '%s', '%b', '%an', '%ae', '%cn', '%ce', '%aI'].join(
    fieldSep,
  );

  const raw = tryRunGit(['log', range, `--pretty=format:${format}${recordSep}`], cwd);
  if (!raw) {
    return [];
  }

  const records = raw
    .split(recordSep)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  const commits: ReleaseCommitEntry[] = [];
  for (const record of records) {
    const parts = record.split(fieldSep);
    const sha = parts[0] ?? '';
    const shortSha = parts[1] ?? sha.slice(0, 7);
    const subject = (parts[2] ?? '').trim();
    const body = (parts[3] ?? '').trim();
    const authorName = (parts[4] ?? '').trim();
    const authorEmail = (parts[5] ?? '').trim();
    const committerName = (parts[6] ?? '').trim();
    const committerEmail = (parts[7] ?? '').trim();
    const date = (parts[8] ?? '').trim();

    if (!sha || !subject) {
      continue;
    }

    const filesRaw =
      tryRunGit(
        [
          'diff-tree',
          '--no-commit-id',
          '--name-only',
          '-r',
          '--root',
          '-m',
          '--first-parent',
          sha,
        ],
        cwd,
      ) ?? '';
    const files = Array.from(
      new Set(
        filesRaw
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => line.length > 0),
      ),
    ).sort((a, b) => a.localeCompare(b));

    const { category, breaking } = categorizeCommit(subject, body);
    commits.push({
      sha,
      shortSha,
      subject,
      ...(body ? { body } : {}),
      category,
      breaking,
      date,
      author: {
        name: authorName,
        email: authorEmail,
        login: inferGitHubLogin(authorEmail, authorName),
      },
      committer: {
        name: committerName,
        email: committerEmail,
        login: inferGitHubLogin(committerEmail, committerName),
      },
      files,
    });
  }

  return commits;
}

interface GitHubCommitApiResponse {
  author?: { login?: string | null } | null;
  committer?: { login?: string | null } | null;
}

async function enrichGitHubLogins(
  commits: ReleaseCommitEntry[],
  repository: string | undefined,
  token: string | undefined,
): Promise<void> {
  if (!repository || !token || commits.length === 0) {
    return;
  }

  const maxLookups = 40;
  const targets = commits.slice(0, maxLookups);

  for (const commit of targets) {
    if (commit.author.login && commit.committer.login) {
      continue;
    }
    try {
      const response = await fetch(
        `https://api.github.com/repos/${repository}/commits/${commit.sha}`,
        {
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'User-Agent': 'agent-admin-kit-release-notes',
          },
        },
      );
      if (!response.ok) {
        continue;
      }
      const payload = (await response.json()) as GitHubCommitApiResponse;
      if (payload.author?.login) {
        commit.author.login = payload.author.login;
      }
      if (payload.committer?.login) {
        commit.committer.login = payload.committer.login;
      }
    } catch {
      // Non-fatal: keep inferred git author/committer identity when offline or rate-limited.
    }
  }
}

interface CliArgs {
  tag?: string;
  prevTag?: string;
  repo?: string;
  outNotes: string;
  outJson: string;
  maxFiles: number;
  cwd: string;
}

function parseCliArgs(argv: string[]): CliArgs {
  const parsed: CliArgs = {
    outNotes: 'release-notes.md',
    outJson: 'changes.json',
    maxFiles: DEFAULT_MAX_FILES_PER_COMMIT,
    cwd: process.cwd(),
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--tag' && next) {
      parsed.tag = next;
      i += 1;
    } else if (arg === '--prev-tag' && next) {
      parsed.prevTag = next;
      i += 1;
    } else if (arg === '--repo' && next) {
      parsed.repo = next;
      i += 1;
    } else if (arg === '--out-notes' && next) {
      parsed.outNotes = next;
      i += 1;
    } else if (arg === '--out-json' && next) {
      parsed.outJson = next;
      i += 1;
    } else if (arg === '--max-files' && next) {
      const num = Number.parseInt(next, 10);
      if (Number.isFinite(num) && num > 0) {
        parsed.maxFiles = num;
      }
      i += 1;
    } else if (arg === '--cwd' && next) {
      parsed.cwd = path.resolve(next);
      i += 1;
    }
  }

  return parsed;
}

async function runCli(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  const cwd = args.cwd;

  const tag =
    args.tag ??
    process.env.GITHUB_REF_NAME ??
    tryRunGit(['describe', '--tags', '--exact-match'], cwd) ??
    'HEAD';

  const targetRef = tryRunGit(['rev-parse', '--verify', tag], cwd) ? tag : 'HEAD';
  const targetSha = runGit(['rev-parse', targetRef], cwd);
  const targetShortSha = runGit(['rev-parse', '--short', targetRef], cwd);

  const previousTag = args.prevTag ?? findPreviousTag(targetRef, cwd);
  const remoteUrl = tryRunGit(['remote', 'get-url', 'origin'], cwd);
  const repository =
    args.repo ??
    process.env.GITHUB_REPOSITORY ??
    (remoteUrl ? parseGitHubRepository(remoteUrl) : undefined);

  const commits = collectGitCommits(targetRef, previousTag, cwd);
  await enrichGitHubLogins(commits, repository, process.env.GITHUB_TOKEN);

  const { markdown, manifest } = buildReleaseNotes({
    tag,
    previousTag,
    repository,
    targetCommit: {
      sha: targetSha,
      shortSha: targetShortSha,
    },
    commits,
    maxFilesPerCommit: args.maxFiles,
  });

  if (args.outNotes === '-') {
    process.stdout.write(markdown);
  } else {
    const notesPath = path.resolve(cwd, args.outNotes);
    fs.mkdirSync(path.dirname(notesPath), { recursive: true });
    fs.writeFileSync(notesPath, markdown, 'utf8');
  }

  if (args.outJson !== '-') {
    const jsonPath = path.resolve(cwd, args.outJson);
    fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
    fs.writeFileSync(jsonPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  }
}

const isDirectEntry =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectEntry) {
  runCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Failed to generate release notes: ${message}\n`);
    process.exitCode = 1;
  });
}
