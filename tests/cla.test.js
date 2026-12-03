// Tests for .github/cla/check.mjs, which asks for a signature on CLA.md in each pull request. They
// run it against a stand-in for GitHub's API, since the real thing only runs on GitHub.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { SENTENCE, VERSION, isSignature, run } from '../.github/cla/check.mjs';

const OWNER = { id: 1, login: 'jafdell', type: 'User' };
const ALEX = { id: 2, login: 'alex', type: 'User' };
const SAM = { id: 3, login: 'sam', type: 'User' };
const BOT = { id: 9, login: 'github-actions[bot]', type: 'Bot' };

function pullBy(user, more = {}) {
  return {
    user,
    state: 'open',
    merged: false,
    locked: false,
    head: { sha: 'head' },
    base: { repo: { html_url: 'https://github.com/jafdell/StreamKEK', default_branch: 'main' } },
    ...more,
  };
}

function signing(user) {
  return { id: 50, user, body: SENTENCE, created_at: '2026-12-03T10:00:00Z', html_url: 'https://github.com/comment' };
}

// A GitHub with one pull request, its commits and comments, and the signatures saved so far:
// `saved` is cla.json's text, or null before the branch exists. `calls` is what was done to it.
function gitHub({ pull, commits = [], comments = [], saved = null }) {
  const calls = [];
  const state = { saved, branch: saved !== null, staged: null };
  const notFound = () => Object.assign(new Error('Not Found'), { status: 404 });
  const note = (name) => async (input) => {
    calls.push({ name, ...input });
    return { data: {} };
  };
  const github = {
    paginate: async (method, input) => (await method(input)).data,
    rest: {
      pulls: { get: async () => ({ data: pull }), listCommits: async () => ({ data: commits }) },
      issues: {
        listComments: async () => ({ data: comments }),
        createComment: note('createComment'),
        updateComment: note('updateComment'),
        lock: note('lock'),
      },
      repos: {
        getContent: async () => {
          if (state.saved === null) throw notFound();
          return { data: { content: Buffer.from(state.saved).toString('base64'), sha: 'file' } };
        },
        createOrUpdateFileContents: async (input) => {
          calls.push({ name: 'saveFile', ...input });
          state.saved = Buffer.from(input.content, 'base64').toString('utf8');
          return { data: {} };
        },
        createCommitStatus: note('status'),
      },
      git: {
        getRef: async () => {
          if (!state.branch) throw notFound();
          return { data: {} };
        },
        createTree: async (input) => {
          state.staged = input.tree[0].content;
          return { data: { sha: 'tree' } };
        },
        createCommit: async (input) => {
          calls.push({ name: 'createCommit', ...input });
          return { data: { sha: 'commit' } };
        },
        createRef: async (input) => {
          calls.push({ name: 'createRef', ...input });
          state.branch = true;
          state.saved = state.staged;
          return { data: {} };
        },
      },
    },
  };
  return { github, calls, state };
}

async function check(setup) {
  const world = gitHub(setup);
  const context = { repo: { owner: 'jafdell', repo: 'StreamKEK' }, payload: { pull_request: { number: 7 } } };
  await run({ github: world.github, context });
  const named = (name) => world.calls.filter((call) => call.name === name);
  return { ...world, named, status: named('status').at(-1) };
}

test("CLA.md has the check's version and sentence", () => {
  const document = readFileSync(new URL('../CLA.md', import.meta.url), 'utf8');
  assert.match(document, new RegExp(`^Version ${VERSION}$`, 'm'));
  assert.ok(document.includes(`> ${SENTENCE}`));
});

test('CLA: only the sentence itself signs', () => {
  assert.ok(isSignature(SENTENCE));
  assert.ok(isSignature(`  ${SENTENCE.toLowerCase()}.\n`));
  assert.ok(!isSignature(`${SENTENCE}, but not for this one`));
  assert.ok(!isSignature('recheck'));
  assert.ok(!isSignature(undefined));
});

test("CLA: the owner's own pull request passes with nothing to sign", async () => {
  const { status, calls } = await check({ pull: pullBy(OWNER), commits: [{ author: OWNER }] });
  assert.equal(status.state, 'success');
  assert.equal(status.sha, 'head');
  assert.equal(calls.length, 1);
});

