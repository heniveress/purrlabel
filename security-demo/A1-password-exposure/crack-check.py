#!/usr/bin/env python3

"""
Reads the CSV produced by export-users.sh (never the live database)
and checks each stored bcrypt hash against a real-world common-password
list. Demonstrates what plain bcrypt-10 with no pepper buys you against
weak, user-chosen passwords once the hashes have leaked.
"""

import bcrypt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, InvalidHash
import csv
import os
import time
from pathlib import Path
from multiprocessing import Pool
import argparse
import sys

HERE = Path(__file__).parent

_WORDLIST: list[str] = []


def _init_worker(wordlist: list[str]) -> None:
    global _WORDLIST
    _WORDLIST = wordlist

_PH = PasswordHasher()


def _verify(candidate: str, stored_hash: str) -> bool:
    if stored_hash.startswith("$argon2"):
        try:
            return _PH.verify(stored_hash, candidate)
        except (VerifyMismatchError, InvalidHash):
            return False
    return bcrypt.checkpw(candidate.encode("utf-8"), stored_hash.encode("utf-8"))

def _check_account(row: dict) -> tuple[str, str | None, int]:
    guesses = 0
    for candidate in _WORDLIST:
        guesses += 1
        if _verify(candidate, row["password_hash"]):
            return row["email"], candidate, guesses
    return row["email"], None, guesses


def load_wordlist(path: Path, limit: int | None) -> list[str]:
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        words = [line.rstrip("\n") for line in f if line.strip()]
    if limit is not None:
        words = words[:limit]
    return words


def load_csv_rows(path: Path) -> list[dict]:
    with open(path, "r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("csv_path", nargs="?", default=str(HERE / "users_dump.csv"))
    parser.add_argument(
        "wordlist_path", nargs="?",
        default=str(HERE / "10-million-password-list-top-10000.txt"),
    )
    parser.add_argument(
        "--limit", type=int, default=None,
        help="Only use the first N entries of the wordlist (for a fast demo run).",
    )
    parser.add_argument(
        "--workers", type=int, default=os.cpu_count() or 1,
        help="Number of accounts to check in parallel (default: one per CPU core).",
    )
    args = parser.parse_args()

    csv_path = Path(args.csv_path)
    wordlist_path = Path(args.wordlist_path)

    if not csv_path.exists():
        sys.exit(f"CSV not found: {csv_path}\nRun export-users.sh first.")
    if not wordlist_path.exists():
        sys.exit(f"Wordlist not found: {wordlist_path}")

    rows = load_csv_rows(csv_path)
    wordlist = load_wordlist(wordlist_path, args.limit)

    print(f"Loaded {len(rows)} account(s) from {csv_path}.")
    print(f"Loaded {len(wordlist)} candidate password(s) from {wordlist_path}.")
    print(f"Using {args.workers} worker(s).\n")

    guesses = 0
    cracked = 0
    start = time.time()

    with Pool(processes=args.workers, initializer=_init_worker, initargs=(wordlist,)) as pool:
        for email, found, account_guesses in pool.imap_unordered(_check_account, rows):
            guesses += account_guesses
            if found:
                cracked += 1
                print(f"CRACKED    {email}  ->  \"{found}\"")
            else:
                print(f"not found  {email}")

    elapsed = time.time() - start
    rate = guesses / elapsed if elapsed > 0 else 0

    print("\n--- Summary ---")
    print(f"Accounts checked: {len(rows)}")
    print(f"Cracked:          {cracked}")
    print(f"Total guesses:    {guesses}")
    print(f"Elapsed:          {elapsed:.2f}s")
    print(f"Rate:             {rate:.1f} guesses/second")

    if args.limit is not None:
        full_size = len(load_wordlist(wordlist_path, None))
        extrapolated = (len(rows) * full_size) / rate if rate > 0 else 0
        print(f"\nWith the full {full_size}-entry list at this measured rate,")
        print(f"checking all {len(rows)} accounts would take roughly {extrapolated/60:.1f} minutes.")


if __name__ == "__main__":
    main()