import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildReleaseNotes,
  categorizeCommit,
  inferGitHubLogin,
  linkifyPullRequests,
  parseGitHubRepository,
  type ReleaseCommitEntry,
} from '../scripts/generate-release-notes.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeCommit(
  overrides: Partial<ReleaseCommitEntry> & { subject: string; sha: string },
): ReleaseCommitEntry {
  const { category, breaking } = categorizeCommit(
    overrides.subject,
    overrides.body ?? '',
  );
  return {
    sha: overrides.sha,
    shortSha: overrides.shortSha ?? overrides.sha.slice(0, 7),
    subject: overrides.subject,
    category: overrides.category ?? category,
    breaking: overrides.breaking ?? breaking,
    date: overrides.date ?? '2026-12-06T00:00:00Z',
    author: overrides.author ?? {
      name: 'Cyrus',
      email: '246199803+itscyrus-dev@users.noreply.github.com',
      login: 'itscyrus-dev',
    },
    committer: overrides.committer ?? {
      name: 'Cyrus',
      email: '246199803+itscyrus-dev@users.noreply.github.com',
      login: 'itscyrus-dev',
    },
    files: overrides.files ?? ['README.md'],
    ...(overrides.body ? { body: overrides.body } : {}),
  };
}

describe('generate-release-notes helpers', () => {
  it('categorizes conventional, breaking, and merge commits accurately', () => {
    assert.deepEqual(categorizeCommit('feat(web): add 12 built-in theme palettes'), {
      category: 'features',
      breaking: false,
    });
    assert.deepEqual(categorizeCommit('fix(auth): refresh expired access token'), {
      category: 'fixes',
      breaking: false,
    });
    assert.deepEqual(categorizeCommit('feat!: drop legacy session cookie'), {
      category: 'breaking',
      breaking: true,
    });
    assert.deepEqual(categorizeCommit('ci: add automated release workflow'), {
      category: 'build',
      breaking: false,
    });
    assert.deepEqual(categorizeCommit('Merge pull request #167 from dev/main'), {
      category: 'other',
      breaking: false,
    });
  });

  it('infers GitHub handles from noreply emails and parses repository URLs', () => {
    assert.equal(
      inferGitHubLogin('246199803+itscyrus-dev@users.noreply.github.com'),
      'itscyrus-dev',
    );
    assert.equal(inferGitHubLogin('noreply@github.com'), 'web-flow');
    assert.equal(inferGitHubLogin('dev@example.com'), undefined);

    assert.equal(
      parseGitHubRepository('git@github.com:itscyrus-dev/agent-admin-kit.git'),
      'itscyrus-dev/agent-admin-kit',
    );
    assert.equal(
      parseGitHubRepository('https://github.com/itscyrus-dev/agent-admin-kit.git'),
      'itscyrus-dev/agent-admin-kit',
    );
  });

  it('linkifies pull request references without altering unrelated text', () => {
    assert.equal(
      linkifyPullRequests(
        'Merge pull request #42 from itscyrus-dev/feat (#43)',
        'https://github.com/itscyrus-dev/agent-admin-kit',
      ),
      'Merge pull request [#42](https://github.com/itscyrus-dev/agent-admin-kit/pull/42) from itscyrus-dev/feat ([#43](https://github.com/itscyrus-dev/agent-admin-kit/pull/43))',
    );
  });
});

