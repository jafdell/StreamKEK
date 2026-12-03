// Asks everyone whose work is in a pull request to sign CLA.md, and keeps the signatures.
// .github/workflows/cla.yml runs it when a pull request opens, changes or gets a comment.
//
// It puts a check named CLA on the pull request: red while a signature is missing, green once
// everyone has signed. Someone signs by commenting the sentence in SENTENCE on the pull request.
// Each signature is saved as a line in cla.json on the cla-signatures branch, a branch of its own
// so signatures never add commits to main. A merged pull request with outside work in it is
// locked, so the comments that signed for it stay as they are.
//
// It only ever talks to GitHub's API. It never reads or runs the pull request's own code, which
// matters because the workflow runs with write access to this repository.

// CLA.md's version. Raise both together when the agreement changes in a way that matters, and
// everyone is asked to sign again.
export const VERSION = 1;
export const SENTENCE = 'I have read the CLA Document and I hereby sign the CLA';
// Who never has to sign: the owner, who the agreement is with.
const EXEMPT = ['jafdell'];
const BRANCH = 'cla-signatures';
const FILE = 'cla.json';
const CHECK = 'CLA';
// In the bot's comment, unseen, so it finds its own comment again.
const MARKER = '<!-- cla-check -->';
const ATTEMPTS = 3;

// Everyone whose work is in the pull request: whoever opened it and the author of each commit.
// `people` is their GitHub id and name. `unlinked` is the name on a commit whose email isn't
// linked to a GitHub account, so nobody can sign for it.
export function contributors(pull, commits) {
  const people = new Map();
  const unlinked = new Set();
  const add = (user) => {
    if (!user || user.type === 'Bot' || EXEMPT.includes(user.login)) return;
    people.set(user.id, user.login);
  };
  add(pull.user);
  for (const { author, commit } of commits) {
    if (author) add(author);
    else unlinked.add(commit?.author?.name ?? 'someone unknown');
  }
  return { people, unlinked: [...unlinked] };
}

export function isSignature(body) {
  const said = (body ?? '').trim().replace(/[.!]$/, '');
  return said.toLowerCase() === SENTENCE.toLowerCase();
}

function hasSigned(signatures, id) {
  return signatures.some((signature) => signature.id === id && signature.version === VERSION);
}

// A new signature for each of `people` who hasn't signed and has commented the sentence here.
export function newSignatures(people, signatures, comments, number) {
  const found = [];
  for (const [id, login] of people) {
    if (hasSigned(signatures, id)) continue;
    const comment = comments.find((each) => each.user?.id === id && isSignature(each.body));
    if (comment) found.push({ id, login, version: VERSION, signedAt: comment.created_at, pullRequest: number, comment: comment.html_url });
  }
  return found;
}

export function message({ waiting, unlinked, document }) {
  const lines = [MARKER];
  if (!waiting.length && !unlinked.length) {
    lines.push('Everyone who contributed here has signed the Contributor License Agreement. Thank you!');
    return lines.join('\n');
  }
  lines.push(`Thanks for the pull request! Before it can be merged, everyone whose work is in it signs StreamKEK's [Contributor License Agreement](${document}). You keep the copyright to your work, and you only sign once.`);
  if (waiting.length) {
    lines.push('', 'To sign, post a comment here with exactly this sentence:', '', `> ${SENTENCE}`, '', `Still to sign: ${waiting.map((login) => `@${login}`).join(', ')}`);
  }
  if (unlinked.length) {
    lines.push('', `Some commits here are by ${unlinked.join(', ')}, with an email that isn't linked to a GitHub account, so nobody can sign for them. Add that email to your GitHub account, or redo the commits with one that's linked, then comment \`recheck\`.`);
  }
  return lines.join('\n');
}

function missing(error) {
  return error.status === 404;
}

