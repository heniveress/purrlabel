#!/usr/bin/env node
// Worst case: the attacker has BOTH the leaked user dump AND the pepper from
// backend/.env. Uses the same argon2 package and pepper as the backend, so it
// can finally verify guesses. Only weak, guessable passwords fall, and each
// guess still costs a full argon2 computation.

const fs = require('fs');
const path = require('path');
const argon2 = require(path.join(__dirname, '..', '..', 'backend', 'node_modules', 'argon2'));

const HERE = __dirname;
const ENV_PATH = path.join(HERE, '..', '..', 'backend', '.env');
const CSV_PATH = path.join(HERE, 'users_dump.csv');
const WORDLIST_PATH = path.join(HERE, '10-million-password-list-top-10000.txt');

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  return i !== -1 ? parseInt(process.argv[i + 1], 10) : null;
}

function readPepper() {
  const line = fs.readFileSync(ENV_PATH, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.startsWith('PEPPER='));
  if (!line) throw new Error('PEPPER not found in backend/.env');
  const value = line.slice('PEPPER='.length).replace(/^"|"$/g, '').trim();
  return Buffer.from(value, 'hex');
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') { inQuotes = false; }
      else { cur += c; }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      out.push(cur); cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out;
}

function readCsv(p) {
  const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter((l) => l.length);
  const header = parseCsvLine(lines[0]);
  const emailIdx = header.indexOf('email');
  const hashIdx = header.indexOf('password_hash');
  return lines.slice(1).map((l) => {
    const cols = parseCsvLine(l);
    return { email: cols[emailIdx], hash: cols[hashIdx] };
  });
}

async function main() {
  const pepper = readPepper();
  let rows = readCsv(CSV_PATH);
  let words = fs.readFileSync(WORDLIST_PATH, 'utf8').split(/\r?\n/).filter((w) => w.length);

  const limit = argValue('--limit');
  const accounts = argValue('--accounts');
  if (limit) words = words.slice(0, limit);
  if (accounts) rows = rows.slice(0, accounts);

  console.log(`Loaded ${rows.length} account(s) from ${CSV_PATH}.`);
  console.log(`Loaded ${words.length} candidate password(s).`);
  console.log('The attacker also stole the pepper from backend/.env.\n');

  let guesses = 0;
  let cracked = 0;
  const start = Date.now();

  for (const row of rows) {
    if (!row.hash || !row.hash.startsWith('$argon2')) {
      continue;
    }
    let found = null;
    for (const candidate of words) {
      guesses += 1;
      let ok = false;
      try {
        ok = await argon2.verify(row.hash, candidate, { secret: pepper });
      } catch {
        break;
      }
      if (ok) { found = candidate; break; }
    }
    if (found) {
      cracked += 1;
      console.log(`CRACKED    ${row.email}  ->  "${found}"`);
    } else {
      console.log(`not found  ${row.email}`);
    }
  }

  const elapsed = (Date.now() - start) / 1000;
  const rate = elapsed > 0 ? guesses / elapsed : 0;
  console.log('\n--- Summary ---');
  console.log(`Accounts checked: ${rows.length}`);
  console.log(`Cracked:          ${cracked}`);
  console.log(`Total guesses:    ${guesses}`);
  console.log(`Elapsed:          ${elapsed.toFixed(2)}s`);
  console.log(`Rate:             ${rate.toFixed(1)} guesses/second`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});