describe('buildReleaseNotes English markdown and changes.json output', () => {
  it('renders structured English overview, categorized sections, file truncation, and manifest', () => {
    const nineFiles = Array.from({ length: 9 }, (_, i) => `web/src/file-${i + 1}.ts`);
    const commits: ReleaseCommitEntry[] = [
      makeCommit({
        sha: '405b979111111111111111111111111111111111',
        subject: 'fix(web): keep filter selects consistent',
        files: nineFiles,
      }),
      makeCommit({
        sha: 'c383530222222222222222222222222222222222',
        subject: 'feat(theme): add 12 built-in palettes and 3 appearance modes',
        files: ['web/src/lib/themePalettes.ts', 'web/src/index.css'],
      }),
      makeCommit({
        sha: 'e153eb1333333333333333333333333333333333',
        subject: 'Merge pull request #167 from itscyrus-dev/dev',
        committer: {
          name: 'GitHub',
          email: 'noreply@github.com',
          login: 'web-flow',
        },
        files: ['README.md'],
      }),
    ];

    const { markdown, manifest } = buildReleaseNotes({
      tag: 'v1.1.0',
      previousTag: 'v1.0.0',
      repository: 'itscyrus-dev/agent-admin-kit',
      targetCommit: {
        sha: 'e153eb1333333333333333333333333333333333',
        shortSha: 'e153eb1',
      },
      commits,
      maxFilesPerCommit: 6,
      generatedAt: '2026-12-06T10:00:00.000Z',
    });

    assert.ok(markdown.includes('## v1.1.0'));
    assert.ok(markdown.includes('### Overview'));
    assert.ok(markdown.includes('3 commits by 1 contributor since `v1.0.0`.'));
    assert.ok(
      markdown.includes(
        'Target commit: [`e153eb1`](https://github.com/itscyrus-dev/agent-admin-kit/commit/e153eb1333333333333333333333333333333333).',
      ),
    );
    assert.ok(
      markdown.includes(
        'Full changelog: [`v1.0.0...v1.1.0`](https://github.com/itscyrus-dev/agent-admin-kit/compare/v1.0.0...v1.1.0).',
      ),
    );
    assert.ok(markdown.includes('### Features'));
    assert.ok(markdown.includes('### Bug Fixes'));
    assert.ok(markdown.includes('### Other Changes'));
    assert.ok(
      markdown.includes(
        'Touched 9 files: `web/src/file-1.ts`, `web/src/file-2.ts`, `web/src/file-3.ts`, `web/src/file-4.ts`, `web/src/file-5.ts`, `web/src/file-6.ts`; see the commit link and `changes.json` for the remaining 3 files',
      ),
    );
    assert.ok(markdown.includes('Committer [@web-flow](https://github.com/web-flow)'));
    assert.ok(
      !/[\u4e00-\u9fff]/.test(markdown),
      'Release notes must be strictly English',
    );

    assert.equal(manifest.summary.commitCount, 3);
    assert.equal(manifest.summary.contributorCount, 1);
    assert.equal(manifest.summary.filesChangedCount, 12);
    assert.deepEqual(manifest.contributors, ['@itscyrus-dev']);
  });

  it('handles initial release without a previous tag cleanly', () => {
    const { markdown, manifest } = buildReleaseNotes({
      tag: 'v1.0.0',
      previousTag: null,
      repository: 'itscyrus-dev/agent-admin-kit',
      targetCommit: {
        sha: '1111111111111111111111111111111111111111',
        shortSha: '1111111',
      },
      commits: [
        makeCommit({
          sha: '1111111111111111111111111111111111111111',
          subject: 'feat: initial open-source release',
          files: ['README.md'],
        }),
      ],
    });

    assert.ok(markdown.includes('Initial release with 1 commit by 1 contributor.'));
    assert.ok(!markdown.includes('Full changelog:'));
    assert.equal(manifest.compareUrl, null);
  });

  it('has valid English GitHub release workflow and release config in repository', () => {
    const workflow = fs.readFileSync(
      path.join(REPO_ROOT, '.github/workflows/release.yml'),
      'utf8',
    );
    const releaseConfig = fs.readFileSync(
      path.join(REPO_ROOT, '.github/release.yml'),
      'utf8',
    );
    assert.ok(workflow.includes('scripts/generate-release-notes.ts'));
    assert.ok(workflow.includes('changes.json'));
    assert.ok(workflow.includes('pnpm check'));
    assert.ok(workflow.includes('pnpm build'));
    assert.ok(releaseConfig.includes('changelog:'));
  });
});