// The signatures so far, and what GitHub needs to save the file again.
async function read(github, repo) {
  try {
    const { data } = await github.rest.repos.getContent({ ...repo, path: FILE, ref: BRANCH });
    return { signatures: JSON.parse(Buffer.from(data.content, 'base64').toString('utf8')), sha: data.sha };
  } catch (error) {
    if (!missing(error)) throw error;
    return { signatures: [], sha: null };
  }
}

// Saves the signatures. The first time, the branch doesn't exist yet and starts as one commit
// with no history, holding nothing but the file.
async function write(github, repo, signatures, sha, note) {
  const text = `${JSON.stringify(signatures, null, 2)}\n`;
  let branchExists = sha !== null;
  if (!branchExists) {
    try {
      await github.rest.git.getRef({ ...repo, ref: `heads/${BRANCH}` });
      branchExists = true;
    } catch (error) {
      if (!missing(error)) throw error;
    }
  }
  if (branchExists) {
    await github.rest.repos.createOrUpdateFileContents({
      ...repo,
      branch: BRANCH,
      path: FILE,
      message: note,
      content: Buffer.from(text).toString('base64'),
      ...(sha ? { sha } : {}),
    });
    return;
  }
  const { data: tree } = await github.rest.git.createTree({ ...repo, tree: [{ path: FILE, mode: '100644', type: 'blob', content: text }] });
  const { data: commit } = await github.rest.git.createCommit({ ...repo, message: note, tree: tree.sha, parents: [] });
  await github.rest.git.createRef({ ...repo, ref: `refs/heads/${BRANCH}`, sha: commit.sha });
}

// Adds what's new to the saved signatures. Two pull requests can sign at the same moment, and
// then GitHub refuses the second save, so it reads the file again and retries.
async function sign(github, repo, people, comments, number) {
  for (let attempt = 1; ; attempt += 1) {
    const { signatures, sha } = await read(github, repo);
    const added = newSignatures(people, signatures, comments, number);
    if (!added.length) return signatures;
    const all = [...signatures, ...added];
    try {
      await write(github, repo, all, sha, `${added.map((each) => each.login).join(', ')} signed the CLA in #${number}`);
      return all;
    } catch (error) {
      if (attempt === ATTEMPTS || ![409, 422].includes(error.status)) throw error;
    }
  }
}

export async function run({ github, context }) {
  const repo = context.repo;
  const number = context.payload.pull_request?.number ?? context.payload.issue.number;
  const { data: pull } = await github.rest.pulls.get({ ...repo, pull_number: number });
  const commits = await github.paginate(github.rest.pulls.listCommits, { ...repo, pull_number: number, per_page: 100 });
  const { people, unlinked } = contributors(pull, commits);

  if (pull.state !== 'open') {
    if (pull.merged && people.size && !pull.locked) await github.rest.issues.lock({ ...repo, issue_number: number });
    return;
  }

  const status = (state, description) =>
    github.rest.repos.createCommitStatus({ ...repo, sha: pull.head.sha, context: CHECK, state, description });

  if (!people.size && !unlinked.length) {
    await status('success', 'Nobody here needs to sign');
    return;
  }

  const comments = await github.paginate(github.rest.issues.listComments, { ...repo, issue_number: number, per_page: 100 });
  const signatures = await sign(github, repo, people, comments, number);
  const waiting = [...people].filter(([id]) => !hasSigned(signatures, id)).map(([, login]) => login);
  const done = !waiting.length && !unlinked.length;

  const document = `${pull.base.repo.html_url}/blob/${pull.base.repo.default_branch}/CLA.md`;
  const body = message({ waiting, unlinked, document });
  const own = comments.find((each) => each.user?.type === 'Bot' && each.body?.includes(MARKER));
  if (own) {
    if (own.body !== body) await github.rest.issues.updateComment({ ...repo, comment_id: own.id, body });
  } else if (!done) {
    await github.rest.issues.createComment({ ...repo, issue_number: number, body });
  }

  if (done) await status('success', 'Everyone has signed');
  else await status('failure', waiting.length ? 'Waiting for a signature' : "A commit isn't linked to a GitHub account");
}