test("CLA: an outsider's pull request waits, and asks them to sign", async () => {
  const { status, named } = await check({ pull: pullBy(ALEX), commits: [{ author: ALEX }] });
  assert.equal(status.state, 'failure');
  const [asked] = named('createComment');
  assert.ok(asked.body.includes('@alex'));
  assert.ok(asked.body.includes(SENTENCE));
  assert.ok(asked.body.includes('https://github.com/jafdell/StreamKEK/blob/main/CLA.md'));
  assert.equal(named('createRef').length, 0);
});

test('CLA: the first signature starts the signatures branch', async () => {
  const asking = { id: 40, user: BOT, body: '<!-- cla-check -->\nplease sign' };
  const { status, named, state } = await check({ pull: pullBy(ALEX), commits: [{ author: ALEX }], comments: [asking, signing(ALEX)] });
  assert.equal(status.state, 'success');
  assert.deepEqual(named('createCommit')[0].parents, []);
  assert.equal(named('createRef')[0].ref, 'refs/heads/cla-signatures');
  assert.deepEqual(JSON.parse(state.saved), [
    { id: 2, login: 'alex', version: VERSION, signedAt: '2026-12-03T10:00:00Z', pullRequest: 7, comment: 'https://github.com/comment' },
  ]);
  const [thanked] = named('updateComment');
  assert.equal(thanked.comment_id, 40);
  assert.ok(thanked.body.includes('has signed'));
});

test('CLA: a later signature is added to the ones before it', async () => {
  const saved = JSON.stringify([{ id: 2, login: 'alex', version: VERSION }]);
  const { status, named, state } = await check({ pull: pullBy(SAM), commits: [{ author: SAM }], comments: [signing(SAM)], saved });
  assert.equal(status.state, 'success');
  assert.equal(named('saveFile')[0].sha, 'file');
  assert.equal(named('saveFile')[0].branch, 'cla-signatures');
  assert.deepEqual(JSON.parse(state.saved).map((signature) => signature.login), ['alex', 'sam']);
});

test('CLA: someone who signed before passes without a word', async () => {
  const saved = JSON.stringify([{ id: 2, login: 'alex', version: VERSION }]);
  const { status, calls } = await check({ pull: pullBy(ALEX), commits: [{ author: ALEX }], saved });
  assert.equal(status.state, 'success');
  assert.equal(calls.length, 1);
});

test('CLA: a signature for an older version has to be given again', async () => {
  const saved = JSON.stringify([{ id: 2, login: 'alex', version: VERSION - 1 }]);
  const { status } = await check({ pull: pullBy(ALEX), commits: [{ author: ALEX }], saved });
  assert.equal(status.state, 'failure');
});

test("CLA: every commit's author has to sign, and nobody can sign for another", async () => {
  const { status, named, state } = await check({
    pull: pullBy(ALEX),
    commits: [{ author: ALEX }, { author: SAM }],
    comments: [signing(ALEX), { ...signing(OWNER), id: 51 }],
  });
  assert.equal(status.state, 'failure');
  assert.deepEqual(JSON.parse(state.saved).map((signature) => signature.login), ['alex']);
  const [asked] = named('createComment');
  assert.ok(asked.body.includes('@sam'));
  assert.ok(!asked.body.includes('@alex'));
});

test("CLA: a commit that isn't linked to a GitHub account can't pass", async () => {
  const saved = JSON.stringify([{ id: 2, login: 'alex', version: VERSION }]);
  const { status, named } = await check({
    pull: pullBy(ALEX),
    commits: [{ author: ALEX }, { author: null, commit: { author: { name: 'Robin' } } }],
    saved,
  });
  assert.equal(status.state, 'failure');
  assert.ok(named('createComment')[0].body.includes('Robin'));
});

test('CLA: a merged pull request with outside work is locked, and nothing else is', async () => {
  const merged = { state: 'closed', merged: true };
  const outside = await check({ pull: pullBy(ALEX, merged), commits: [{ author: ALEX }] });
  assert.deepEqual(outside.calls.map((call) => call.name), ['lock']);
  const own = await check({ pull: pullBy(OWNER, merged), commits: [{ author: OWNER }] });
  assert.equal(own.calls.length, 0);
  const closed = await check({ pull: pullBy(ALEX, { state: 'closed' }), commits: [{ author: ALEX }] });
  assert.equal(closed.calls.length, 0);
});
